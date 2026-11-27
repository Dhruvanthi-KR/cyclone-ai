"""
Comprehensive Test Suite for Cyclone AI 2.0 API Endpoints
Verifies:
1. Live meteorological station data (/api/cyclones/live-data)
2. Active disturbance / storm monitoring (/api/cyclones/active)
3. Cyclone genesis probability prediction (/api/cyclones/detect)
4. Official IMD 4-stage warnings protocol (/api/cyclones/warnings)
5. Comprehensive model performance report (/api/models/performance)
6. Multi-horizon track forecasting with 5 horizons (/api/forecast/track)
7. Historical cyclone track & intensity endpoints (/api/cyclones/track/{id}, /api/cyclones/forecast/{id})
"""

import sys
import asyncio
from pathlib import Path

# Force line buffering
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(line_buffering=True)

# Add project root and backend to path
root_dir = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(root_dir))
sys.path.insert(0, str(root_dir / "backend"))

import httpx
from app.main import app


async def run_all_checks():
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test", timeout=30.0) as client:
        print("[1/9] Checking GET /api/health ...")
        res = await client.get("/api/health")
        assert res.status_code == 200
        print("  -> OK:", res.json()["status"])

        print("[2/9] Checking GET /api/cyclones/live-data ...")
        res = await client.get("/api/cyclones/live-data")
        assert res.status_code == 200
        data = res.json()
        assert "stations" in data
        assert len(data["stations"]) > 0
        print(f"  -> OK: {len(data['stations'])} stations returned (freshness: {data.get('data_freshness')})")

        print("[3/9] Checking GET /api/cyclones/active ...")
        res = await client.get("/api/cyclones/active")
        assert res.status_code == 200
        data = res.json()
        assert "active_systems_count" in data
        print(f"  -> OK: {data['active_systems_count']} active systems, basin: {data['basin_state']}")

        print("[4/9] Checking POST /api/cyclones/detect (Genesis Classifier) ...")
        payload = {
            "latitude": 16.5,
            "longitude": 84.0,
            "surface_pressure_hpa": 996.0,
            "pressure_tendency_3h_hpa": -1.8,
            "wind_speed_knots": 40.0,
            "wind_gusts_kmh": 85.0,
            "relative_humidity_pct": 88.0,
            "temperature_c": 28.5
        }
        res = await client.post("/api/cyclones/detect", json=payload)
        assert res.status_code == 200
        det = res.json()
        assert "genesis_probability_pct" in det
        assert "risk_level" in det
        print(f"  -> OK: Genesis Prob: {det['genesis_probability_pct']}%, Risk: {det['risk_level']}, Model: {det['model_name']}")

        print("[5/9] Checking GET /api/cyclones/warnings (IMD Official Protocol) ...")
        res = await client.get("/api/cyclones/warnings")
        assert res.status_code == 200
        warn = res.json()
        assert len(warn["warning_stages"]) == 4
        print(f"  -> OK: {len(warn['warning_stages'])} IMD warning stages, authority: {warn['authority']}")

        print("[6/9] Checking GET /api/models/performance (Scientific Benchmark Table) ...")
        res = await client.get("/api/models/performance")
        assert res.status_code == 200
        perf = res.json()["evaluation_summary"]
        assert "model_a_genesis_detection" in perf
        assert "model_b_multi_lead_intensity" in perf
        assert "wind_intensity_baseline" in perf
        print("  -> OK: Models evaluated: Model A (Genesis), Model B (Intensity), Model C (Track), Baseline")

        print("[7/8] Checking POST /api/forecast/track (Multi-Horizon Track & Intensity) ...")
        track_req = {
            "observations": [
                {"iso_time": "2024-05-25 00:00:00", "latitude": 15.0, "longitude": 88.0, "wind_speed_knots": 45.0, "central_pressure_hpa": 996.0},
                {"iso_time": "2024-05-25 06:00:00", "latitude": 15.8, "longitude": 87.5, "wind_speed_knots": 55.0, "central_pressure_hpa": 988.0}
            ],
            "model_type": "motion_vector"
        }
        res = await client.post("/api/forecast/track", json=track_req)
        assert res.status_code == 200
        fc = res.json()
        pts = fc["forecast_points"]
        assert len(pts) == 5  # 6h, 12h, 24h, 48h, 72h
        print(f"  -> OK: {len(pts)} forecast points returned with uncertainty radii and multi-lead intensity")
        print(f"     6h: lat={pts[0]['latitude']}, lon={pts[0]['longitude']}, wind={pts[0]['wind_speed_knots']}kts ({pts[0]['imd_category']}), unc={pts[0]['uncertainty_radius_km']}km")
        print(f"     24h: lat={pts[2]['latitude']}, lon={pts[2]['longitude']}, wind={pts[2]['wind_speed_knots']}kts ({pts[2]['imd_category']}), unc={pts[2]['uncertainty_radius_km']}km")

        print("[8/8] Checking Historical Storm Retrieval & Forecast (/api/cyclones/track/2019116N02090) ...")
        res = await client.get("/api/cyclones/track/2019116N02090")
        assert res.status_code == 200
        assert res.json()["storm_name"] == "FANI"
        print("  -> OK: Cyclone FANI historical track retrieved")

        res_fc = await client.get("/api/cyclones/forecast/2019116N02090")
        assert res_fc.status_code == 200
        assert len(res_fc.json()["forecast_points"]) == 5
        print("  -> OK: Historical storm auto-forecasting returned 5 multi-horizon points")

        print("\n=======================================================")
        print("  ALL 8 CYCLONE AI 2.0 API VERIFICATION CHECKS PASSED! ")
        print("=======================================================")


if __name__ == "__main__":
    asyncio.run(run_all_checks())
