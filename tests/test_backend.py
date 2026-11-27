import sys
from pathlib import Path

# Add backend directory to Python path so app can be imported
backend_path = Path(__file__).parent.parent / "backend"
sys.path.insert(0, str(backend_path))

import pytest
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)

def test_root_endpoint():
    """Verify that root endpoint responds with basic service metadata."""
    response = client.get("/")
    assert response.status_code == 200
    data = response.json()
    assert data["project"] == "Cyclone AI"
    assert data["problem_statement"] == "SIH26070"
    assert "endpoints" in data

def test_health_endpoint():
    """Verify GET /api/health returns healthy status and confirms AI model is not configured."""
    response = client.get("/api/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "healthy"
    assert data["service"] == "Cyclone AI"
    assert data["problem_statement"] == "SIH26070"
    assert data["ai_model_configured"] is False
    assert "not configured" in data["ai_model_status"].lower()
    assert "timestamp" in data

def test_cors_headers():
    """Verify CORS headers are returned for allowed Vite origin."""
    headers = {
        "Origin": "http://localhost:5173",
        "Access-Control-Request-Method": "GET"
    }
    response = client.options("/api/health", headers=headers)
    assert response.status_code == 200
    assert response.headers.get("access-control-allow-origin") == "http://localhost:5173"

def test_404_handling():
    """Verify custom error handling returns structured JSON for non-existent routes."""
    response = client.get("/api/non-existent-route")
    assert response.status_code == 404
    data = response.json()
    assert data["error"] is True
    assert data["status_code"] == 404

