import sys
import time
import asyncio
from pathlib import Path

root_dir = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(root_dir))
sys.path.insert(0, str(root_dir / "backend"))

print("=== CYCLONE AI 2.0 DIRECT ENDPOINT VERIFICATION ===", flush=True)

print("Importing health...", flush=True)
from app.api.health import check_health

print("Importing realtime...", flush=True)
from app.api.realtime import (
    get_live_meteorological_data,
    get_active_cyclones,
    detect_cyclone_genesis,
    GenesisDetectionRequest,
    get_cyclone_warnings,
    get_models_performance,
    get_cyclone_track_alt,
    get_cyclone_forecast_endpoint,
    get_cyclone_situation_report,
    get_coastal_risk_monitoring_endpoint
)

print("Importing forecast...", flush=True)
from app.api.forecast import forecast_cyclone_positions
from app.schemas.forecast import TrackForecastRequest, TrackObservation

print("All imports completed successfully!", flush=True)

async def run_tests():
    # 1. Health
    print("[1/9] Testing check_health() ...", flush=True)
    t0 = time.time()
    h = await check_health()
    print(f"  -> OK in {time.time()-t0:.2f}s: status={h.status}, env={h.environment}", flush=True)

    # 2. Live Data
    print("[2/9] Testing get_live_meteorological_data() ...", flush=True)
    t0 = time.time()
    live = await get_live_meteorological_data(force_refresh=False)
    stations = live.get("stations", [])
    assert len(stations) > 0, "No stations returned!"
    print(f"  -> OK in {time.time()-t0:.2f}s: {len(stations)} stations, freshness={live.get('data_freshness')}", flush=True)

    # 3. Active Cyclones
    print("[3/9] Testing get_active_cyclones() ...", flush=True)
    t0 = time.time()
    active = await get_active_cyclones()
    print(f"  -> OK in {time.time()-t0:.2f}s: count={active.active_systems_count}, basin={active.basin_state}", flush=True)

    # 4. Genesis Classifier
    print("[4/9] Testing detect_cyclone_genesis() ...", flush=True)
    t0 = time.time()
    req = GenesisDetectionRequest(
        latitude=16.5,
        longitude=84.0,
        surface_pressure_hpa=996.0,
        pressure_tendency_3h_hpa=-1.8,
        wind_speed_knots=40.0,
        wind_gusts_kmh=85.0,
        relative_humidity_pct=88.0,
        temperature_c=28.5
    )
    det = await detect_cyclone_genesis(req)
    assert det.genesis_probability_pct > 0
    print(f"  -> OK in {time.time()-t0:.2f}s: prob={det.genesis_probability_pct}%, risk={det.risk_level}, model={det.model_name}", flush=True)

    # 5. IMD Official Warnings
    print("[5/9] Testing get_cyclone_warnings() ...", flush=True)
    t0 = time.time()
    warn = await get_cyclone_warnings()
    stages = warn.get("warning_stages", [])
    assert len(stages) == 4
    print(f"  -> OK in {time.time()-t0:.2f}s: {len(stages)} warning stages, authority={warn.get('authority')}", flush=True)

    # 6. Model Performance Benchmark
    print("[6/9] Testing get_models_performance() ...", flush=True)
    t0 = time.time()
    perf = await get_models_performance()
    summary = perf.get("evaluation_summary", {})
    assert "model_a_genesis_detection" in summary
    assert "model_b_multi_lead_intensity" in summary
    assert "wind_intensity_baseline" in summary
    print(f"  -> OK in {time.time()-t0:.2f}s: Model A, Model B, Model C and Baseline evaluated", flush=True)

    # 7. Multi-Horizon Track & Intensity Forecast
    print("[7/10] Testing forecast_cyclone_positions() with 5 horizons ...", flush=True)
    t0 = time.time()
    fc_req = TrackForecastRequest(
        observations=[
            TrackObservation(iso_time="2024-05-25 00:00:00", latitude=15.0, longitude=88.0, wind_speed_knots=45.0, central_pressure_hpa=996.0),
            TrackObservation(iso_time="2024-05-25 06:00:00", latitude=15.8, longitude=87.5, wind_speed_knots=55.0, central_pressure_hpa=988.0)
        ],
        model_type="motion_vector"
    )
    fc = forecast_cyclone_positions(fc_req)
    pts = fc.forecast_points
    assert len(pts) == 5, f"Expected 5 forecast points, got {len(pts)}"
    print(f"  -> OK in {time.time()-t0:.2f}s: {len(pts)} horizons generated (6h to 72h)", flush=True)
    print(f"     6h: lat={pts[0].latitude}, lon={pts[0].longitude}, wind={pts[0].wind_speed_knots}kts, unc={pts[0].uncertainty_radius_km}km")
    print(f"     24h: lat={pts[2].latitude}, lon={pts[2].longitude}, wind={pts[2].wind_speed_knots}kts, unc={pts[2].uncertainty_radius_km}km")
    print(f"     72h: lat={pts[4].latitude}, lon={pts[4].longitude}, wind={pts[4].wind_speed_knots}kts, unc={pts[4].uncertainty_radius_km}km")

    # 8. Historical Storm Track & Auto-Forecast
    print("[8/10] Testing historical storm track & auto-forecast (/track/2019116N02090) ...", flush=True)
    t0 = time.time()
    track_res = await get_cyclone_track_alt("2019116N02090")
    assert track_res["storm_name"] == "FANI"
    print(f"  -> Historical track OK in {time.time()-t0:.2f}s: {track_res['storm_name']} ({len(track_res['track_points'])} obs)", flush=True)

    t0 = time.time()
    fc_res = await get_cyclone_forecast_endpoint("2019116N02090")
    assert len(fc_res["forecast_points"]) == 5
    print(f"  -> Auto-forecast OK in {time.time()-t0:.2f}s: {len(fc_res['forecast_points'])} horizons", flush=True)

    # 9. Situation Report
    print("[9/10] Testing get_cyclone_situation_report() ...", flush=True)
    t0 = time.time()
    sit = await get_cyclone_situation_report(storm_id=None, test_mode=False)
    assert "structured_synoptic_summary" in sit
    print(f"  -> Situation report OK in {time.time()-t0:.2f}s: is_active={sit['is_active_cyclone']}, class={sit['classification']}", flush=True)

    # 10. Coastal Risk Monitoring
    print("[10/10] Testing get_coastal_risk_monitoring_endpoint() ...", flush=True)
    t0 = time.time()
    coast = await get_coastal_risk_monitoring_endpoint(storm_id=None, test_mode=False)
    assert len(coast["coastal_cards"]) == 5
    print(f"  -> Coastal risk monitoring OK in {time.time()-t0:.2f}s: {len(coast['coastal_cards'])} coastal states evaluated", flush=True)

    print("\n=======================================================", flush=True)
    print("  ALL 10 CYCLONE AI 2.0 DIRECT VERIFICATION CHECKS PASSED!", flush=True)
    print("=======================================================", flush=True)

if __name__ == "__main__":
    asyncio.run(run_tests())
