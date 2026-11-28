"""
Unit and Integration Tests for Track Forecasting & Landfall Estimation (Task 4)
SIH26070
"""

import sys
from pathlib import Path
from datetime import datetime, timedelta, timezone

# Add project root and backend to sys.path
root_dir = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(root_dir))
sys.path.insert(0, str(root_dir / "backend"))

import pytest
import numpy as np
from fastapi.testclient import TestClient

from app.main import app
from ml.geo_utils import (
    haversine_distance_km,
    initial_bearing_degrees,
    destination_point,
    normalize_longitude,
    longitude_diff
)
from ml.landfall import estimate_landfall, _segment_intersection_2d
from ml.track_forecast import (
    forecast_cyclone_track,
    PersistenceForecaster,
    MotionVectorForecaster,
    REPORT_PATH
)
from app.api.forecast import forecast_cyclone_positions, get_forecast_evaluation
from app.schemas.forecast import TrackForecastRequest, TrackObservation
from pydantic import ValidationError


class TestGeodesicUtilities:
    """Tests spherical trigonometry, Haversine, and wraparound math."""

    def test_haversine_known_distance(self):
        # Chennai (13.0827, 80.2707) to Kolkata (22.5726, 88.3639) is approx 1360-1370 km
        dist = haversine_distance_km(13.0827, 80.2707, 22.5726, 88.3639)
        assert 1350.0 < dist < 1380.0

    def test_zero_distance(self):
        dist = haversine_distance_km(15.0, 85.0, 15.0, 85.0)
        assert dist == 0.0

    def test_longitude_wraparound_normalization(self):
        assert normalize_longitude(190.0) == -170.0
        assert normalize_longitude(-190.0) == 170.0
        assert normalize_longitude(180.0) == -180.0

    def test_longitude_diff_across_antimeridian(self):
        # From 179°E to -179°W is an eastward step of +2 degrees, not -358 degrees
        diff = longitude_diff(-179.0, 179.0)
        assert abs(diff - 2.0) < 1e-5

    def test_bearing_cardinal_directions(self):
        # Due North
        b_north = initial_bearing_degrees(10.0, 80.0, 20.0, 80.0)
        assert abs(b_north - 0.0) < 1e-4 or abs(b_north - 360.0) < 1e-4

        # Due East
        b_east = initial_bearing_degrees(10.0, 80.0, 10.0, 90.0)
        assert abs(b_east - 90.0) < 1.0


class TestLandfallEstimation:
    """Tests coastal intersection and open-water trajectory detection."""

    def test_coastal_intersection_detected_odisha(self):
        # Trajectory heading northwest towards Odisha coast from central Bay of Bengal
        forecast_pts = [
            {"lead_hours": 0, "latitude": 16.0, "longitude": 88.5},
            {"lead_hours": 24, "latitude": 18.2, "longitude": 87.5},
            {"lead_hours": 48, "latitude": 20.5, "longitude": 86.5},  # Crosses Odisha coast (near Paradip ~20.2N, 86.6E)
            {"lead_hours": 72, "latitude": 22.5, "longitude": 85.8}
        ]
        res = estimate_landfall(forecast_pts, current_dist2land_km=350.0)
        assert res["landfall_expected"] is True
        assert res["status"] == "coastal_intersection_detected"
        assert "Odisha" in res["coastal_sector"] or "West Bengal" in res["coastal_sector"]
        assert 24.0 <= res["estimated_arrival_hours"] <= 48.0
        assert "disclaimer" in res

    def test_open_water_trajectory(self):
        # Trajectory tracking parallel to equator far out in southern Bay of Bengal
        forecast_pts = [
            {"lead_hours": 0, "latitude": 6.0, "longitude": 85.0},
            {"lead_hours": 24, "latitude": 6.5, "longitude": 87.0},
            {"lead_hours": 48, "latitude": 7.0, "longitude": 89.0},
            {"lead_hours": 72, "latitude": 7.5, "longitude": 91.0}
        ]
        res = estimate_landfall(forecast_pts, current_dist2land_km=500.0)
        assert res["landfall_expected"] is False
        assert res["status"] == "open_water_trajectory"

    def test_insufficient_forecast_points(self):
        single_pt = [{"lead_hours": 0, "latitude": 15.0, "longitude": 85.0}]
        res = estimate_landfall(single_pt)
        assert res["status"] == "insufficient_data"
        assert res["landfall_expected"] is False


class TestTrackForecastingEngine:
    """Tests track forecasting validation, sorting, and extrapolation."""

    def test_insufficient_history_rejected(self):
        single_fix = [{"latitude": 15.0, "longitude": 85.0, "iso_time": "2024-05-18T00:00:00Z"}]
        with pytest.raises(ValueError, match="At least 2"):
            forecast_cyclone_track(single_fix)

    def test_invalid_coordinates_rejected(self):
        bad_fixes = [
            {"latitude": 15.0, "longitude": 85.0, "iso_time": "2024-05-18T00:00:00Z"},
            {"latitude": 110.0, "longitude": 85.0, "iso_time": "2024-05-18T06:00:00Z"}  # Invalid lat
        ]
        with pytest.raises(ValueError, match="out of bounds"):
            forecast_cyclone_track(bad_fixes)

    def test_timestamp_sorting(self):
        # Provide points out of chronological order
        unordered_fixes = [
            {"latitude": 16.0, "longitude": 87.0, "iso_time": "2024-05-18T06:00:00Z"},
            {"latitude": 15.0, "longitude": 88.0, "iso_time": "2024-05-18T00:00:00Z"}
        ]
        res = forecast_cyclone_track(unordered_fixes)
        assert res["status"] == "success"
        # Current fix must be the latest chronological timestamp (06:00:00)
        assert "06:00:00" in res["current_fix"]["iso_time"]
        assert res["current_fix"]["latitude"] == 16.0

    def test_forecast_horizons_generated(self):
        fixes = [
            {"latitude": 14.0, "longitude": 88.5, "iso_time": "2024-05-18T00:00:00Z"},
            {"latitude": 14.6, "longitude": 88.0, "iso_time": "2024-05-18T03:00:00Z"},
            {"latitude": 15.2, "longitude": 87.5, "iso_time": "2024-05-18T06:00:00Z"}
        ]
        res = forecast_cyclone_track(fixes)
        assert res["status"] == "success"
        assert len(res["forecast_points"]) == 5
        horizons = [p["lead_hours"] for p in res["forecast_points"]]
        assert horizons == [6, 12, 24, 48, 72]
        # Predicted points must advance northwestward
        assert res["forecast_points"][2]["latitude"] > 15.2
        assert res["forecast_points"][2]["longitude"] < 87.5


class TestBackendForecastEndpoints:
    """Tests FastAPI /api/forecast/track and /api/forecast/evaluation endpoints directly without IOCP deadlock."""

    def test_post_forecast_track_valid(self):
        req = TrackForecastRequest(
            observations=[
                TrackObservation(latitude=14.5, longitude=88.0, iso_time="2024-05-18T00:00:00Z", wind_speed_knots=45.0),
                TrackObservation(latitude=15.1, longitude=87.5, iso_time="2024-05-18T06:00:00Z", wind_speed_knots=55.0),
                TrackObservation(latitude=15.8, longitude=87.0, iso_time="2024-05-18T12:00:00Z", wind_speed_knots=65.0)
            ],
            model_type="motion_vector"
        )
        res = forecast_cyclone_positions(req)
        data = res.model_dump()
        assert data["status"] == "success"
        assert len(data["forecast_points"]) == 5
        assert "landfall_assessment" in data
        assert "disclaimer" in data

    def test_post_forecast_track_too_few_observations(self):
        with pytest.raises(ValidationError):
            TrackForecastRequest(
                observations=[
                    TrackObservation(latitude=14.5, longitude=88.0, iso_time="2024-05-18T00:00:00Z")
                ]
            )

    def test_get_forecast_evaluation(self):
        data = get_forecast_evaluation()
        assert data["task"] == "Task 4: Track Forecasting and Landfall Estimation"
        assert "geodesic_error_benchmark" in data
        benchmark = data["geodesic_error_benchmark"]
        assert "Persistence" in benchmark
        assert "Motion Vector Extrapolator" in benchmark
        assert "Track GRU Sequence Model" in benchmark
        # Verify 24h, 48h, 72h stats present
        assert "24h" in benchmark["Motion Vector Extrapolator"]
        assert benchmark["Motion Vector Extrapolator"]["24h"]["mean_error_km"] < 200.0

