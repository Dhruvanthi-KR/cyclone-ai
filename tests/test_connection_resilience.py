import re
import sys
from pathlib import Path

root_dir = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(root_dir))
sys.path.insert(0, str(root_dir / "backend"))

from app.core.config import settings
from app.main import app
from fastapi.testclient import TestClient

def test_cors_configuration():
    print("[TEST] Checking settings.CORS_ORIGINS...")
    origins = settings.CORS_ORIGINS
    print(f"  Configured origins: {origins}")
    assert "https://cyclone-ai-ruddy.vercel.app" in origins, "Production frontend must be in CORS_ORIGINS"
    assert "https://cyclone-ai.vercel.app" in origins, "Legacy production frontend must be in CORS_ORIGINS"
    assert "http://localhost:5173" in origins, "Localhost 5173 must be in CORS_ORIGINS"
    assert "http://127.0.0.1:5173" in origins, "Localhost 127.0.0.1 must be in CORS_ORIGINS"
    assert "*" not in origins, "Wildcard '*' must NOT be in CORS_ORIGINS when credentials are true"

    print("[TEST] Checking settings.CORS_ORIGIN_REGEX...")
    regex = settings.CORS_ORIGIN_REGEX
    print(f"  Regex: {regex}")
    assert regex is not None, "CORS_ORIGIN_REGEX must be defined"
    pattern = re.compile(regex)
    assert pattern.match("https://cyclone-ai-ruddy.vercel.app"), "Regex must match production Vercel app"
    assert pattern.match("https://cyclone-ai-git-fix-branch.vercel.app"), "Regex must match Vercel preview deploys"
    assert not pattern.match("https://malicious-site.com"), "Regex must NOT match unauthorized origins"
    print("  -> CORS config verification PASSED")

def test_health_endpoints():
    print("[TEST] Testing health endpoints via TestClient...")
    client = TestClient(app)

    # 1. Standard /api/health
    res_api = client.get("/api/health")
    assert res_api.status_code == 200, f"Expected 200, got {res_api.status_code}"
    data_api = res_api.json()
    assert data_api["status"] == "healthy"
    assert data_api["service"] == "Cyclone AI"
    print("  -> /api/health responded 200 OK healthy")

    # 2. Root /health alias
    res_root = client.get("/health")
    assert res_root.status_code == 200, f"Expected 200, got {res_root.status_code}"
    data_root = res_root.json()
    assert data_root["status"] == "healthy"
    print("  -> /health alias responded 200 OK healthy")

    # 3. Preflight OPTIONS from production origin
    headers = {
        "Origin": "https://cyclone-ai-ruddy.vercel.app",
        "Access-Control-Request-Method": "GET"
    }
    opt_res = client.options("/api/health", headers=headers)
    assert opt_res.status_code == 200
    assert opt_res.headers.get("access-control-allow-origin") == "https://cyclone-ai-ruddy.vercel.app"
    assert opt_res.headers.get("access-control-allow-credentials") == "true"
    print("  -> Preflight OPTIONS from https://cyclone-ai-ruddy.vercel.app PASSED with credentials")

    # 4. Actual GET with Origin header
    get_res = client.get("/api/health", headers={"Origin": "https://cyclone-ai-ruddy.vercel.app"})
    assert get_res.status_code == 200
    assert get_res.headers.get("access-control-allow-origin") == "https://cyclone-ai-ruddy.vercel.app"
    assert get_res.headers.get("access-control-allow-credentials") == "true"
    print("  -> GET /api/health from https://cyclone-ai-ruddy.vercel.app PASSED with credentials")

def test_application_endpoints_consistency():
    print("[TEST] Testing consistency of health and application endpoints...")
    client = TestClient(app)

    health_res = client.get("/api/health")
    summary_res = client.get("/api/cyclones/summary")

    assert health_res.status_code == 200
    assert summary_res.status_code == 200
    summary_data = summary_res.json()
    assert summary_data["dataset_name"] is not None
    assert "modern_satellite_era_statistics" in summary_data
    print("  -> Health and application summary endpoints are consistent and operational")

if __name__ == "__main__":
    print("=== RUNNING BACKEND CONNECTION RESILIENCE TESTS ===")
    test_cors_configuration()
    test_health_endpoints()
    test_application_endpoints_consistency()
    print("=== ALL BACKEND CONNECTION RESILIENCE TESTS PASSED ===")
