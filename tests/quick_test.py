import sys, time
from pathlib import Path

root_dir = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(root_dir))
sys.path.insert(0, str(root_dir / "backend"))

print("Step 1: Importing app...", flush=True)
t0 = time.time()
from app.main import app
print(f"Step 1 done in {time.time()-t0:.2f}s", flush=True)

print("Step 2: Testing live-data directly...", flush=True)
t0 = time.time()
from app.services.live_weather_service import live_weather_service
snap = live_weather_service.get_synoptic_snapshot(force_refresh=False)
print(f"Step 2 done in {time.time()-t0:.2f}s, stations: {len(snap.get('stations', []))}", flush=True)

print("Step 3: Testing active cyclones...", flush=True)
t0 = time.time()
import asyncio
from app.api.realtime import get_active_cyclones
act = asyncio.run(get_active_cyclones())
print(f"Step 3 done in {time.time()-t0:.2f}s, state: {act.basin_state}", flush=True)

print("Step 4: Testing genesis detection...", flush=True)
t0 = time.time()
from app.api.realtime import detect_cyclone_genesis, GenesisDetectionRequest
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
det = asyncio.run(detect_cyclone_genesis(req))
print(f"Step 4 done in {time.time()-t0:.2f}s, prob: {det.genesis_probability_pct}%, risk: {det.risk_level}", flush=True)

print("Step 5: Testing multi-lead track forecast...", flush=True)
t0 = time.time()
from ml.track_forecast import forecast_cyclone_track
obs = [
    {"iso_time": "2024-05-25 00:00:00", "latitude": 15.0, "longitude": 88.0, "wind_speed_knots": 45.0, "central_pressure_hpa": 996.0},
    {"iso_time": "2024-05-25 06:00:00", "latitude": 15.8, "longitude": 87.5, "wind_speed_knots": 55.0, "central_pressure_hpa": 988.0}
]
fc = forecast_cyclone_track(obs, model_type="motion_vector")
print(f"Step 5 done in {time.time()-t0:.2f}s, points: {len(fc.forecast_points)}", flush=True)

print("ALL QUICK TESTS COMPLETED SUCCESSFULLY!", flush=True)
