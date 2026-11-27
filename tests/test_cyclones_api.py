"""
Unit and Integration Tests for Historical Cyclone Endpoints
SIH26070: Cyclone AI - Task 5
"""

import sys
from pathlib import Path

# Add backend directory to Python path
backend_path = Path(__file__).parent.parent / "backend"
sys.path.insert(0, str(backend_path))

import pytest
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def test_cyclones_summary_endpoint():
    """Verify GET /api/cyclones/summary returns valid real dataset metadata."""
    response = client.get("/api/cyclones/summary")
    assert response.status_code == 200
    data = response.json()
    assert data["problem_statement"] == "SIH26070"
    assert "NOAA" in data["source_authority"]
    assert "modern_satellite_era_statistics" in data
    stats = data["modern_satellite_era_statistics"]
    assert stats["total_records"] > 10000
    assert stats["unique_cyclones"] > 300


def test_cyclones_list_default():
    """Verify GET /api/cyclones/list returns historical cyclones without filter."""
    response = client.get("/api/cyclones/list?limit=10")
    assert response.status_code == 200
    data = response.json()
    assert data["total"] > 300
    assert data["count"] == 10
    assert len(data["cyclones"]) == 10
    
    first = data["cyclones"][0]
    assert "storm_id" in first
    assert "storm_name" in first
    assert "season" in first
    assert "subbasin" in first


def test_cyclones_list_search_fani():
    """Verify searching for 'FANI' returns the 2019 Extremely Severe Cyclonic Storm."""
    response = client.get("/api/cyclones/list?q=FANI")
    assert response.status_code == 200
    data = response.json()
    assert data["total"] >= 1
    fani = next(s for s in data["cyclones"] if s["storm_name"] == "FANI")
    assert fani["season"] == 2019
    assert fani["subbasin"] == "BB"
    assert fani["track_points_count"] > 30
    assert fani["max_wind_speed_knots"] >= 100


def test_cyclones_list_filter_basin_arabian_sea():
    """Verify filtering by Arabian Sea (AS) only returns AS storms."""
    response = client.get("/api/cyclones/list?basin=AS&limit=15")
    assert response.status_code == 200
    data = response.json()
    assert data["count"] > 0
    for storm in data["cyclones"]:
        assert storm["subbasin"] == "AS"


def test_cyclone_track_detail_valid():
    """Verify retrieving chronological track for a known storm (FANI: 2019116N02090)."""
    response = client.get("/api/cyclones/2019116N02090/track")
    assert response.status_code == 200
    data = response.json()
    assert data["storm_id"] == "2019116N02090"
    assert data["storm_name"] == "FANI"
    assert data["season"] == 2019
    assert len(data["track_points"]) > 0
    
    first_pt = data["track_points"][0]
    assert "latitude" in first_pt
    assert "longitude" in first_pt
    assert "iso_time" in first_pt
    assert -90.0 <= first_pt["latitude"] <= 90.0
    assert -180.0 <= first_pt["longitude"] <= 180.0


def test_cyclone_track_not_found():
    """Verify 404 response for nonexistent storm ID."""
    response = client.get("/api/cyclones/NONEXISTENT99999/track")
    assert response.status_code == 404
    data = response.json()
    assert "not found" in data["message"].lower()
