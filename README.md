# Cyclone AI: AI-Powered Cyclone Detection and Monitoring (SIH26070)

Welcome to **Cyclone AI**, an advanced AI/ML meteorological decision-support system built for **Smart India Hackathon Problem Statement SIH26070**.

This project detects tropical cyclone formations, estimates intensity (maximum sustained wind speeds and central pressure), and predicts multi-horizon landfall trajectories across the North Indian Ocean, Bay of Bengal, and Arabian Sea basins using satellite imagery, spatial-synoptic modeling, and historical best-track archives.

> **Current Status: All Tasks (1 through 6) Fully Completed & Verified**
> - **Task 1: Project Foundation** — FastAPI backend with CORS, React 18 + Vite frontend, health telemetry.
> - **Task 2: Cyclone Dataset Pipeline** — NOAA IBTrACS v04r01 North Indian Ocean ingestion, IMD category harmonization, 14,433 modern records, satellite image validation pipeline.
> - **Task 3: AI/ML Model Development** — Historical wind-intensity Gradient Boosting Regressor (Test MAE 4.01 kts / 7.44 km/h), transfer-learning CNN vision pipeline, eye-localization schema.
> - **Task 4: Track Forecasting & Landfall** — Physics-informed Motion Vector Extrapolator and 2-layer GRU sequence models benchmarked on 49 unseen test storms; coastal polyline intersection engine.
> - **Task 5: Interactive Dashboard & UI** — Leaflet GIS mapping, SVG dual-axis intensity charts, historical storm explorer, live API integration.
> - **Task 6: Verification & Demonstration** — End-to-end integration test suite (**53/53 passed**), clean production build, and comprehensive demonstration guide ([`DEMO_GUIDE.md`](file:///c:/Users/dhruv/OneDrive/Documents/cyclone-ai/DEMO_GUIDE.md)).

---

## SIH Demonstration Materials

For a complete step-by-step walkthrough, 3-5 minute presentation script, and judge Q&A preparation, consult:
👉 **[Official SIH Demonstration Guide (`DEMO_GUIDE.md`)](file:///c:/Users/dhruv/OneDrive/Documents/cyclone-ai/DEMO_GUIDE.md)**

---

## Architecture Overview

```text
cyclone-ai/
├── DEMO_GUIDE.md           # Comprehensive SIH presentation guide, 3-5 min script, judge Q&A
├── BUILD_STATUS.md         # Detailed verification records, test logs, and benchmark tables
├── README.md               # Main project documentation and quickstart instructions
├── frontend/               # React 18 + Vite Web Application
│   ├── src/
│   │   ├── components/     # Modular meteorological UI components
│   │   │   ├── MapViewer.jsx        # Leaflet GIS interactive map (North Indian Ocean)
│   │   │   ├── IntensityChart.jsx   # SVG dual-axis wind & pressure time-series chart
│   │   │   ├── CycloneExplorer.jsx  # Historical storm search, season/basin filters
│   │   │   ├── ForecastPanel.jsx    # Multi-horizon track forecasting & landfall
│   │   │   └── AiDetectionPanel.jsx # Satellite image upload & wind estimator
│   │   ├── services/
│   │   │   └── api.js      # Complete programmatic API client for all backend endpoints
│   │   ├── App.jsx         # Operational meteorological command center layout
│   │   ├── App.css         # Meteorological dark theme & responsive layout
│   │   ├── index.css       # Design tokens & color system
│   │   └── main.jsx        # React root mounting & Leaflet CSS
│   ├── .env                # Local frontend environment variables
│   ├── index.html          # HTML entry point
│   ├── package.json        # Frontend scripts and dependencies
│   └── vite.config.js      # Vite build configuration (Port 5173, Host 127.0.0.1)
├── backend/                # Python FastAPI Backend
│   ├── app/
│   │   ├── api/            # API endpoints & routing (/health, /predict, /forecast, /cyclones)
│   │   │   ├── health.py   # Service health status
│   │   │   ├── predict.py  # Wind & image inference endpoints
│   │   │   ├── forecast.py # 24h/48h/72h track & landfall forecast endpoints
│   │   │   ├── cyclones.py # Historical dataset summary, list, and track endpoints
│   │   │   └── routes.py   # Master router mounting all sub-routers
│   │   ├── core/           # Configuration & CORS settings
│   │   ├── schemas/        # Pydantic data schemas (health, predict, forecast, cyclone)
│   │   ├── services/       # Business logic, health checks, and dataset querying
│   │   └── main.py         # FastAPI application entry point
│   ├── run.py              # Convenience script to launch Uvicorn
│   └── requirements.txt    # Python dependencies
├── datasets/               # Raw & processed cyclone datasets (Task 2)
│   ├── raw/                # Downloaded raw best-track datasets (ibtracs.NI.list.v04r01.csv)
│   ├── processed/          # Cleaned & standardized CSVs and metadata
│   │   ├── cyclones_north_indian_ocean.csv     # 1842-2026 (62,873 records)
│   │   ├── cyclones_modern_satellite_era.csv   # 1990-2026 (14,433 records)
│   │   └── cyclone_summary_metadata.json      # Provenance & field dictionary
│   ├── satellite/          # Satellite image processing pipeline
│   │   ├── raw/            # Incoming satellite frames
│   │   ├── processed/      # Standardized 256x256 grayscale frames
│   │   └── manifests/      # SHA-256 provenance catalogs
│   └── scripts/            # Reproducible data pipelines (download, parse, explore, prepare)
├── ml/                     # Machine learning models, pipelines, and weights (Tasks 3 & 4)
│   ├── config.py           # Master configuration, paths, hardware device selection
│   ├── preprocessing.py    # PyTorch transforms & tabular feature extraction
│   ├── data_loader.py      # PyTorch Dataset, group-by-storm splitter, DataLoader
│   ├── models.py           # CycloneClassifier (MobileNetV3/ResNet18) & EyeLocalizationModel
│   ├── wind_baseline.py    # Historical track-based intensity estimation & benchmarking
│   ├── geo_utils.py        # Haversine distance, bearings, destination projection, wraparound
│   ├── landfall.py         # Coastal polyline intersections & arrival window estimation
│   ├── track_forecast.py   # Multi-horizon trajectory sequence modeling (Persistence, Vector, GRU)
│   ├── eye_localization.py # Eye annotation validator & IoU computation
│   ├── models/             # Saved model artifacts (.pkl, .pth)
│   │   ├── wind_intensity_model.pkl  # Trained gradient boosting baseline
│   │   └── track_gru_model.pth       # Trained 2-layer GRU sequence model
│   ├── reports/            # Benchmarking reports
│   │   ├── wind_intensity_report.json
│   │   └── track_forecast_report.json
│   └── README.md           # ML subsystem documentation & benchmark tables
├── tests/                  # Automated unit and integration test suite (53 tests)
│   ├── test_backend.py            # Backend foundation tests (4 tests)
│   ├── test_cyclones_api.py       # Cyclone explorer API tests (6 tests)
│   ├── test_dataset_pipeline.py   # Track parser, missing values & image tests (8 tests)
│   ├── test_ml_pipeline.py        # Wind model, neural nets, eye validator (12 tests)
│   ├── test_system_integration.py # Full end-to-end integration workflows (8 tests)
│   └── test_track_forecast.py     # Geodesics, wraparound, landfall, track models, API (15 tests)
└── .gitignore              # Ignores venvs, node_modules, datasets, model weights
```

---

## Required Software

Before running the application, make sure the following software is installed on your Windows machine:

1. **Python 3.11+** (Verified on Python 3.13 / 3.12)
   - Verify by running: `python --version`
2. **Node.js 18+** (Verified on Node v24.11.1)
   - Verify by running: `node --version`
3. **npm 9+** (Verified on npm 11.6.2)
   - Verify by running: `npm --version`
4. **Windows PowerShell 5.1+ or PowerShell 7+**

---

## First-Time Setup Instructions

Open a Windows PowerShell terminal in the project root directory (`cyclone-ai`):

### 1. Set Up the Python Backend & Data Environment

```powershell
# Navigate to the project root
cd c:\Users\dhruv\OneDrive\Documents\cyclone-ai

# Create a Python virtual environment inside backend/.venv (if not created)
python -m venv backend\.venv

# Activate the virtual environment
.\backend\.venv\Scripts\Activate.ps1

# Install backend, ML, and dataset processing dependencies
pip install -r backend\requirements.txt
```

> **Note on PowerShell execution policy:** If you encounter `cannot be loaded because running scripts is disabled on this system`, run `Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass` in your PowerShell window.

### 2. Set Up the React Frontend

```powershell
# In the project root, install frontend packages
npm install --prefix frontend
```

---

## Running the Web Application

To run the full stack, open **two separate PowerShell terminals**:

### Terminal 1: Start the FastAPI Backend

```powershell
cd c:\Users\dhruv\OneDrive\Documents\cyclone-ai
.\backend\.venv\Scripts\Activate.ps1
cd backend
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

* **Backend Health Check:** [http://127.0.0.1:8000/api/health](http://127.0.0.1:8000/api/health)
* **Interactive API Documentation (Swagger UI):** [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs)
* **Alternative API Documentation (ReDoc):** [http://127.0.0.1:8000/redoc](http://127.0.0.1:8000/redoc)

### Terminal 2: Start the Vite React Frontend

```powershell
cd c:\Users\dhruv\OneDrive\Documents\cyclone-ai\frontend
npm run dev
```

* **Frontend Dashboard URL:** [http://127.0.0.1:5173](http://127.0.0.1:5173)

---

## Local URLs Summary

| Service | Address | Description |
| :--- | :--- | :--- |
| **Frontend UI** | `http://127.0.0.1:5173` | React meteorological command center with Leaflet GIS map |
| **Backend API** | `http://127.0.0.1:8000` | FastAPI service root |
| **Health Check** | `http://127.0.0.1:8000/api/health` | Live service health & AI model readiness |
| **Dataset Summary** | `http://127.0.0.1:8000/api/cyclones/summary` | GET historical archive statistics & coverage |
| **Cyclone List** | `http://127.0.0.1:8000/api/cyclones/list` | GET search/filter historical storms by name, year, or basin |
| **Cyclone Track** | `http://127.0.0.1:8000/api/cyclones/{storm_id}/track` | GET chronological coordinates, wind, and pressure fixes |
| **Wind Prediction** | `http://127.0.0.1:8000/api/predict/wind` | POST spatial-synoptic parameters for wind/IMD category |
| **Image Prediction** | `http://127.0.0.1:8000/api/predict/image` | POST satellite frame upload for classification |
| **Track Forecast** | `http://127.0.0.1:8000/api/forecast/track` | POST historical fixes to compute 24h/48h/72h trajectory & landfall |
| **Forecast Evaluation** | `http://127.0.0.1:8000/api/forecast/evaluation` | GET held-out geodesic error benchmark report |
| **Swagger API Docs** | `http://127.0.0.1:8000/docs` | Interactive OpenAPI documentation |

---

## Running Automated Tests

To run the complete 53-test suite across all subsystems:

```powershell
cd c:\Users\dhruv\OneDrive\Documents\cyclone-ai
.\backend\.venv\Scripts\python.exe -m pytest tests/ -v
```

*(Expected output: 53 passed).*

To verify the frontend production build:

```powershell
npm run build --prefix frontend
```

---

## Roadmap

- [x] **Task 1: Project Foundation** (Project structure, FastAPI health check, React Vite frontend, CORS, verification)
- [x] **Task 2: Cyclone Dataset Collection and Preparation** (NOAA IBTrACS North Indian Ocean ingestion, IMD/WMO track harmonization, 1842-2026 & 1990-2026 datasets, satellite image validation and standardization pipeline)
- [x] **Task 3: AI/ML Model Development** (Historical wind-intensity baseline with 4.01 kts MAE, transfer-learning CNN vision pipeline, eye-localization schema and validator, FastAPI inference endpoints)
- [x] **Task 4: Trajectory & Landfall Forecasting** (Geodesic utilities, coastal polyline intersection, Persistence, Motion Vector, and Track GRU sequence models benchmarked on 49 unseen test storms, FastAPI forecast endpoints)
- [x] **Task 5: Interactive Dashboard & UI Integration** (Leaflet GIS mapping, SVG dual-axis intensity charts, historical storm explorer, live API integration)
- [x] **Task 6: Final System Verification & Demonstration** (End-to-end integration suite with 53 passing tests, clean frontend production build, comprehensive demo guide and presentation script)
