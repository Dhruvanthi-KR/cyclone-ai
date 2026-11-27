"""
Unit and Integration Tests for Cyclone AI Machine Learning Pipelines (Task 3)
SIH26070
"""

import sys
import io
import json
import tempfile
from pathlib import Path

# Add project root and backend to sys.path
root_dir = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(root_dir))
sys.path.insert(0, str(root_dir / "backend"))

import pytest
import torch
import numpy as np
from PIL import Image
from fastapi.testclient import TestClient

from app.main import app
from ml.config import config
from ml.models import CycloneClassifier, CycloneEyeLocalizationModel
from ml.predict import predict_wind_intensity
from ml.eye_localization import validate_eye_annotation, compute_iou, get_eye_model_requirements
from ml.train import train_model
from ml.evaluate import evaluate_model
from ml.predict import predict_image

client = TestClient(app)


class TestWindBaselineInference:
    """Tests the historical wind intensity estimation model and endpoints."""

    def test_direct_wind_prediction(self):
        """Verify model returns expected physical outputs for Bay of Bengal cyclone."""
        features = {
            "latitude": 15.5,
            "longitude": 88.0,
            "central_pressure_hpa": 950.0,
            "dist2land_km": 150.0,
            "season": 2024,
            "month": 5,
            "day_of_year": 140,
            "subbasin": "BB"
        }
        res = predict_wind_intensity(features)
        assert res["status"] == "success"
        assert res["estimated_wind_speed_knots"] > 30.0
        assert res["estimated_wind_speed_kmh"] == round(res["estimated_wind_speed_knots"] * 1.852, 1)
        assert res["estimated_wind_speed_ms"] == round(res["estimated_wind_speed_knots"] * 0.514444, 1)
        assert "Cyclonic Storm" in res["estimated_imd_category"] or "Depression" in res["estimated_imd_category"]
        assert "disclaimer" in res
        assert "EXPERIMENTAL" in res["disclaimer"]

    def test_backend_wind_endpoint_valid(self):
        """Verify POST /api/predict/wind returns 200 and schema-valid response."""
        payload = {
            "latitude": 16.0,
            "longitude": 89.0,
            "central_pressure_hpa": 940.0,
            "dist2land_km": 120.0,
            "season": 2024,
            "month": 5,
            "subbasin": "BB"
        }
        response = client.post("/api/predict/wind", json=payload)
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "success"
        assert data["estimated_wind_speed_knots"] > 0
        assert "estimated_imd_category" in data

    def test_backend_wind_endpoint_validation_error(self):
        """Verify invalid parameters (e.g. latitude > 90) return 422 Unprocessable Entity."""
        bad_payload = {
            "latitude": 120.0,  # Invalid
            "longitude": 85.0,
            "central_pressure_hpa": 980.0
        }
        response = client.post("/api/predict/wind", json=bad_payload)
        assert response.status_code == 422


class TestBackendImageInferenceEndpoint:
    """Tests POST /api/predict/image handling, validation, and unavailable model status."""

    def test_image_endpoint_unconfigured_model(self):
        """Verify image upload returns model_unavailable status when vision model is not configured."""
        # Create a small valid test PNG in memory
        img = Image.new("RGB", (256, 256), color=(50, 100, 150))
        buf = io.BytesIO()
        img.save(buf, format="PNG")
        buf.seek(0)

        files = {"file": ("test_frame.png", buf, "image/png")}
        response = client.post("/api/predict/image", files=files)
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "model_unavailable"
        assert "not yet configured" in data["message"].lower()
        assert "disclaimer" in data

    def test_image_endpoint_invalid_mime_type(self):
        """Verify uploading text file returns 400 Bad Request."""
        text_buf = io.BytesIO(b"Hello world, this is a plain text file.")
        files = {"file": ("test.txt", text_buf, "text/plain")}
        response = client.post("/api/predict/image", files=files)
        assert response.status_code == 400
        assert "Unsupported file type" in response.json()["message"]

    def test_image_endpoint_empty_file(self):
        """Verify 0-byte file returns 400 Bad Request."""
        empty_buf = io.BytesIO(b"")
        files = {"file": ("empty.png", empty_buf, "image/png")}
        response = client.post("/api/predict/image", files=files)
        assert response.status_code == 400
        assert "empty" in response.json()["message"].lower()


class TestModelArchitectures:
    """Tests PyTorch neural network forward passes."""

    def test_classifier_forward_pass_mobilenet(self):
        model = CycloneClassifier(num_classes=3, architecture="mobilenet_v3_small", pretrained=False)
        dummy_input = torch.randn(2, 3, 256, 256)
        logits = model(dummy_input)
        assert logits.shape == (2, 3)
        probs = model.predict_proba(dummy_input)
        assert probs.shape == (2, 3)
        assert torch.allclose(probs.sum(dim=1), torch.ones(2), atol=1e-5)

    def test_eye_localization_forward_pass(self):
        model = CycloneEyeLocalizationModel(architecture="mobilenet_v3_small", pretrained=False)
        dummy_input = torch.randn(2, 3, 256, 256)
        bbox, presence = model(dummy_input)
        assert bbox.shape == (2, 4)
        assert presence.shape == (2, 1)
        # Verify sigmoid bounds [0, 1]
        assert (bbox >= 0.0).all() and (bbox <= 1.0).all()
        assert (presence >= 0.0).all() and (presence <= 1.0).all()


class TestEyeLocalizationSchemaAndValidation:
    """Tests ground truth schema validator and IoU calculation."""

    def test_valid_eye_annotation(self):
        valid_rec = {
            "image_filename": "cyclone_amphan_001.png",
            "storm_id": "2020136N10088",
            "eye_present": True,
            "bounding_box_normalized": {
                "x_min": 0.40,
                "y_min": 0.35,
                "x_max": 0.60,
                "y_max": 0.55
            },
            "eye_center_normalized": {
                "x": 0.50,
                "y": 0.45
            }
        }
        is_valid, err = validate_eye_annotation(valid_rec)
        assert is_valid is True
        assert err is None

    def test_invalid_eye_geometry_rejected(self):
        # x_min > x_max
        invalid_rec = {
            "image_filename": "bad_geom.png",
            "storm_id": "STORM01",
            "eye_present": True,
            "bounding_box_normalized": {
                "x_min": 0.70,
                "y_min": 0.20,
                "x_max": 0.30,  # Invalid
                "y_max": 0.50
            }
        }
        is_valid, err = validate_eye_annotation(invalid_rec)
        assert is_valid is False
        assert "Invalid horizontal geometry" in err

    def test_iou_computation(self):
        box1 = [0.0, 0.0, 0.5, 0.5]
        box2 = [0.0, 0.0, 0.5, 0.5]
        assert compute_iou(box1, box2) == 1.0

        box3 = [0.5, 0.5, 1.0, 1.0]
        assert compute_iou(box1, box3) == 0.0


class TestSyntheticVisionPipelineEndToEnd:
    """
    Tests the complete PyTorch training, checkpointing, and evaluation pipeline
    using isolated synthetic test fixtures (clearly labeled for software test verification).
    """

    @pytest.fixture
    def synthetic_dataset_dir(self, tmp_path):
        """Generates a minimal 3-class synthetic image dataset."""
        root = tmp_path / "synthetic_dataset"
        classes = ["No_Cyclone", "Tropical_Cyclone_Low", "Tropical_Cyclone_Severe"]

        for c_idx, c_name in enumerate(classes):
            c_dir = root / c_name
            c_dir.mkdir(parents=True, exist_ok=True)
            # Create 3 small synthetic pattern images per class with storm identifiers
            for s_idx in range(1, 4):
                arr = np.full((64, 64, 3), (c_idx + 1) * 60, dtype=np.uint8)
                img = Image.fromarray(arr)
                img_path = c_dir / f"STORM{s_idx:02d}_frame{c_idx}.png"
                img.save(img_path)

        return root

    def test_training_and_evaluation_pipeline(self, synthetic_dataset_dir, tmp_path):
        """Verify training 1 epoch, saving weights, and evaluating metrics works without error."""
        model_save_path = tmp_path / "test_model.pth"
        report_save_path = tmp_path / "test_report.json"

        # 1. Train 1 epoch
        train_res = train_model(
            data_dir=synthetic_dataset_dir,
            epochs=1,
            batch_size=4,
            lr=1e-3,
            architecture="mobilenet_v3_small",
            device="cpu",
            save_path=model_save_path,
            report_path=report_save_path
        )
        assert model_save_path.exists()
        assert len(train_res["history"]["train_loss"]) == 1

        # 2. Evaluate model
        eval_report_path = tmp_path / "eval_report.json"
        eval_res = evaluate_model(
            model_path=model_save_path,
            data_dir=synthetic_dataset_dir,
            report_path=eval_report_path,
            device="cpu"
        )
        assert eval_report_path.exists()
        assert "accuracy" in eval_res
        assert "confusion_matrix" in eval_res
        assert len(eval_res["confusion_matrix"]) == 3

        # 3. Single-image inference with trained checkpoint
        sample_img = synthetic_dataset_dir / "No_Cyclone" / "STORM01_frame0.png"
        pred = predict_image(sample_img, model_path=model_save_path, device="cpu")
        assert pred["status"] == "success"
        assert pred["predicted_class"] in ["No_Cyclone", "Tropical_Cyclone_Low", "Tropical_Cyclone_Severe"]
        assert 0.0 <= pred["confidence"] <= 1.0

