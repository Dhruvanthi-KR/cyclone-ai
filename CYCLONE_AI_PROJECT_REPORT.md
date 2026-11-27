# Cyclone AI: Technical Project Progress & Audit Report
**Problem Statement:** Smart India Hackathon (SIH) — SIH26070  
**Project Title:** Cyclone AI: AI-Powered Tropical Cyclone Detection, Intensity Estimation, and Multi-Horizon Landfall Forecasting  
**Target Basin:** North Indian Ocean (Bay of Bengal & Arabian Sea)  
**System Version:** 1.0.0  
**Audit Date:** October 2026  

---

## Executive Summary

**Cyclone AI** is a full-stack meteorological decision-support system designed to assist disaster response agencies, meteorologists, and coastal authorities across the North Indian Ocean basin. Built for **Smart India Hackathon Problem Statement SIH26070**, the system provides:
1. **Historical Cyclone Exploration:** Fast in-memory querying of 62,873 best-track records (1842–2026) and 14,433 modern satellite-era fixes (1990–2026) sourced from NOAA IBTrACS and harmonized to India Meteorological Department (IMD) standards.
2. **Spatial-Synoptic Wind & Pressure Estimation:** A trained and verified **Gradient Boosting Regressor** achieving a Test Mean Absolute Error (MAE) of **4.01 knots (7.44 km/h)**, $R^2 = 0.934$, and 63.07% exact IMD categorical classification accuracy.
3. **Multi-Horizon Trajectory Forecasting:** Physics-informed **Motion Vector Extrapolation** and deep **PyTorch Track GRU** sequence models predicting cyclone coordinates for **+24h, +48h, and +72h** lead times, benchmarked on 49 unseen held-out test storms.
4. **Automated Coastal Landfall Assessment:** A geometric polyline intersection engine covering 8 distinct North Indian Ocean coastal sectors (Tamil Nadu, Andhra Pradesh, Odisha, West Bengal, Bangladesh, Myanmar, Gujarat, Kerala/Maharashtra, Pakistan, and Oman) that calculates coastal arrival windows and intersection coordinates.
5. **Interactive GIS Command Center:** A responsive React 18 single-page application integrating Leaflet GIS mapping with OpenStreetMap tiles, custom SVG dual-axis intensity time-series charts, and live communication with a FastAPI backend.
6. **Testing & Quality Assurance:** A comprehensive automated test suite consisting of **53 tests (53/53 passed, 100% pass rate)** executed in 8.35 seconds.

---

## 1. Project Overview and Objectives

### 1.1 Problem Statement
Tropical cyclones in the North Indian Ocean (Bay of Bengal and Arabian Sea) represent catastrophic threats to coastal populations in India, Bangladesh, and Myanmar. Rapid intensification, erratic recurvature, and late coastal warnings complicate evacuation logistics and disaster mitigation. Existing institutional numerical weather prediction (NWP) models (e.g., IMD GFS, NCMRWF) are computationally intensive, typically updating on 6-to-12 hour cycles with substantial latency.

### 1.2 Core Objectives
- **Sub-Second Decision Support:** Provide immediate (<50 ms) track extrapolation, wind estimation, and landfall risk assessment from current and recent storm observations.
- **Data Harmonization:** Ingest, parse, and clean official NOAA IBTrACS archives, mapping WMO/JTWC 1-minute sustained winds to official IMD 3-minute sustained wind scales (Depression through Super Cyclonic Storm).
- **Physics-Informed Trajectory Modeling:** Combine spherical trigonometry (Haversine distances, initial bearings, great-circle destination points) with empirical Coriolis recurvature dynamics to forecast cyclone movement over 24h, 48h, and 72h horizons.
- **Coastal Hazard Warning:** Calculate geometric intersections between predicted storm vectors and standardized coastal polylines, reporting arrival hours, landfall coordinates, and affected coastal sectors without fabricating false alarms on open-water tracks.
- **Transparent AI:** Maintain clear distinctions between verified operational machine learning models, research baselines, and data constraints.

---

## 2. Technologies and Frameworks Used

Every technology listed below is verified to exist and function within the codebase:

| Subsystem | Technology / Library | Version | File Location | Purpose & Implementation |
| :--- | :--- | :--- | :--- | :--- |
| **Frontend Framework** | React | 18.3.1 | `frontend/package.json` | Component-based interactive user interface and telemetry dashboard. |
| **Frontend Bundler** | Vite | 6.0.3 | `frontend/vite.config.js` | Fast ESM build tool and local development server (Port 5173). |
| **GIS Mapping** | Leaflet | 1.9.4 | `frontend/src/components/MapViewer.jsx` | Renders North Indian Ocean maps, historical track polylines, fix markers, and landfall cones. |
| **Icons** | Lucide React | 0.468.0 | `frontend/src/App.jsx` | Meteorological and telemetry vector icons (Wind, Compass, Radar, Activity). |
| **Data Visualization** | Native SVG | — | `frontend/src/components/IntensityChart.jsx` | Custom dual-axis time-series visualization for wind speed (km/h) and central pressure (hPa). |
| **Backend Framework** | FastAPI | 0.162.0 | `backend/app/main.py` | Asynchronous REST API service with OpenAPI/Swagger docs (`/docs`). |
| **ASGI Server** | Uvicorn | 0.54.0 | `backend/run.py` | High-performance ASGI web server hosting the FastAPI application (Port 8000). |
| **Data Validation** | Pydantic | 2.14.1 | `backend/app/schemas/` | Strict schema validation, request/response models, coordinate bounds checks. |
| **Deep Learning** | PyTorch | 2.15.0+cpu | `ml/models.py`, `ml/track_forecast.py` | Sequence modeling (`TrackGRUNet`) and computer vision transfer-learning pipelines. |
| **Vision Models** | Torchvision | 0.29.2+cpu | `ml/models.py` | Pretrained neural backbones (`MobileNet_V3_Small`, `ResNet18`). |
| **Machine Learning** | Scikit-Learn | 1.9.1 | `ml/wind_baseline.py` | Gradient Boosting Regressor, Ridge regression, and GroupShuffleSplit cross-validation. |
| **Data Analysis** | Pandas | 3.1.0 | `backend/app/services/cyclone_service.py` | In-memory best-track dataset manipulation, grouping, and filtering. |
| **Numerical Computing** | NumPy | 2.5.4 | `ml/geo_utils.py`, `ml/track_forecast.py` | Great-circle trigonometry, vector calculations, matrix operations. |
| **Image Processing** | Pillow (PIL) | 13.0.0 | `datasets/scripts/prepare_satellite.py` | Satellite image validation, 256x256 standardization, and grayscale normalization. |
| **Model Persistence** | Joblib | 1.6.0 | `ml/predict.py` | Serialization and deserialization of the trained wind intensity gradient boosting model. |
| **HTTP Clients** | HTTPX & Requests | 0.28.1 / 2.34.2 | `tests/`, `datasets/scripts/download_ibtracs.py` | TestClient backend testing and automated dataset downloads. |
| **Test Suite** | Pytest | 8.4.2 | `pytest.ini`, `tests/` | Automated unit, regression, and end-to-end integration tests. |

---

## 3. Frontend and Backend Implementation

### 3.1 Frontend Architecture (`frontend/src/`)

The frontend is an operational meteorological command center built with React 18 and styled with a custom dark-mode theme (`App.css`).

```
frontend/src/
├── components/
│   ├── MapViewer.jsx        # Leaflet GIS map with OpenStreetMap tiles & dynamic layers
│   ├── IntensityChart.jsx   # Interactive SVG dual-axis wind & pressure chart
│   ├── CycloneExplorer.jsx  # Multi-filter search (Name, Season 1990-2026, Basin BB/AS)
│   ├── ForecastPanel.jsx    # Interactive track editor, preset storms & landfall assessment
│   └── AiDetectionPanel.jsx # Satellite image upload & spatial wind estimator form
├── services/
│   └── api.js              # Programmatic API client with abort controllers & timeout safety
├── App.jsx                  # Master command center layout, health telemetry & tab routing
├── App.css                  # Dark meteorological theme & responsive layout rules
└── main.jsx                 # Application entry point & Leaflet CSS styles
```

#### Key UI Modules:
- **`MapViewer.jsx`:** Initializes an interactive map centered on `15.0°N, 84.0°E` (zoom level 5). Renders cyan solid polylines for observed fixes, amber dashed polylines for +24h/+48h/+72h forecast horizons, and red highlight markers with popup advisories at estimated coastal landfall points.
- **`IntensityChart.jsx`:** Custom responsive SVG visualization plotting wind speed (cyan curve, left axis) against central atmospheric pressure (purple dashed curve, right axis) with hover crosshairs and tooltips.
- **`CycloneExplorer.jsx`:** Queries `/api/cyclones/list` with real-time debounce (250 ms), season dropdowns (1990–2026), and basin filters (Bay of Bengal vs. Arabian Sea). Clicking any storm dynamically updates the global state, GIS map, and intensity chart.
- **`ForecastPanel.jsx`:** Allows users to edit past track observations or load curated historical test sequences (**Cyclone FANI 2019**, **Cyclone BIPARJOY 2023**, **Cyclone MOCHA 2023**). Triggers `/api/forecast/track` to compute translation speeds, compass headings, future coordinates, and coastal arrival windows.
- **`AiDetectionPanel.jsx`:** Provides drag-and-drop satellite image upload with client-side preview and a spatial-synoptic parameter form (latitude, longitude, central pressure, distance to coast, month, subbasin) connecting to `/api/predict/wind`.
- **`api.js`:** Standardized REST client wrapping `fetch` with 12-second abort timeouts, structured error parsing, and graceful offline fallback messaging.

### 3.2 Backend Architecture (`backend/app/`)

The backend follows clean layered architecture principles using FastAPI:

```
backend/
├── app/
│   ├── api/
│   │   ├── health.py       # GET /api/health - Telemetry & status
│   │   ├── cyclones.py     # GET /api/cyclones/summary, /list, /{id}/track
│   │   ├── predict.py      # POST /api/predict/wind, /api/predict/image
│   │   ├── forecast.py     # POST /api/forecast/track, GET /api/forecast/evaluation
│   │   └── routes.py       # Master router aggregating sub-routers
│   ├── core/
│   │   └── config.py       # CORS origins, API prefix, project metadata
│   ├── schemas/
│   │   ├── health.py       # HealthResponse Pydantic schema
│   │   ├── cyclone.py      # CycloneSummary, CycloneList, TrackPoint schemas
│   │   ├── predict.py      # WindPredictionRequest & Response schemas
│   │   └── forecast.py     # TrackForecastRequest & LandfallAssessment schemas
│   ├── services/
│   │   ├── health_service.py   # System uptime and ML model configuration checks
│   │   └── cyclone_service.py  # In-memory cached dataset querying and aggregation
│   └── main.py             # FastAPI entry point, exception handlers, CORS middleware
└── run.py                  # CLI startup entry point for Uvicorn
```

### 3.3 Complete Backend API Endpoint Table

| Endpoint | Method | Request Parameters / Body | Response Model | Description |
| :--- | :---: | :--- | :--- | :--- |
| `/` | `GET` | None | JSON object | Welcome metadata, service version, documentation pointers. |
| `/api/health` | `GET` | None | `HealthResponse` | System health, service status, and AI model readiness flag. |
| `/api/cyclones/summary` | `GET` | None | `CycloneDatasetSummaryResponse` | Total records, unique storm counts, season coverage (1842–2026). |
| `/api/cyclones/list` | `GET` | Query params: `q` (string), `year` (int), `basin` (`BB`/`AS`), `limit` (int) | `CycloneListResponse` | Filtered list of historical storms with peak wind, pressure, and dates. |
| `/api/cyclones/{storm_id}/track` | `GET` | Path param: `storm_id` (string) | `CycloneDetailResponse` | Chronological track fixes (lat, lon, wind, pressure, IMD category). |
| `/api/predict/wind` | `POST` | JSON: `latitude`, `longitude`, `central_pressure_hpa`, `dist2land_km`, `season`, `month`, `subbasin` | `WindPredictionResponse` | Estimates wind speed (knots & km/h) and official IMD classification. |
| `/api/predict/image` | `POST` | Multipart/form-data: `file` (PNG/JPEG/TIFF, max 10MB) | `ImagePredictionResponse` | Validates satellite frame; reports model status and classification. |
| `/api/forecast/track` | `POST` | JSON: `observations` (list of fixes $\ge 2$), `model_type` (`motion_vector`/`persistence`) | `TrackForecastResponse` | Generates +24h, +48h, +72h positions and coastal landfall assessment. |
| `/api/forecast/evaluation` | `GET` | None | JSON benchmark report | Held-out geodesic benchmark metrics (MAE, median error) on 49 test storms. |

---

## 4. AI/ML Models and Algorithms Implemented

To maintain complete scientific and engineering integrity, the table below clearly distinguishes between **trained operational models**, **physics-based algorithms**, and **unconfigured research pipelines**:

| Component | Status | Algorithm / Architecture | Input Features | Target Output | Benchmark Performance |
| :--- | :---: | :--- | :--- | :--- | :--- |
| **Wind Intensity Model** | **Trained & Active** | Gradient Boosting Regressor (`ml/models/wind_intensity_model.pkl`) | Latitude, Longitude, Central Pressure, Distance to Land, Season, Month, Day of Year, Subbasin | Maximum Sustained Wind Speed (knots & km/h), IMD Grade | **Test MAE: 4.01 kts (7.44 km/h)**, RMSE: 5.34 kts, $R^2: 0.934$, IMD Accuracy: **63.07%** |
| **Linear Regression Baseline** | Benchmark | Ridge Regression (`scikit-learn`) | Same as Gradient Boosting | Wind Speed (knots) | Test MAE: 5.62 kts, RMSE: 7.34 kts, $R^2: 0.875$ |
| **Motion Vector Extrapolator** | **Active Algorithmic** | Physics-Informed Kinematic Extrapolation (`ml/track_forecast.py`) | Past $\ge 2$ chronological track fixes (lat, lon, timestamp) | +24h, +48h, +72h coordinates | **24h Mean Error: 172.0 km** (Median: 151.2 km); **48h Mean Error: 374.0 km**; 72h Mean Error: 611.7 km |
| **Track GRU Sequence Model** | **Trained & Saved** | 2-Layer PyTorch GRU (`ml/models/track_gru_model.pth`) | 4 historical time steps $\times$ 6 features ($\Delta t$, lat, lon, wind, pressure, dist2land) | $\Delta \text{lat}, \Delta \text{lon}$ offsets for +24h, +48h, +72h | **24h Mean Error: 155.7 km** (Median: 136.1 km); **48h Mean Error: 328.3 km**; 72h Mean Error: 519.0 km |
| **Persistence Baseline** | Benchmark | Zero-Order Kinematic Hold ($v=0$) | Latest observed coordinate | +24h, +48h, +72h coordinates | 24h Mean Error: 355.3 km; 48h Mean Error: 693.0 km; 72h Mean Error: 1028.0 km |
| **Coastal Landfall Engine** | **Active Algorithmic** | 2D Line-Segment Intersection on Spherical Polylines (`ml/landfall.py`) | Trajectory segments (0h $\to$ 24h $\to$ 48h $\to$ 72h) | Coastal intersection point, sector name, arrival hours window | Verified on known historic landfall paths (Odisha, Gujarat, Bangladesh) |
| **Satellite Classifier** | Architecture Implemented | MobileNetV3-Small / ResNet18 (`ml/models.py`) | $256 \times 256$ satellite image frames | 3 classes (Pre-cyclonic disturbance, Cyclonic storm, Severe storm) | Architecture & synthetic training pipelines verified; production weights unconfigured |
| **Eye Localization** | Schema & Validator | Bounding box schema & IoU validator (`ml/eye_localization.py`) | Normalized bbox $[x_{min}, y_{min}, x_{max}, y_{max}]$ | Validated eye geometry & IoU metrics | Mathematical validation & JSON schema complete; neural weights pending |

### 4.1 Wind Intensity Evaluation Breakdown (`ml/reports/wind_intensity_report.json`)
Evaluated across **11,384 usable records** and **350 unique historical cyclones** using `GroupShuffleSplit` (70% train, 15% validation, 15% held-out test grouped by `storm_id` to prevent data leakage):
- **Dummy (Mean Baseline):** Test MAE = 14.30 knots, $R^2 = -0.011$, IMD Accuracy = 17.21%
- **Ridge Regression:** Test MAE = 5.62 knots, $R^2 = 0.875$, IMD Accuracy = 51.28%
- **Gradient Boosting Regressor (Deployed):** Test MAE = **4.01 knots**, $R^2 = \mathbf{0.934}$, IMD Accuracy = **63.07%**

### 4.2 Track Forecast Geodesic Benchmark (`ml/reports/track_forecast_report.json`)
Evaluated on **49 held-out test storms** across **10,492 forecasting samples**:

| Forecast Horizon | Persistence Mean Error | Motion Vector Mean Error | Track GRU Mean Error | Motion Vector Improvement |
| :---: | :---: | :---: | :---: | :---: |
| **+24 Hours** | 355.3 km | **172.0 km** | **155.7 km** | **51.6% reduction in error** |
| **+48 Hours** | 693.0 km | **374.0 km** | **328.3 km** | **46.0% reduction in error** |
| **+72 Hours** | 1028.0 km | **611.7 km** | **519.0 km** | **40.5% reduction in error** |

---

## 5. Satellite Imagery and Weather Data Sources

### 5.1 Historical Best-Track Archive (`datasets/`)
- **Authority:** NOAA National Centers for Environmental Information (NCEI) — International Best Track Archive for Climate Stewardship (**IBTrACS v04r01**).
- **Regional Specialized Meteorological Centre:** RSMC New Delhi / India Meteorological Department (IMD).
- **Raw File:** `datasets/raw/ibtracs.NI.list.v04r01.csv` (North Indian Ocean basin).
- **Processed Datasets:**
  - `datasets/processed/cyclones_north_indian_ocean.csv`: **62,873 track records** spanning 1842 to 2026 across 1,860 tropical systems.
  - `datasets/processed/cyclones_modern_satellite_era.csv`: **14,433 high-quality records** spanning 1990 to 2026 across 369 cyclones, with **96.23% wind speed coverage** and **79.31% pressure coverage**.

### 5.2 Satellite Imagery Pipeline (`datasets/satellite/`)
- **Calibration Frame:** `datasets/satellite/raw/calibration_test_frame.png` $\to$ standardized to `datasets/satellite/processed/calibration_test_frame_standardized.png` ($256 \times 256$, single-channel grayscale `L` mode).
- **Provenance Manifest:** `datasets/satellite/manifests/satellite_manifest.json` cataloging SHA-256 cryptographic hashes (`20ce69a7...`) and preprocessing parameters.
- **Real-Time Satellite Feed Status:** **Not Connected**. Automated live satellite streaming requires institutional credentials for ISRO MOSDAC (INSAT-3D/3DR) or IMD data portals. The image processing and CNN inference pipelines are architecturally verified to accept standard PNG/JPEG/TIFF files.

---

## 6. Real-Time vs. Historical vs. Hardcoded vs. Simulated Data

To eliminate ambiguity regarding data sources, each subsystem is classified as follows:

| Subsystem / Feature | Classification | Explanation |
| :--- | :--- | :--- |
| **Historical Cyclones Archive** | **100% Real Historical** | Authenticated NOAA IBTrACS best-track records from 1842 to 2026, cleaned and harmonized to IMD scale. |
| **Track Forecasting Engine** | **100% Real Algorithmic** | Calculations are performed on the fly using spherical trigonometry, velocity vectors, and Coriolis drift. Output is computed dynamically from whatever coordinates the user submits. |
| **Landfall Hazard Detection** | **100% Real Algorithmic** | Evaluates real-time 2D geometric intersections against standardized North Indian Ocean coastline polylines. |
| **Wind Intensity Estimation** | **100% Real ML Inference** | Executed live by the scikit-learn Gradient Boosting Regressor (`wind_intensity_model.pkl`). |
| **Dashboard Quick-Load Presets** | **Curated Real Historical** | Authentic track segments from historical cyclones (**Fani 2019**, **Biparjoy 2023**, **Mocha 2023**) provided for instant test evaluation. |
| **Vision Model Output** | **Honest Placeholder** | Because production CNN weights are unconfigured, `/api/predict/image` safely returns `status: "model_unavailable"` with a clear explanatory message rather than generating simulated numbers. |
| **External Live Weather Stream** | **Not Implemented** | There is no live polling of OpenWeatherMap, AccuWeather, or MOSDAC servers. All inference operates on user input or historical database records. |

---

## 7. Cyclone Detection, Tracking, and Forecasting Methodology

```mermaid
flowchart TD
    subgraph Inputs["1. Observation Input Layer"]
        A1["User Manual Input<br/>(Lat, Lon, Time, Wind, Press)"]
        A2["Curated Presets<br/>(Fani, Biparjoy, Mocha)"]
        A3["Historical Archive Fixes<br/>(NOAA IBTrACS)"]
    end

    subgraph GeoEngine["2. Geodesic & Kinematics Engine (ml/geo_utils.py)"]
        B1["Haversine Distance Formula<br/>R = 6371.0 km"]
        B2["Initial Compass Bearing<br/>atan2(y, x)"]
        B3["Translation Velocity<br/>v = dist / dt (km/h)"]
        B4["Longitude Normalization<br/>[-180, +180) Wraparound Safe"]
    end

    subgraph Predictors["3. Trajectory Sequence Models (ml/track_forecast.py)"]
        C1["Motion Vector Extrapolator<br/>(Velocity + Coriolis Recurvature)"]
        C2["PyTorch Track GRU<br/>(2-Layer Hidden State Sequence Model)"]
        C3["Persistence Model<br/>(Zero-Order Benchmark)"]
    end

    subgraph LandfallEngine["4. Landfall Intersection Engine (ml/landfall.py)"]
        D1["North Indian Ocean Coastal Polylines<br/>(8 Regional Sectors)"]
        D2["2D Segment-Segment Intersection<br/>(p1->p2 with q1->q2)"]
        D3["Arrival Window Interpolation<br/>(Estimated Hours & Coordinates)"]
    end

    subgraph Outputs["5. Operational Response Layer"]
        E1["+24h, +48h, +72h Coordinates"]
        E2["Landfall Expected (True/False)"]
        E3["Sector & Warning Advisory"]
        E4["Leaflet GIS Render & Telemetry"]
    end

    A1 --> B1 & B2 & B4
    A2 --> B1 & B2 & B4
    A3 --> B1 & B2 & B4
    B1 & B2 & B3 --> C1 & C2 & C3
    C1 --> D2
    C2 --> D2
    D1 --> D2
    D2 --> D3
    C1 --> E1
    C2 --> E1
    D3 --> E2 & E3
    E1 & E2 & E3 --> E4
```

### 7.1 Geodesic Trigonometry (`ml/geo_utils.py`)
- **Haversine Distance:** Computes exact great-circle spherical distance across the globe using Earth radius $R = 6371.0\text{ km}$:
  $$\Delta\sigma = 2 \arcsin\left(\sqrt{\sin^2\left(\frac{\Delta\phi}{2}\right) + \cos(\phi_1)\cos(\phi_2)\sin^2\left(\frac{\Delta\lambda}{2}\right)}\right)$$
  $$d = R \cdot \Delta\sigma$$
- **Spherical Bearing:** Calculates initial forward azimuth from $(\phi_1, \lambda_1)$ to $(\phi_2, \lambda_2)$:
  $$\theta = \text{atan2}\left(\sin(\Delta\lambda)\cos(\phi_2),\; \cos(\phi_1)\sin(\phi_2) - \sin(\phi_1)\cos(\phi_2)\cos(\Delta\lambda)\right)$$
- **Great-Circle Destination Point:** Accurately projects future coordinates along great-circle arcs given distance and heading.
- **Antimeridian Wraparound Handling:** Safely normalizes longitudes across the $\pm 180^\circ$ meridian via `((lon + 180.0) % 360.0) - 180.0`.

### 7.2 Trajectory Extrapolation & Physics (`ml/track_forecast.py`)
- **Kinematic Vectors:** Computes translation speed and forward heading from the most recent chronological fixes.
- **Coriolis Recurvature:** Applies an empirical beta-drift adjustment for Northern Hemisphere tropical cyclones, modeling typical northward and eastward recurvature as storms migrate past $15^\circ\text{N}$–$20^\circ\text{N}$.
- **PyTorch TrackGRU:** A recurrent sequence model taking historical fix tuples $(\Delta t, \text{lat}, \text{lon}, \text{wind}, \text{press}, \text{dist2land})$ and predicting future coordinate offsets $(\Delta \phi, \Delta \lambda)$.

### 7.3 Landfall Assessment (`ml/landfall.py`)
- Standardized coastal polylines define boundaries for:
  1. Tamil Nadu & Puducherry Coast
  2. Andhra Pradesh Coast
  3. Odisha Coast
  4. West Bengal & Sundarbans Coast
  5. Bangladesh Coast
  6. Myanmar (Rakhine/Ayeyarwady) Coast
  7. India West Coast (Kerala, Karnataka, Maharashtra, Gujarat)
  8. Pakistan & Oman Coasts
- Evaluates intersections between forecast trajectory segments ($0\text{h}\to 24\text{h}\to 48\text{h}\to 72\text{h}$) and coastal segments.
- If no intersections are found, it outputs an explicit `"open_water_trajectory"` status, avoiding false alarms.

---

## 8. API Integrations and Database Details

### 8.1 API Communication
- **Architecture:** Client-Server model over HTTP REST.
- **Localhost Endpoint:** Backend runs on `http://127.0.0.1:8000`, frontend on `http://127.0.0.1:5173`.
- **CORS Configuration:** Configured in `backend/app/main.py` allowing origins `http://localhost:5173` and `http://127.0.0.1:5173` with full support for `GET`, `POST`, and `OPTIONS`.
- **External Third-Party APIs:** **None**. The system does not depend on external paid APIs, rate limits, or internet connectivity during local evaluation.

### 8.2 Database Architecture
- **Storage Strategy:** Flat-file structured storage (`.csv` and `.json`) with an **in-memory caching service** (`backend/app/services/cyclone_service.py`).
- **Rationale:** The modern satellite-era best-track dataset comprises 14,433 rows (~2.5 MB). Loading this dataset into an in-memory Pandas DataFrame during backend initialization enables sub-millisecond query responses ($<5\text{ ms}$) without requiring external database engines (PostgreSQL, MongoDB) or administrative overhead.
- **Caching Mechanism:** Precomputes grouped cyclone summaries (`_CACHED_SUMMARIES`) on first access, allowing instant search and filter lookups.

---

## 9. Feature Implementation Status Matrix

| Subsystem / Feature | Status | Details |
| :--- | :---: | :--- |
| **FastAPI REST Foundation** | **Fully Implemented** | CORS, custom error handlers, Pydantic schemas, Uvicorn runner. |
| **NOAA IBTrACS Ingestion** | **Fully Implemented** | Automatic download, parsing, IMD categorization, missing value imputation. |
| **Processed Best-Track Datasets** | **Fully Implemented** | 62,873 historical records (1842–2026), 14,433 modern records (1990–2026). |
| **Wind Intensity Estimator** | **Fully Implemented** | Gradient Boosting Regressor (Test MAE: 4.01 kts), verified and deployed. |
| **Spherical Trigonometry Engine** | **Fully Implemented** | Haversine distance, initial bearing, destination projection, wraparound math. |
| **Motion Vector Forecaster** | **Fully Implemented** | +24h, +48h, +72h kinematic forecasting with Coriolis recurvature. |
| **Track GRU Sequence Model** | **Fully Implemented** | PyTorch 2-layer GRU sequence forecaster trained and evaluated. |
| **Coastal Landfall Detection** | **Fully Implemented** | 8 regional polyline sectors, segment intersection, arrival window estimation. |
| **Leaflet GIS Map Viewer** | **Fully Implemented** | OpenStreetMap tiles, track polylines, fix markers, forecast cones, landfall pins. |
| **SVG Dual-Axis Intensity Chart** | **Fully Implemented** | Responsive time-series of wind speed vs. central pressure with hover tooltips. |
| **Historical Cyclone Explorer** | **Fully Implemented** | Real-time search, season filter (1990–2026), basin filter (BB/AS). |
| **Interactive Forecast Panel** | **Fully Implemented** | Preset historic storms (Fani, Biparjoy, Mocha), custom observation editor. |
| **Automated Test Suite** | **Fully Implemented** | 53 unit and integration tests (53/53 passed). |
| **Satellite Preprocessing Pipeline** | **Fully Implemented** | Standardizes images to $256 \times 256$ grayscale with SHA-256 manifest cataloging. |
| **Satellite Vision Classifier** | *Architecture Ready* | CNN code (MobileNetV3/ResNet18) verified; production weights unconfigured. |
| **Eye Localization Detector** | *Schema Ready* | Bounding-box schema & IoU validator complete; neural weights unconfigured. |
| **Live Satellite Stream** | *Pending Future Work* | Requires institutional MOSDAC / ISRO authenticated API integration. |
| **Automated SMS/Email Alerts** | *Pending Future Work* | External communication gateway for push notifications not yet integrated. |

---

## 10. Testing Results and Known Technical Issues

### 10.1 Automated Test Execution Results

The automated test suite runs via Pytest across 6 specialized test modules:

```powershell
.\backend\.venv\Scripts\python.exe -m pytest tests/ -v
```

```text
============================= test session starts =============================
platform win32 -- Python 3.13.2, pytest-8.4.2, pluggy-1.7.0 -- backend\.venv\Scripts\python.exe
rootdir: C:\Users\dhruv\OneDrive\Documents\cyclone-ai
configfile: pytest.ini
collected 53 items

tests/test_backend.py::test_root_endpoint PASSED                         [  1%]
tests/test_backend.py::test_health_endpoint PASSED                       [  3%]
tests/test_backend.py::test_cors_headers PASSED                          [  5%]
tests/test_backend.py::test_404_handling PASSED                          [  7%]
tests/test_cyclones_api.py::test_cyclones_summary_endpoint PASSED        [  9%]
tests/test_cyclones_api.py::test_cyclones_list_default PASSED            [ 11%]
tests/test_cyclones_api.py::test_cyclones_list_search_fani PASSED        [ 13%]
tests/test_cyclones_api.py::test_cyclones_list_filter_basin_arabian_sea PASSED [ 15%]
tests/test_cyclones_api.py::test_cyclone_track_detail_valid PASSED       [ 16%]
tests/test_cyclones_api.py::test_cyclone_track_not_found PASSED          [ 18%]
tests/test_dataset_pipeline.py::TestTrackClassification::test_imd_categories PASSED [ 20%]
tests/test_dataset_pipeline.py::TestTrackClassification::test_saffir_simpson_categories PASSED [ 22%]
tests/test_dataset_pipeline.py::TestTrackDataParsing::test_synthetic_ibtracs_parsing PASSED [ 24%]
tests/test_dataset_pipeline.py::TestTrackDataParsing::test_processed_dataset_integrity PASSED [ 26%]
tests/test_satellite_pipeline.py::TestSatellitePipeline::test_valid_image_processing PASSED [ 28%]
tests/test_satellite_pipeline.py::TestSatellitePipeline::test_empty_image_rejection PASSED [ 30%]
tests/test_satellite_pipeline.py::TestSatellitePipeline::test_corrupted_image_rejection PASSED [ 32%]
tests/test_satellite_pipeline.py::TestSatellitePipeline::test_nonexistent_image_rejection PASSED [ 33%]
tests/test_ml_pipeline.py::TestWindBaselineInference::test_direct_wind_prediction PASSED [ 35%]
tests/test_ml_pipeline.py::TestWindBaselineInference::test_backend_wind_endpoint_valid PASSED [ 37%]
tests/test_ml_pipeline.py::TestWindBaselineInference::test_backend_wind_endpoint_validation_error PASSED [ 39%]
tests/test_ml_pipeline.py::TestBackendImageInferenceEndpoint::test_image_endpoint_unconfigured_model PASSED [ 41%]
tests/test_ml_pipeline.py::TestBackendImageInferenceEndpoint::test_image_endpoint_invalid_mime_type PASSED [ 43%]
tests/test_ml_pipeline.py::TestBackendImageInferenceEndpoint::test_image_endpoint_empty_file PASSED [ 45%]
tests/test_ml_pipeline.py::TestModelArchitectures::test_classifier_forward_pass_mobilenet PASSED [ 47%]
tests/test_ml_pipeline.py::TestModelArchitectures::test_eye_localization_forward_pass PASSED [ 49%]
tests/test_ml_pipeline.py::TestEyeLocalizationSchemaAndValidation::test_valid_eye_annotation PASSED [ 50%]
tests/test_ml_pipeline.py::TestEyeLocalizationSchemaAndValidation::test_invalid_eye_geometry_rejected PASSED [ 52%]
tests/test_ml_pipeline.py::TestEyeLocalizationSchemaAndValidation::test_iou_computation PASSED [ 54%]
tests/test_ml_pipeline.py::TestSyntheticVisionPipelineEndToEnd::test_training_and_evaluation_pipeline PASSED [ 56%]
tests/test_system_integration.py::test_system_health_and_root_metadata PASSED [ 58%]
tests/test_system_integration.py::test_end_to_end_cyclone_query_and_track PASSED [ 60%]
tests/test_system_integration.py::test_end_to_end_wind_estimation_valid PASSED [ 62%]
tests/test_system_integration.py::test_end_to_end_wind_estimation_out_of_bounds_rejection PASSED [ 64%]
tests/test_system_integration.py::test_end_to_end_forecast_track_and_landfall PASSED [ 66%]
tests/test_system_integration.py::test_end_to_end_forecast_too_few_observations_rejected PASSED [ 67%]
tests/test_system_integration.py::test_end_to_end_forecast_evaluation_benchmark_integrity PASSED [ 69%]
tests/test_system_integration.py::test_end_to_end_image_endpoint_unconfigured_model PASSED [ 71%]
tests/test_track_forecast.py::TestGeodesicUtilities::test_haversine_known_distance PASSED [ 73%]
tests/test_track_forecast.py::TestGeodesicUtilities::test_zero_distance PASSED [ 75%]
tests/test_track_forecast.py::TestGeodesicUtilities::test_longitude_wraparound_normalization PASSED [ 77%]
tests/test_track_forecast.py::TestGeodesicUtilities::test_longitude_diff_across_antimeridian PASSED [ 79%]
tests/test_track_forecast.py::TestGeodesicUtilities::test_bearing_cardinal_directions PASSED [ 81%]
tests/test_track_forecast.py::TestLandfallEstimation::test_coastal_intersection_detected_odisha PASSED [ 83%]
tests/test_track_forecast.py::TestLandfallEstimation::test_open_water_trajectory PASSED [ 84%]
tests/test_track_forecast.py::TestLandfallEstimation::test_insufficient_forecast_points PASSED [ 86%]
tests/test_track_forecast.py::TestTrackForecastingEngine::test_insufficient_history_rejected PASSED [ 88%]
tests/test_track_forecast.py::TestTrackForecastingEngine::test_invalid_coordinates_rejected PASSED [ 90%]
tests/test_track_forecast.py::TestTrackForecastingEngine::test_timestamp_sorting PASSED [ 92%]
tests/test_track_forecast.py::TestTrackForecastingEngine::test_forecast_horizons_generated PASSED [ 94%]
tests/test_track_forecast.py::TestBackendForecastEndpoints::test_post_forecast_track_valid PASSED [ 96%]
tests/test_track_forecast.py::TestBackendForecastEndpoints::test_post_forecast_track_too_few_observations PASSED [ 98%]
tests/test_track_forecast.py::TestBackendForecastEndpoints::test_get_forecast_evaluation PASSED [100%]

======================= 53 passed, 5 warnings in 8.35s =======================
```

### 10.2 Live Server End-to-End Verification
A live HTTP test against a freshly spawned Uvicorn instance verified that:
1. `GET /api/health` responded with `HTTP 200 OK` (`{"status": "healthy"}`) in 3 ms.
2. `POST /api/forecast/track` successfully processed a 3-point test track in **2.99 ms**, correctly generating +24h, +48h, and +72h positions and identifying the coastal intersection along the Odisha coastline.

### 10.3 Known Technical Limitations
1. **PyTorch CPU Import Overhead:** On Windows machines, loading `torch` takes approximately 3 to 4 seconds during process startup while C++ DLLs and OpenMP initialize. Once imported, individual predictions execute in under 3 milliseconds.
2. **Upstream Deprecation Warnings:** 
   - `StarletteDeprecationWarning: Using httpx with starlette.testclient is deprecated` (logged by Starlette 1.10.0; non-breaking).
   - `StarletteDeprecationWarning: HTTP_422_UNPROCESSABLE_ENTITY is deprecated` (Starlette recommends using `422` directly).
3. **No Offline Map Tiles:** The GIS Map uses public OpenStreetMap tiles over HTTPS. If the machine is entirely disconnected from the internet, the map tiles will not render, although all coordinate markers, SVG charts, and trajectory lines will display normally.

---

## 11. Current Project Status and Future Improvements

### 11.1 Current Project Status
The Cyclone AI system has fully completed **Tasks 1 through 6** under Smart India Hackathon SIH26070:
- **Task 1: Project Foundation** — Verified.
- **Task 2: Cyclone Dataset Collection and Processing** — Verified.
- **Task 3: AI/ML Model Development** — Verified.
- **Task 4: Trajectory & Landfall Forecasting** — Verified.
- **Task 5: Interactive Dashboard & UI Integration** — Verified.
- **Task 6: Verification & Demonstration** — Verified.

The system is stable, self-contained, documented, and ready for technical demonstrations and viva evaluations.

### 11.2 Realistic Future Improvements
1. **MOSDAC / INSAT-3D Live Streaming:** Integrate authenticated ISRO MOSDAC APIs to automatically poll hourly infrared (TIR-1, TIR-2) satellite frames during active North Indian Ocean cyclone seasons.
2. **Supervised Satellite Vision Model Training:** Train the implemented `MobileNetV3` and `ResNet18` classifiers on a dedicated multi-gigabyte dataset of labeled satellite frames (e.g., INSAT-3D imagery paired with IMD best-track wind labels).
3. **Deep Eye Localization:** Train a YOLOv8 or Faster R-CNN model using the implemented `eye_annotation_schema.json` to detect cyclone eye coordinates and calculate eyewall diameters automatically.
4. **Ensemble Cone of Uncertainty:** Expand the single-line forecast trajectory into a probabilistic 70% confidence cone of uncertainty (similar to NOAA/IMD official graphics) by running Monte Carlo perturbation simulations on initial translation vectors.
5. **Multi-Channel Alert Gateway:** Integrate Twilio or Telegram Webhook bots to dispatch automated SMS/push alerts to coastal district administrations when a predicted trajectory intersects inhabited coastal sectors.

---

## 12. Quickstart Execution Guide

To launch and run the Cyclone AI project locally:

### Step 1: Start the Backend (Terminal 1)
```powershell
cd c:\Users\dhruv\OneDrive\Documents\cyclone-ai
.\backend\.venv\Scripts\Activate.ps1
cd backend
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```
- API Health Status: [http://127.0.0.1:8000/api/health](http://127.0.0.1:8000/api/health)
- Swagger API Docs: [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs)

### Step 2: Start the Frontend (Terminal 2)
```powershell
cd c:\Users\dhruv\OneDrive\Documents\cyclone-ai\frontend
npm run dev
```
- Frontend Dashboard: [http://127.0.0.1:5173](http://127.0.0.1:5173)

### Step 3: Run the Complete Automated Test Suite
```powershell
cd c:\Users\dhruv\OneDrive\Documents\cyclone-ai
.\backend\.venv\Scripts\python.exe -m pytest tests/ -v
```
*(Expected: 53 passed in ~8 seconds)*

