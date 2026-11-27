"""
Inference Module for Single Image and Wind Intensity Estimation
SIH26070: Cyclone AI - Task 3
"""

import sys
import json
import logging
import argparse
from pathlib import Path
from typing import Dict, Any, Optional

PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

import torch
import joblib
import pandas as pd
import numpy as np

from ml.config import config
from ml.models import CycloneClassifier
from ml.preprocessing import prepare_single_image
from datasets.scripts.parse_tracks import classify_imd, classify_saffir_simpson

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s"
)
logger = logging.getLogger("predict")

DISCLAIMER = (
    "EXPERIMENTAL RESEARCH MODEL. This AI output is generated for evaluation purposes "
    "under SIH26070 and does not constitute an official meteorological cyclone advisory. "
    "Always consult the India Meteorological Department (IMD) for official storm warnings."
)


def predict_image(
    image_path: Path,
    model_path: Path = config.image_model_path,
    device: str = config.device
) -> Dict[str, Any]:
    """
    Performs classification on a single satellite image.
    """
    image_path = Path(image_path)
    if not image_path.exists():
        raise FileNotFoundError(f"Image not found at: {image_path}")

    model_path = Path(model_path)
    if not model_path.exists():
        raise FileNotFoundError(
            f"No trained classifier checkpoint found at {model_path}. "
            "Please train or provide a model checkpoint first."
        )

    # Load checkpoint
    checkpoint = torch.load(model_path, map_location=device)
    class_names = checkpoint["class_names"]
    architecture = checkpoint.get("architecture", "mobilenet_v3_small")
    num_classes = len(class_names)

    model = CycloneClassifier(
        num_classes=num_classes,
        architecture=architecture,
        pretrained=False
    ).to(device)

    model.load_state_dict(checkpoint["state_dict"])
    model.eval()

    # Preprocess image
    image_tensor = prepare_single_image(str(image_path), target_size=config.image_size).to(device)

    with torch.no_grad():
        probabilities = model.predict_proba(image_tensor).squeeze(0).cpu().numpy()

    top_idx = int(np.argmax(probabilities))
    predicted_class = class_names[top_idx]
    confidence = float(probabilities[top_idx])

    prob_dict = {class_names[i]: round(float(probabilities[i]), 4) for i in range(num_classes)}

    return {
        "status": "success",
        "image_name": image_path.name,
        "predicted_class": predicted_class,
        "confidence": round(confidence, 4),
        "confidence_percent": round(confidence * 100, 2),
        "probabilities": prob_dict,
        "model_architecture": architecture,
        "disclaimer": DISCLAIMER
    }


def predict_wind_intensity(
    features: Dict[str, Any],
    model_path: Path = config.wind_model_path
) -> Dict[str, Any]:
    """
    Estimates tropical cyclone wind speed and IMD category from meteorological parameters.
    """
    model_path = Path(model_path)
    if not model_path.exists():
        raise FileNotFoundError(
            f"Trained wind intensity model not found at {model_path}. "
            "Run ml/wind_baseline.py to train the model first."
        )

    artifact = joblib.load(model_path)
    pipeline = artifact["pipeline"]
    feature_names = artifact["feature_names"]

    # Construct single-row DataFrame
    row = {}
    for col in feature_names:
        if col.startswith("subbasin_"):
            sub_name = col.replace("subbasin_", "")
            row[col] = 1.0 if features.get("subbasin") == sub_name else 0.0
        else:
            row[col] = float(features.get(col, 0.0))

    input_df = pd.DataFrame([row], columns=feature_names)
    pred_knots = float(pipeline.predict(input_df)[0])
    pred_knots = max(10.0, round(pred_knots, 1))  # Physical lower bound for storms

    pred_kmh = round(pred_knots * 1.852, 1)
    pred_ms = round(pred_knots * 0.514444, 1)

    imd_cat = classify_imd(pred_knots)
    saffir_cat = classify_saffir_simpson(pred_knots)

    return {
        "status": "success",
        "estimated_wind_speed_knots": pred_knots,
        "estimated_wind_speed_kmh": pred_kmh,
        "estimated_wind_speed_ms": pred_ms,
        "estimated_imd_category": imd_cat,
        "estimated_saffir_simpson_category": saffir_cat,
        "model_used": artifact.get("best_model_name", "Gradient Boosting Regressor"),
        "model_test_mae_knots": artifact.get("test_mae_knots"),
        "disclaimer": DISCLAIMER
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Run Cyclone AI Inference")
    subparsers = parser.add_subparsers(dest="subcommand", required=True)

    # Image inference
    p_img = subparsers.add_parser("image", help="Predict cyclone class from satellite image")
    p_img.add_argument("--image", type=str, required=True, help="Path to input image")
    p_img.add_argument("--model", type=str, default=str(config.image_model_path))

    # Wind intensity inference
    p_wind = subparsers.add_parser("wind", help="Predict wind speed from track observations")
    p_wind.add_argument("--lat", type=float, required=True, help="Latitude (°N)")
    p_wind.add_argument("--lon", type=float, required=True, help="Longitude (°E)")
    p_wind.add_argument("--pressure", type=float, required=True, help="Central pressure (hPa)")
    p_wind.add_argument("--dist2land", type=float, default=200.0, help="Distance to land (km)")
    p_wind.add_argument("--season", type=int, default=2024, help="Season year")
    p_wind.add_argument("--month", type=int, default=5, help="Month (1-12)")
    p_wind.add_argument("--subbasin", type=str, default="BB", choices=["BB", "AS", "MM"])

    args = parser.parse_args()

    if args.subcommand == "image":
        result = predict_image(Path(args.image), model_path=Path(args.model))
        print(json.dumps(result, indent=2))
    elif args.subcommand == "wind":
        params = {
            "latitude": args.lat,
            "longitude": args.lon,
            "central_pressure_hpa": args.pressure,
            "dist2land_km": args.dist2land,
            "season": args.season,
            "month": args.month,
            "day_of_year": args.month * 30,
            "subbasin": args.subbasin
        }
        result = predict_wind_intensity(params)
        print(json.dumps(result, indent=2))

