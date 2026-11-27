# Cyclone AI - Machine Learning Subsystem (SIH26070)

This directory contains the machine learning architectures, data pipelines, model artifacts, and evaluation reports developed for **Smart India Hackathon Problem Statement SIH26070: AI-Powered Cyclone Detection and Monitoring**.

---

## 1. Executive Summary & Honest Status

| Component | Status | Model Architecture | Training Data | Usable Samples | Verified Test Performance |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Historical Wind Intensity Estimation** | **Trained & Verified** | Gradient Boosting Regressor (150 trees, depth 5) + StandardScaler | NOAA IBTrACS North Indian Ocean (1990–2026) | **11,384 samples** across **350 unique cyclones** (Group-split) | **MAE: 4.01 kts (7.44 km/h)**<br>RMSE: 5.34 kts<br>$R^2$: 0.9340<br>IMD Category Acc: 63.1% |
| **Multi-Horizon Track Forecasting** | **Trained & Verified** | 2-Layer PyTorch GRU & Motion Vector Extrapolator | NOAA IBTrACS North Indian Ocean (1990–2026) | **10,492 samples** across **326 unique cyclones** (Group-split) | **24h Mean Error: 155.7 km** (GRU) / 172.0 km (Vector) vs 355.3 km (Persistence)<br>**48h Mean Error: 328.3 km** vs 693.0 km<br>**72h Mean Error: 519.0 km** vs 1,028.0 km |
| **Landfall Estimation Engine** | **Implemented & Verified** | 2D Coastal Polyline Intersection & Haversine Distance | North Indian Ocean basin coastal sectors (India, Bangladesh, Myanmar, Oman) | Verified across historical & synthetic approach vectors | Computes arrival window, coastal sector, coordinates, and distance-to-land. Zero district alert fabrication |
| **Satellite Vision Classifier** | **Pipeline Implemented & Tested** | MobileNetV3-Small / ResNet18 Transfer Learning | Awaiting verified labeled INSAT-3D / NOAA satellite frames | N/A (Tested on isolated synthetic software fixtures) | Software pipeline verified; inference endpoint returns `model_unavailable` until genuine labels are provided |
| **Cyclone Eye Localization** | **Interface & Schema Implemented** | Dual-Head CNN (Smooth L1 Bbox + BCE Presence) | Awaiting ground-truth Doppler radar / satellite eye coordinates | N/A (Schema validator and IoU metrics verified) | Training deferred per instructions to prevent fabricated predictions |

---

## 2. Directory Layout

```text
ml/
├── config.py                 # Hyperparameters, directory paths, and device setup (CPU/GPU)
├── preprocessing.py          # PyTorch transforms & tabular feature extraction (leakage prevention)
├── data_loader.py            # PyTorch Dataset, group-by-storm splitter, and DataLoader factory
├── models.py                 # CycloneClassifier (MobileNetV3/ResNet18) & CycloneEyeLocalizationModel
├── wind_baseline.py          # Historical track-based intensity estimation training & benchmarking
├── geo_utils.py              # Haversine distance, initial bearing, destination projection, wraparound
├── landfall.py               # Coastal polyline definitions, 2D segment intersection, arrival windows
├── track_forecast.py         # Multi-horizon sequence dataset, Persistence, Motion Vector, Track GRU
├── train.py                  # PyTorch image classifier training loop with early checkpointing
├── evaluate.py               # Classification metrics (Accuracy, Macro-F1, Confusion Matrix)
├── predict.py                # Standalone CLI and programmatic inference engine
├── eye_localization.py       # Eye annotation validation, IoU calculations, and formal requirements
├── schemas/
│   └── eye_annotation_schema.json  # Formal JSON Schema for ground-truth eye centers and bounding boxes
├── models/                   # Saved model artifacts (.pkl, .pth)
│   ├── wind_intensity_model.pkl    # Trained gradient boosting baseline pipeline
│   └── track_gru_model.pth         # Trained 2-layer PyTorch GRU sequence model
├── reports/                  # Generated performance audits and metrics
│   ├── wind_intensity_report.json  # Wind model benchmarking report
│   └── track_forecast_report.json  # Track forecast geodesic error evaluation report
└── README.md                 # This documentation
```

---

## 3. Historical Wind-Intensity Estimation Baseline

### Methodology & Leakage Prevention
The goal of this model is to predict tropical cyclone maximum sustained surface wind (`wind_speed_knots`) from observable synoptic and spatial parameters.

1. **Target:** `wind_speed_knots` (1 knot = 1.852 km/h).
2. **Features Used:** `latitude`, `longitude`, `central_pressure_hpa`, `dist2land_km`, `season`, `month`, `day_of_year`, `subbasin`.
3. **Strict Target Leakage Exclusion:** All agency-specific measurements (`imd_wind_knots`, `wmo_wind_knots`, `usa_wind_knots`), derived metric speeds (`wind_speed_kmh`, `wind_speed_ms`), and category labels (`imd_category`, `saffir_simpson_category`) are strictly excluded from the feature matrix.
4. **Group-Based Partitioning:** Splitting by `storm_id` ensures zero storm overlap:
   - **Train Set:** 7,958 observations across 244 distinct storms (70%)
   - **Validation Set:** 1,712 observations across 53 distinct storms (15%)
   - **Test Set:** 1,714 observations across 53 distinct storms (15%)

### Benchmark Comparison Results

| Model | Test MAE (knots) | Test MAE (km/h) | Test RMSE (knots) | Test $R^2$ | IMD Grade Accuracy |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Dummy (Mean Baseline)** | 14.30 kts | 26.48 km/h | 20.90 kts | -0.0113 | 17.2% |
| **Ridge Linear Regression** | 5.62 kts | 10.41 km/h | 7.34 kts | 0.8751 | 51.3% |
| **Gradient Boosting Regressor** | **4.01 kts** | **7.44 km/h** | **5.34 kts** | **0.9340** | **63.1%** |

---

## 4. Multi-Horizon Track Forecasting & Landfall Estimation (Task 4)

### Methodology & Sequence Formulation
Track forecasting predicts the future geographic position $(lat_{t+H}, lon_{t+H})$ of a tropical cyclone at lead times $H \in \{24\text{h}, 48\text{h}, 72\text{h}\}$.

1. **Input Representation:** A sequence of the 4 most recent chronological observations (spanning approximately 9–12 hours of fixes). Each fix includes:
   - Latitude and longitude (normalized)
   - Translation speed (knots) and heading (radians)
   - $\Delta lat$ and $\Delta lon$ step offsets
   - Minimum central pressure (hPa)
   - Distance to land (km)
2. **Target Offsets:** Model predicts coordinate offsets $(\Delta lat_{24}, \Delta lon_{24}, \Delta lat_{48}, \Delta lon_{48}, \Delta lat_{72}, \Delta lon_{72})$ relative to the most recent observed coordinate fix.
3. **Group Partitioning:** 326 eligible storms in the modern satellite era (1990–2026) partitioned strictly by `storm_id`:
   - **Train:** 228 storms (7,176 sequence samples)
   - **Validation:** 49 storms (1,676 sequence samples)
   - **Test:** 49 storms (1,640 sequence samples)
   - **Storm Overlap:** 0% (unseen held-out evaluation).

### Models Evaluated

1. **Persistence Forecaster (Zero-Order Baseline):** Projects that the cyclone remains stationary at $(lat_0, lon_0)$.
2. **Motion Vector Extrapolator (Physics-Informed Baseline):** Calculates recent translation velocity vector $(\bar{v}_x, \bar{v}_y)$ with a northward Coriolis recurvature acceleration term ($0.008^\circ/\text{h}^2$) characteristic of the Northern Hemisphere subtropical ridge interaction.
3. **Track GRU Sequence Model:** A 2-layer Recurrent Neural Network (GRU, 64 hidden units, dropout 0.1) trained with Adam optimizer and Smooth L1 Loss to predict non-linear trajectory deflections.

### Geodesic Position Error Benchmark (Evaluated on 49 Held-Out Test Storms)

| Model Architecture | 24h Mean (km) | 24h Median (km) | 48h Mean (km) | 48h Median (km) | 72h Mean (km) | 72h Median (km) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Persistence Baseline** | 355.3 km | 325.0 km | 693.0 km | 642.6 km | 1,028.0 km | 948.3 km |
| **Motion Vector Extrapolator** | 172.0 km | 151.2 km | 374.0 km | 333.9 km | 611.7 km | 543.0 km |
| **Track GRU Sequence Model** | **155.7 km** | **136.1 km** | **328.3 km** | **288.3 km** | **519.0 km** | **468.8 km** |

### Landfall Estimation Engine (`ml/landfall.py`)
- **Geographic Coverage:** Segmented coastal polylines representing:
  - India East Coast (Tamil Nadu, Andhra Pradesh, Odisha, West Bengal)
  - India West Coast (Kerala, Karnataka, Goa, Maharashtra, Gujarat)
  - Bangladesh Coast (Sundarbans, Chittagong, Cox's Bazar)
  - Myanmar Rakhine & Ayeyarwady Coasts
  - Pakistan & Oman Arabian Sea Coasts
- **Intersection Algorithm:** Evaluates 2D vector segment intersection between predicted trajectory legs $(P_t \to P_{t+24} \to P_{t+48} \to P_{t+72})$ and coastal boundary segments.
- **Outputs:** Estimated landfall coordinate $(lat, lon)$, estimated arrival time window (earliest to latest UTC), nearest coastal sector, and confidence assessment.
- **Scientific Honesty:** When a trajectory stays over open water or recurves away from shore, the engine explicitly reports `landfall_expected: false` with open-water status. District-level civil alerts are not fabricated.

---

## 5. Execution Commands

### 1. Train and Benchmark Track Forecasting Models
```powershell
.\backend\.venv\Scripts\python.exe ml\track_forecast.py
```
*(Runs sequence generation, trains PyTorch GRU, benchmarks against Persistence & Motion Vector, and updates `ml/reports/track_forecast_report.json`).*

### 2. Train and Benchmark the Wind Intensity Model
```powershell
.\backend\.venv\Scripts\python.exe ml\wind_baseline.py
```

### 3. Predict Wind Intensity via CLI
```powershell
.\backend\.venv\Scripts\python.exe ml\predict.py wind --lat 16.5 --lon 89.2 --pressure 945.0 --dist2land 110.0 --season 2024 --month 5 --subbasin BB
```

### 4. Run Automated ML & Track Forecasting Tests
```powershell
.\backend\.venv\Scripts\python.exe -m pytest tests/test_ml_pipeline.py tests/test_track_forecast.py -v
```

---

## 6. Backend API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/api/forecast/track` | Predicts 24h, 48h, and 72h future coordinates and evaluates coastal landfall from $\ge 2$ historical track fixes |
| `GET` | `/api/forecast/evaluation` | Returns the held-out geodesic error benchmark report (Persistence vs Motion Vector vs GRU) |
| `POST` | `/api/predict/wind` | Estimates wind speed (knots, km/h, m/s) and IMD grade from coordinates and pressure |
| `POST` | `/api/predict/image` | Accepts image upload; validates MIME type and size (< 10 MB); returns prediction or `model_unavailable` notice |
| `GET` | `/api/health` | Service health status & model readiness |

---

## 7. Next Integration Task

**Task 5: Interactive Dashboard & UI Integration**
- Integrate historical storm track explorer, wind prediction form, and forecast visualization onto the React frontend dashboard.
- Display interactive Leaflet / MapLibre track maps with observed points and 24h / 48h / 72h forecast cones.
- Connect frontend directly to `POST /api/forecast/track` and `GET /api/forecast/evaluation`.
