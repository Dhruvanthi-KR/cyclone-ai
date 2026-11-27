"""
Comprehensive End-to-End System Integration Tests
SIH26070: Cyclone AI - Task 6
Verifies end-to-end integration across datasets, ML models, track forecasting,
landfall estimation, and API error contracts.
"""

import io
import sys
from pathlib import Path
from PIL import Image

# Add backend directory to Python path
backend_path = Path(__file__).parent.parent / "backend"
sys.path.insert(0, str(backend_path))

import pytest
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def test_system_health_and_root_metadata():
    """Verify backend root and health check endpoints respond with correct status."""
    root_res = client.get("/")
    assert root_res.status_code == 200
    root_data = root_res.json()
    assert root_data["project"] == "Cyclone AI"
    assert root_data["problem_statement"] == "SIH26070"

    health_res = client.get("/api/health")
    assert health_res.status_code == 200
    health_data = health_res.json()
    assert health_data["status"] == "healthy"
    assert health_data["problem_statement"] == "SIH26070"


def test_end_to_end_cyclone_query_and_track():
    """Verify searching for Super Cyclone AMPHAN and retrieving its chronological track."""
    # 1. Summary metadata
    summary_res = client.get("/api/cyclones/summary")
    assert summary_res.status_code == 200
    summary_data = summary_res.json()
    assert "modern_satellite_era_statistics" in summary_data

    # 2. Search for AMPHAN
    search_res = client.get("/api/cyclones/list?q=AMPHAN")
    assert search_res.status_code == 200
    cyclones = search_res.json()["cyclones"]
    assert len(cyclones) >= 1
    amphan = next(s for s in cyclones if s["storm_name"] == "AMPHAN")
    assert amphan["season"] == 2020
    assert amphan["subbasin"] == "BB"

    # 3. Retrieve full track
    track_res = client.get(f"/api/cyclones/{amphan['storm_id']}/track")
    assert track_res.status_code == 200
    track_data = track_res.json()
    assert track_data["storm_name"] == "AMPHAN"
    assert len(track_data["track_points"]) >= 30
    first_fix = track_data["track_points"][0]
    assert "latitude" in first_fix
    assert "longitude" in first_fix
    assert "wind_speed_kmh" in first_fix


def test_end_to_end_wind_estimation_valid():
    """Verify wind intensity model inference via POST /api/predict/wind."""
    payload = {
        "latitude": 17.5,
        "longitude": 88.2,
        "central_pressure_hpa": 940.0,
        "dist2land_km": 150.0,
        "season": 2024,
        "month": 5,
        "subbasin": "BB"
    }
    response = client.post("/api/predict/wind", json=payload)
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "success"
    assert data["estimated_wind_speed_knots"] > 50.0
    assert data["estimated_wind_speed_kmh"] > 90.0
    assert "estimated_imd_category" in data
    assert "model_used" in data
    assert "disclaimer" in data


def test_end_to_end_wind_estimation_out_of_bounds_rejection():
    """Verify that unphysical atmospheric pressures are rejected."""
    invalid_payload = {
        "latitude": 17.5,
        "longitude": 88.2,
        "central_pressure_hpa": 500.0,  # Below physical minimum of 800 hPa
        "dist2land_km": 150.0,
        "season": 2024,
        "month": 5,
        "subbasin": "BB"
    }
    response = client.post("/api/predict/wind", json=invalid_payload)
    assert response.status_code == 422
    data = response.json()
    assert data["error"] is True


def test_end_to_end_forecast_track_and_landfall():
    """Verify track forecasting and coastal landfall assessment for Cyclone Fani sequence."""
    payload = {
        "observations": [
            {"iso_time": "2019-04-30 06:00:00", "latitude": 12.3, "longitude": 86.2, "dist2land_km": 430.0},
            {"iso_time": "2019-04-30 12:00:00", "latitude": 12.8, "longitude": 85.7, "dist2land_km": 390.0},
            {"iso_time": "2019-04-30 18:00:00", "latitude": 13.4, "longitude": 85.3, "dist2land_km": 360.0},
            {"iso_time": "2019-05-01 00:00:00", "latitude": 14.1, "longitude": 85.0, "dist2land_km": 330.0}
        ],
        "model_type": "motion_vector"
    }
    response = client.post("/api/forecast/track", json=payload)
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "success"
    assert len(data["forecast_points"]) == 3
    horizons = [p["lead_hours"] for p in data["forecast_points"]]
    assert horizons == [24, 48, 72]

    # Check current fix translation telemetry
    curr = data["current_fix"]
    assert "estimated_translation_speed_kmh" in curr
    assert "heading_degrees" in curr

    # Check landfall assessment
    landfall = data["landfall_assessment"]
    assert "landfall_expected" in landfall
    assert "disclaimer" in landfall
    assert "SIH26070" in data["disclaimer"]


def test_end_to_end_forecast_too_few_observations_rejected():
    """Verify that providing only 1 track fix is rejected with HTTP 422 (Pydantic min_length=2)."""
    payload = {
        "observations": [
            {"iso_time": "2019-04-30 06:00:00", "latitude": 12.3, "longitude": 86.2}
        ]
    }
    response = client.post("/api/forecast/track", json=payload)
    assert response.status_code == 422


def test_end_to_end_forecast_evaluation_benchmark_integrity():
    """Verify that benchmark report includes all three evaluated models across all horizons."""
    response = client.get("/api/forecast/evaluation")
    assert response.status_code == 200
    data = response.json()
    assert "geodesic_error_benchmark" in data
    benchmarks = data["geodesic_error_benchmark"]
    assert "Persistence" in benchmarks
    assert "Motion Vector Extrapolator" in benchmarks
    assert "Track GRU Sequence Model" in benchmarks

    for model_name in ["Persistence", "Motion Vector Extrapolator", "Track GRU Sequence Model"]:
        assert "24h" in benchmarks[model_name]
        assert "48h" in benchmarks[model_name]
        assert "72h" in benchmarks[model_name]
        assert benchmarks[model_name]["24h"]["mean_error_km"] > 0


def test_end_to_end_image_endpoint_unconfigured_model():
    """Verify image upload endpoint gracefully reports model_unavailable without fake results."""
    img = Image.new("RGB", (64, 64), color=(30, 60, 90))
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
