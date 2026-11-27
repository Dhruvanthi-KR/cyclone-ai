import time, sys
from pathlib import Path
import joblib

root = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(root))
sys.path.insert(0, str(root / "backend"))

t0 = time.time()
p = root / "ml" / "models" / "cyclone_genesis_model.pkl"
print("Loading model...", flush=True)
obj = joblib.load(p)
print(f"Loaded in {time.time()-t0:.2f}s, type: {type(obj['model'])}", flush=True)

import pandas as pd
from ml.realtime_features import extract_cyclone_genesis_features

t0 = time.time()
feat = extract_cyclone_genesis_features({
    "latitude": 17.68, "longitude": 83.21, "surface_pressure_hpa": 1012.0, "wind_speed_knots": 10.0
})
df = pd.DataFrame([feat])
print(f"Features extracted in {time.time()-t0:.2f}s", flush=True)

t0 = time.time()
print("Predicting...", flush=True)
prob = obj["model"].predict_proba(df)
print(f"Predicted in {time.time()-t0:.2f}s: {prob}", flush=True)
