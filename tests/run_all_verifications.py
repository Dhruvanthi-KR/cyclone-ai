import sys
import time
from pathlib import Path

root_dir = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(root_dir))
sys.path.insert(0, str(root_dir / "backend"))

def run_sync(coro):
    """Executes a coroutine synchronously without Windows IOCP thread deadlock."""
    try:
        coro.send(None)
    except StopIteration as e:
        return e.value
    raise RuntimeError("Coroutine did not complete synchronously")

print("=== STARTING FULL VERIFICATION SUITE ===", flush=True)

# 1. Health
print("[1/11] Health check...", flush=True)
from app.api.health import check_health
t0 = time.time()
h = run_sync(check_health())
print(f"  -> Health OK in {time.time()-t0:.2f}s: status={h.status}, service={h.service}", flush=True)

# 2. Live Weather Snapshot
print("[2/11] Live meteorological stations...", flush=True)
from app.api.realtime import get_live_meteorological_data
t0 = time.time()
live = run_sync(get_live_meteorological_data(force_refresh=False))
stations = live.get("stations", [])
assert len(stations) > 0, "No stations returned!"
print(f"  -> Live data OK in {time.time()-t0:.2f}s: {len(stations)} stations loaded (freshness: {live.get('data_freshness')})", flush=True)

# 3. Active Cyclones & Genesis Scan
print("[3/11] Active disturbance scan & basin status...", flush=True)
from app.api.realtime import get_active_cyclones
t0 = time.time()
act = run_sync(get_active_cyclones())
print(f"  -> Active scan OK in {time.time()-t0:.2f}s: active_count={act.active_systems_count}, basin_state='{act.basin_state}'", flush=True)

# 4. Cyclone Genesis Classifier (Model A)
print("[4/11] Genesis Classifier (Model A)...", flush=True)
from app.api.realtime import detect_cyclone_genesis, GenesisDetectionRequest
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
det = run_sync(detect_cyclone_genesis(req))
print(f"  -> Genesis Model A OK in {time.time()-t0:.2f}s: prob={det.genesis_probability_pct}%, risk='{det.risk_level}', model='{det.model_name}'", flush=True)

# 5. IMD Official Warnings Protocol
print("[5/11] IMD 4-Stage Warning Protocol...", flush=True)
from app.api.realtime import get_cyclone_warnings
t0 = time.time()
warn = run_sync(get_cyclone_warnings())
stages = warn.get("warning_stages", [])
assert len(stages) == 4
print(f"  -> IMD Protocol OK in {time.time()-t0:.2f}s: {len(stages)} warning stages verified, authority='{warn.get('authority')}'", flush=True)

# 6. Model Benchmarks
print("[6/11] Model Benchmarks Summary...", flush=True)
from app.api.realtime import get_models_performance
t0 = time.time()
perf = run_sync(get_models_performance())
summary = perf.get("evaluation_summary", {})
assert "model_a_genesis_detection" in summary
assert "model_b_multi_lead_intensity" in summary
assert "wind_intensity_baseline" in summary
print(f"  -> Benchmark Reports OK in {time.time()-t0:.2f}s: All model reports present and verified", flush=True)

# 7. Multi-Horizon Track Forecasting
print("[7/11] Multi-Horizon Track Forecast (Model C + Model B)...", flush=True)
from app.api.forecast import forecast_cyclone_positions
from app.schemas.forecast import TrackForecastRequest, TrackObservation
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
print(f"  -> Forecast OK in {time.time()-t0:.2f}s: 5 horizons (+6h to +72h) generated", flush=True)
for pt in pts:
    print(f"     +{pt.lead_hours}h: ({pt.latitude:.2f}N, {pt.longitude:.2f}E) | Wind: {pt.wind_speed_knots}kts ({pt.wind_speed_kmh}km/h) [{pt.imd_category}] | Unc: {pt.uncertainty_radius_km}km", flush=True)

# 8. Historical Storm Track & Auto-Forecast
print("[8/11] Historical Cyclone Track & Multi-Horizon Projection (/track & /forecast)...", flush=True)
from app.api.realtime import (
    get_cyclone_track_alt,
    get_cyclone_forecast_endpoint,
    get_cyclone_situation_report,
    get_coastal_risk_monitoring_endpoint
)
t0 = time.time()
track_res = run_sync(get_cyclone_track_alt("2019116N02090"))
assert track_res["storm_name"] == "FANI"
print(f"  -> Track OK in {time.time()-t0:.2f}s: {track_res['storm_name']} with {len(track_res['track_points'])} fixes", flush=True)

t0 = time.time()
fc_res = run_sync(get_cyclone_forecast_endpoint("2019116N02090"))
assert len(fc_res["forecast_points"]) == 5
print(f"  -> Historical Auto-Forecast OK in {time.time()-t0:.2f}s: 5 horizons projected", flush=True)

# 9. Live Cyclone Situation Report
print("[9/11] Live Cyclone Situation Report Generation...", flush=True)
t0 = time.time()
sit_live = run_sync(get_cyclone_situation_report(storm_id=None, test_mode=False))
assert "structured_synoptic_summary" in sit_live
assert "official_bulletin" in sit_live
print(f"  -> Situation Report OK in {time.time()-t0:.2f}s: is_active={sit_live['is_active_cyclone']}, classification='{sit_live['classification']}'", flush=True)

# 10. Coastal Risk Monitoring Cards
print("[10/11] Coastal Risk Monitoring Cards (5 Coastal States)...", flush=True)
t0 = time.time()
coastal = run_sync(get_coastal_risk_monitoring_endpoint(storm_id=None, test_mode=False))
cards = coastal.get("coastal_cards", [])
assert len(cards) == 5, f"Expected 5 coastal state cards, got {len(cards)}"
states = [c["state_name"] for c in cards]
for expected_state in ["Andhra Pradesh", "Odisha", "West Bengal", "Tamil Nadu", "Gujarat"]:
    assert expected_state in states, f"Missing state {expected_state} in coastal cards"
print(f"  -> Coastal Risk Monitoring OK in {time.time()-t0:.2f}s: Verified all 5 states ({', '.join(states)})", flush=True)

# 11. Centralized Canonical Snapshot & Freshness Integrity (Priority 1 & 2)
print("[11/11] Centralized Status Snapshot & Freshness Integrity...", flush=True)
t0 = time.time()
from app.api.realtime import get_canonical_cyclone_snapshot_endpoint
snap_tranquil = run_sync(get_canonical_cyclone_snapshot_endpoint(test_mode=False, force_refresh=False))
assert snap_tranquil["status"] == "success"
assert snap_tranquil["basin_overview"]["is_official_active_cyclone_present"] is False
assert len(snap_tranquil["officially_active_cyclones"]) == 0
assert "freshness" in snap_tranquil
assert "data_age_human" in snap_tranquil["freshness"]
assert "actual_observation_timestamp_utc" in snap_tranquil["freshness"]

# Verify simulated mode returns simulated storm
snap_sim = run_sync(get_canonical_cyclone_snapshot_endpoint(test_mode=True, force_refresh=False))
assert snap_sim["basin_overview"]["is_official_active_cyclone_present"] is True
sim_storm = snap_sim["officially_active_cyclones"][0]
assert sim_storm.get("is_simulated") is True
print(f"  -> Centralized Status OK in {time.time()-t0:.2f}s: Data integrity verified, fresh/stale auditing nominal", flush=True)

print("\n=======================================================", flush=True)
print("  ALL 11 CYCLONE AI 2.0 VERIFICATIONS COMPLETED SUCCESSFULLY!", flush=True)
print("=======================================================", flush=True)
