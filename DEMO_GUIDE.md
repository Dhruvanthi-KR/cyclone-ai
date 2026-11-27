# Cyclone AI: SIH26070 Comprehensive Demonstration Guide

Welcome to the official demonstration guide for **Cyclone AI**, an AI-powered tropical cyclone detection, intensity estimation, and multi-horizon track forecasting system developed for **Smart India Hackathon Problem Statement SIH26070**.

---

## 1. Project Problem and Objectives

### The Operational Challenge
The North Indian Ocean (comprising the **Bay of Bengal** and the **Arabian Sea**) represents only ~7% of the world's tropical cyclones, but historically accounts for a disproportionate share of global cyclone casualties due to dense coastal populations, low-lying deltas (e.g., Sundarbans, Odisha, Andhra Pradesh), and shallow bathymetry prone to extreme storm surges.

### Core Objectives
1. **Accurate Intensity Estimation:** Predict Maximum Sustained Surface Wind (MSW in knots, km/h, m/s) and classify cyclones according to the official **India Meteorological Department (IMD)** category hierarchy (*D, DD, CS, SCS, VSCS, ESCS, SuCS*).
2. **Multi-Horizon Trajectory Forecasting:** Predict geographic coordinates at **+24 hours, +48 hours, and +72 hours** lead times to support early evacuation planning.
3. **Coastal Landfall Assessment:** Identify coastal arrival windows and intersection sectors using geometric 2D segment intersection against regional coastline polylines without fabricating district alerts.
4. **Interactive Meteorological Decision Support:** Provide an intuitive, dark-themed command center featuring real-time GIS mapping, dual-axis intensity evolution charts, and historical storm exploration.

---

## 2. System Architecture & Data Flow

```text
                               ┌────────────────────────────────────────────────────────┐
                               │            NOAA IBTrACS v04r01 Best Track              │
                               │        62,873 Records (1842-2026) / 14,433 Modern      │
                               └──────────────────────────┬─────────────────────────────┘
                                                          │
                                                          ▼
                               ┌────────────────────────────────────────────────────────┐
                               │           Reproducible Preprocessing Pipeline          │
                               │   Harmonize WMO/IMD Units • Clean Missing • Group Split│
                               └──────────────────────────┬─────────────────────────────┘
                                                          │
                    ┌─────────────────────────────────────┴─────────────────────────────────────┐
                    ▼                                                                           ▼
┌───────────────────────────────────────┐                                   ┌───────────────────────────────────────┐
│     Spatial-Synoptic Wind Baseline    │                                   │    Multi-Horizon Track Forecasting    │
│  Gradient Boosting Regressor (150 est)│                                   │   Motion Vector & 2-Layer GRU Models  │
│  Features: Lat, Lon, Press, Dist, Mon │                                   │   Sequence: 4 fixes -> +24h/+48h/+72h │
│  Test MAE: 4.01 kts (7.44 km/h)       │                                   │   24h Mean Position Error: 155.7 km   │
└───────────────────┬───────────────────┘                                   └───────────────────┬───────────────────┘
                    │                                                                           │
                    └─────────────────────────────────────┬─────────────────────────────────────┘
                                                          │
                                                          ▼
                               ┌────────────────────────────────────────────────────────┐
                               │               FastAPI High-Performance API             │
                               │   /api/health • /api/predict/* • /api/forecast/*       │
                               │   /api/cyclones/* • CORS • Pydantic v2 Schema Control  │
                               └──────────────────────────┬─────────────────────────────┘
                                                          │
                                                          ▼
                               ┌────────────────────────────────────────────────────────┐
                               │              React 18 + Vite Operational UI            │
                               │   Leaflet GIS OpenStreetMap • SVG Dual-Axis Chart      │
                               │   Historical Cyclone Explorer • Real-Time Telemetry    │
                               └────────────────────────────────────────────────────────┘
```

### Feature Implementation Status Matrix

| Component | Engineering Status | Implementation Details |
| :--- | :--- | :--- |
| **Historical Dataset Pipeline** | **Implemented & Verified** | Automated ingestion of NOAA IBTrACS v04r01 (14,433 modern records, 369 cyclones). |
| **Wind Intensity Model** | **Trained & Evaluated** | Gradient Boosting Regressor ($R^2 = 0.9340$, Test MAE: 4.01 kts / 7.44 km/h). |
| **Physics Motion Vector Model**| **Implemented & Evaluated**| Translation velocity vector + Coriolis recurvature acceleration ($0.008^\circ/\text{h}^2$). |
| **Neural Track Sequence Model**| **Trained & Evaluated** | 2-layer PyTorch GRU trained on 7,176 train samples; evaluated on 49 unseen test storms. |
| **Coastal Landfall Assessment**| **Implemented & Verified** | 2D vector segment intersection against East/West India, Bangladesh, Myanmar, and Oman coastlines. |
| **Interactive Dashboard & Map** | **Implemented & Verified** | Leaflet GIS map with public OpenStreetMap tiles, dual-axis SVG chart, and storm explorer. |
| **Satellite Vision Classifier**| **Pipeline Implemented** | Transfer learning architecture built; returns `model_unavailable` awaiting verified agency labels. |
| **Eye Localization Engine** | **Schema & Validator Built**| Bounding box validator & IoU computation ready; training deferred to prevent fake results. |

---

## 3. Dataset Sources and Preparation

### Authoritative Origin
- **Source:** NOAA National Centers for Environmental Information (NCEI) — *International Best Track Archive for Climate Stewardship (IBTrACS)* v04r01.
- **Regional Center:** RSMC New Delhi / India Meteorological Department (IMD).
- **Basin Covered:** North Indian Ocean (`NI`), subdivided into:
  - Bay of Bengal (`BB`): 42,436 historical fixes (historical majority of intense systems).
  - Arabian Sea (`AS`): 15,426 historical fixes (increased activity in recent decades).
- **Temporal Window:** 1842–2026 (Full archive: 62,873 fixes) and 1990–2026 (Modern satellite era: 14,433 fixes across 369 cyclones).

### Strict Data Cleaning & Leakage Prevention
1. **Unit Harmonization:** Standardized knot wind speeds into km/h ($1\text{ knot} = 1.852\text{ km/h}$) and central pressure in hectopascals (hPa).
2. **Category Harmonization:** Mapped 3-minute and 1-minute sustained winds to official IMD 7-tier categories.
3. **No Target Leakage:** Derived variables (`wind_speed_kmh`, `imd_category`, `saffir_simpson_category`) are strictly excluded from the training input matrices.
4. **Group-Based Partitioning:** Models are trained using `storm_id` group splits:
   - **Train Set:** 228 storms (7,176 sequence fixes)
   - **Validation Set:** 49 storms (1,676 sequence fixes)
   - **Test Set:** 49 storms (1,640 sequence fixes)
   - **Overlap:** **0%** storm overlap between train and test partitions.

---

## 4. Historical Wind-Intensity Model & Benchmarks

Trained on 11,384 cleaned observations from 1990–2026 across 350 cyclones:

| Model Architecture | Test MAE (knots) | Test MAE (km/h) | Test RMSE (knots) | Test $R^2$ | IMD Grade Accuracy |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Dummy (Mean Baseline)** | 14.30 kts | 26.48 km/h | 20.90 kts | -0.0113 | 17.2% |
| **Ridge Linear Regression** | 5.62 kts | 10.41 km/h | 7.34 kts | 0.8751 | 51.3% |
| **Gradient Boosting Regressor** | **4.01 kts** | **7.44 km/h** | **5.34 kts** | **0.9340** | **63.1%** |

*Key finding:* The Gradient Boosting Regressor captures non-linear pressure-wind relationships (similar to empirical Atkinson-Holliday models) and achieves a 4.01-knot mean error.

---

## 5. Track Forecasting & Benchmark Results

Evaluated on **49 unseen held-out test storms** in the North Indian Ocean using geodesic great-circle Haversine error ($R = 6,371.0\text{ km}$):

| Forecasting Model | 24h Mean Error | 24h Median Error | 48h Mean Error | 48h Median Error | 72h Mean Error | 72h Median Error |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Persistence (Baseline)** | 355.3 km | 325.0 km | 693.0 km | 642.6 km | 1,028.0 km | 948.3 km |
| **Motion Vector Extrapolator** | 172.0 km | 151.2 km | 374.0 km | 333.9 km | 611.7 km | 543.0 km |
| **Track GRU Sequence Model** | **155.7 km** | **136.1 km** | **328.3 km** | **288.3 km** | **519.0 km** | **468.8 km** |

*Key findings:*
- Both Motion Vector and GRU cut error by **over 50%** relative to persistence.
- The 2-layer GRU sequence model provides the highest precision across all lead times.
- Evaluated on $N=1,640$ (24h), $N=1,261$ (48h), and $N=937$ (72h) test samples.

---

## 6. Dashboard Walkthrough

### Tab 1: Operational Monitoring Dashboard
1. **Live Header & Telemetry:** Shows backend status (`:8000`), model status, and live dataset summary.
2. **Benchmark Storm Buttons:** One-click instant loaders for:
   - *Cyclone FANI (2019, BB)*: Category 5 equivalent, struck Odisha coast.
   - *Super Cyclone AMPHAN (2020, BB)*: Historic super cyclone in West Bengal/Bangladesh.
   - *Cyclone BIPARJOY (2023, AS)*: Recurving system in the Arabian Sea hitting Gujarat.
   - *Cyclone MOCHA (2023, BB)*: Extremely severe cyclone making landfall near Myanmar.
3. **Interactive Trajectory Map:** Leaflet map with dark tiles, cyan historical track, circle telemetry popups, dashed forecast cone, and red landfall marker.
4. **Intensity Evolution Chart:** SVG dual-axis graph displaying wind speed and central pressure curves over time.

### Tab 2: Cyclone Explorer
- Live text search across named cyclones.
- Dropdown filters for season (1990–2026) and subbasin (`BB` / `AS`).
- Detailed chronological telemetry table showing fixes, speeds, pressures, and IMD categories.
- "Plot on Map" action button to instantly visualize the selected storm.

### Tab 3: Multi-Horizon Track Forecasting
- Form to enter custom fixes or select verified historical sequences.
- Supports switching between **Motion Vector Extrapolator** and **Persistence Forecaster**.
- Computes translation speed (km/h & knots) and heading azimuth.
- Evaluates coastal landfall: sector, arrival window, coordinates, or open-water status.
- Displays held-out test evaluation benchmarks.

### Tab 4: AI Detection & Wind Estimation
- **Satellite Vision:** Image uploader connected to `POST /api/predict/image`. Returns `model_unavailable` with scientific explanation until verified labeled satellite imagery is provided.
- **Wind Estimation:** Spatial-synoptic inference form for `POST /api/predict/wind`. Estimates wind speed, units, and IMD category with test MAE (4.01 kts).

### Tab 5: About SIH26070
- Documentation of problem statement, architecture, verification matrix, and scientific disclaimers.

---

## 7. Exact Commands to Launch the System

Open **two separate Windows PowerShell terminals** in the project directory:

### Terminal 1: Launch the FastAPI Backend
```powershell
cd c:\Users\dhruv\OneDrive\Documents\cyclone-ai
.\backend\.venv\Scripts\Activate.ps1
cd backend
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```
- Health Check: [http://127.0.0.1:8000/api/health](http://127.0.0.1:8000/api/health)
- Interactive API Documentation: [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs)

### Terminal 2: Launch the React Frontend
```powershell
cd c:\Users\dhruv\OneDrive\Documents\cyclone-ai\frontend
npm run dev
```
- Open browser at: [http://127.0.0.1:5173](http://127.0.0.1:5173)

### Run the Full 53-Test Automated Suite
```powershell
cd c:\Users\dhruv\OneDrive\Documents\cyclone-ai
.\backend\.venv\Scripts\python.exe -m pytest tests/ -v
```

---

## 8. A 3-to-5 Minute Demonstration Script

### Step 1: Introduction (0:00 - 0:45)
> *"Respected evaluators, welcome to Cyclone AI, built for Smart India Hackathon problem statement SIH26070. Our mission is to provide an AI/ML decision-support system for tropical cyclone detection, wind intensity estimation, and multi-horizon trajectory forecasting across the Bay of Bengal and Arabian Sea. Notice on top that our FastAPI backend is live and healthy on port 8000, streaming telemetry from 14,433 historical observations across 369 cyclones from the modern satellite era."*

### Step 2: Main Dashboard & Map Walkthrough (0:45 - 1:45)
> *"On the main dashboard, we see our Leaflet GIS map. With one click, I can load **Cyclone Fani**, a category-5 equivalent storm that struck Odisha in 2019. Every point on this cyan track represents an authentic historical fix from NOAA IBTrACS. Clicking any point reveals its UTC timestamp, coordinates, wind speed in km/h and knots, and official IMD classification. On the right, our dual-axis intensity chart shows the inverse relationship between dropping central pressure (amber curve) and surging wind speeds (cyan curve)."*

### Step 3: Track Forecasting & Landfall Engine (1:45 - 2:45)
> *"Now let's switch to the **Track Forecast** module. Here, we can enter past track fixes or load an authentic preset such as Cyclone Fani's approach. When I click 'Generate Trajectory', our physics-informed Motion Vector Extrapolator calculates the translation speed (15.5 km/h) and heading (343° NNW). It projects 24-hour, 48-hour, and 72-hour coordinates, and our coastal polyline intersection engine identifies a projected landfall in the Odisha coastal sector within an estimated arrival window. Most importantly, as seen in our held-out test benchmarks across 49 unseen storms, our models achieve a 24-hour mean position error of 155.7 km for GRU and 172.0 km for Motion Vector—cutting error by over 50% compared to persistence."*

### Step 4: Cyclone Explorer & Wind Estimation (2:45 - 3:30)
> *"In the **Cyclone Explorer**, users can search any historical cyclone like 'Amphan' or 'Mocha' and filter by season or basin. Clicking 'Plot on Map' instantly routes that storm to the interactive GIS viewer. Under **AI Detection & Wind**, our spatial-synoptic model estimates maximum sustained wind speed and IMD categories from central pressure and coordinates with a verified test MAE of 4.01 knots. For satellite frame uploads, our system honestly reports that vision classifier weights are awaiting verified agency labels rather than presenting fake predictions."*

### Step 5: Conclusion & Scientific Integrity (3:30 - 4:00)
> *"Cyclone AI is backed by 53 passing automated unit and integration tests covering geodesics, wraparound mathematics, and API validation. We maintain strict scientific integrity: every forecast carries an explicit research disclaimer, and all metrics reflect genuine held-out evaluation. Thank you, and we welcome your questions!"*

---

## 9. Likely Judge Questions & Beginner-Friendly Answers

### Q1: What data sources did you use, and how did you verify them?
> **Answer:** We ingested the official NOAA NCEI IBTrACS v04r01 North Indian Ocean best-track archive. We harmonized agency measurements to IMD standards (3-minute sustained winds and 7-tier IMD categories) and focused our modeling on the modern satellite era (1990–2026), comprising 14,433 records and 369 distinct cyclones.

### Q2: How did you prevent data leakage during model training?
> **Answer:** Tropical cyclone observations have strong temporal autocorrelation—two observations 3 hours apart from the same cyclone are nearly identical. If you split randomly by row, the model memorizes the storm. To prevent this, we performed **Group-Based Partitioning by `storm_id`**. The 49 test storms were never seen during training or validation, ensuring true generalizability to unseen cyclones.

### Q3: Why is the satellite image classifier reporting "Model Unavailable"?
> **Answer:** That is an intentional demonstration of scientific integrity. While our PyTorch MobileNetV3 and ResNet18 training pipelines, image validators, and synthetic end-to-end tests are fully implemented, publicly available raw North Indian Ocean satellite frames lack verified ground-truth multi-class labels. Rather than training a model on synthetic pictures and claiming a scientific breakthrough, our system cleanly reports that weights are awaiting verified Doppler/INSAT agency labels.

### Q4: How does your landfall estimation work?
> **Answer:** We model regional coastlines using standardized geographical polyline segments for the India East Coast (Odisha, Andhra Pradesh, West Bengal, Tamil Nadu), India West Coast (Gujarat, Maharashtra), Bangladesh, Myanmar, and Oman. We perform 2D line segment intersection against the forecast trajectory vectors. If the trajectory stays over water, the system reports open water; if it crosses land, it calculates the crossing coordinate and arrival window. We do not invent district evacuation alerts.

### Q5: How does your Track GRU model compare to the Motion Vector model?
> **Answer:** The Motion Vector Extrapolator uses recent velocity vectors combined with a Northern Hemisphere Coriolis recurvature acceleration term ($0.008^\circ/\text{h}^2$). It achieves a 24h mean error of 172.0 km on 49 held-out storms. The 2-layer GRU sequence model achieves a 24h mean error of 155.7 km, capturing subtle non-linear trajectory deflections. Both models outperform the stationary persistence baseline (355.3 km) by over 50%.

---

## 10. Limitations and Future Improvements

1. **INSAT-3D/3DR Ingestion:** Direct API integration with MOSDAC / IMD NetCDF4 satellite channels (TIR-1, TIR-2, Water Vapor) once real-time academic credentials are provided.
2. **Atmospheric Steering Fields:** Incorporating 500 hPa and 200 hPa geopotential height fields and environmental vertical wind shear from ECMWF ERA5 reanalysis to enhance 48h and 72h forecast horizons.
3. **High-Resolution Coastal Bathymetry:** Coupling forecasted landfall intensity with coastal shallow-water wave models (e.g., SLOSH / SWAN) for storm surge height estimation.

