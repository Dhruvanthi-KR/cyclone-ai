import time, sys
from pathlib import Path

root = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(root))
sys.path.insert(0, str(root / "backend"))

print("Importing realtime...", flush=True)
from app.api import realtime
print("Imported realtime.", flush=True)

print("Calling _get_genesis_model()...", flush=True)
t0 = time.time()
m = realtime._get_genesis_model()
print(f"_get_genesis_model() done in {time.time()-t0:.2f}s", flush=True)

print("Calling snapshot...", flush=True)
t0 = time.time()
snapshot = realtime.live_weather_service.get_synoptic_snapshot(force_refresh=False)
stations = snapshot.get("stations", [])
print(f"snapshot done in {time.time()-t0:.2f}s, len={len(stations)}", flush=True)

print("Looping stations...", flush=True)
t0 = time.time()
station_feats = []
station_clean_meta = []
for st in stations:
    vars_dict = st.get("variables", {})
    press = vars_dict.get("surface_pressure_hpa") or 1012.0
    w_kts = vars_dict.get("wind_speed_knots") or 10.0
    w_kmh = vars_dict.get("wind_speed_kmh") or 18.5
    dp = vars_dict.get("pressure_tendency_3h_hpa") or 0.0
    lat = st.get("latitude", 15.0)
    lon = st.get("longitude", 85.0)

    raw_data = {
        "latitude": lat,
        "longitude": lon,
        "surface_pressure_hpa": press,
        "pressure_tendency_3h_hpa": dp,
        "wind_speed_knots": w_kts,
        "wind_gusts_kmh": vars_dict.get("wind_gusts_kmh", w_kmh * 1.3),
        "relative_humidity_pct": vars_dict.get("relative_humidity_pct", 75.0),
        "temperature_c": vars_dict.get("temperature_c", 28.0),
        "dist2land_km": realtime.compute_distance_to_nearest_coast(lat, lon)
    }
    feat = realtime.extract_cyclone_genesis_features(raw_data)
    station_feats.append(feat)
    station_clean_meta.append({
        "st": st, "press": press, "w_kts": w_kts, "w_kmh": w_kmh, "dp": dp, "lat": lat, "lon": lon
    })
print(f"Looping stations done in {time.time()-t0:.2f}s", flush=True)

print("Predicting batch...", flush=True)
import pandas as pd
t0 = time.time()
clf = m["model"]
feat_df = pd.DataFrame(station_feats)
probs = clf.predict_proba(feat_df)[:, 1]
print(f"Predicting batch done in {time.time()-t0:.2f}s, probs={probs[:3]}", flush=True)
