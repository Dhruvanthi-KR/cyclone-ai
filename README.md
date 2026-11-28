# Cyclone AI 2.0: AI-Based Tropical Cyclone Detection and Prediction

Cyclone AI is an open-source meteorological decision-support system designed for tropical cyclone monitoring across the North Indian Ocean basin, including the Bay of Bengal and Arabian Sea. The system integrates machine learning pipelines with physical constraints to evaluate cyclone genesis probability, multi-lead intensity evolution, and track trajectories up to 72 hours ahead.

---

## 1. Problem Overview & Objectives

Tropical cyclones in the North Indian Ocean pose severe threats to coastal populations in India, Bangladesh, and neighboring maritime regions. Early warning systems require reliable guidance across multiple horizons:

1. **Genesis Screening:** Identifying cyclogenesis pre-conditions before systems reach gale intensity (34 knots / Cyclonic Storm threshold).
2. **Intensity Forecasting:** Estimating sustained surface winds and minimum central pressure evolution from 6 to 72 hours.
3. **Trajectory Prediction:** Providing multi-model track guidance with spatial uncertainty bounds.
4. **Interactive GIS Interface:** Delivering operational situational awareness to meteorologists and disaster response planners.

> **Operational Notice:** Cyclone AI is an academic and scientific prototype. Official cyclone watches, warnings, and bulletins are issued exclusively by the India Meteorological Department (IMD) in its capacity as the WMO Regional Specialized Meteorological Centre (RSMC) New Delhi.

---

## 2. Key Capabilities

- **Strict Pre-Genesis Detection (Model A):** Assesses probability of tropical depression development strictly prior to cyclonic threshold crossing.
- **Multi-Lead Intensity Forecasting (Model B):** Generates 6h, 12h, 24h, 48h, and 72h wind and central pressure estimates.
- **Sequence-Based Track Modeling (Model C):** 2-layer Recurrent Neural Network (GRU) evaluated across 49 independent holdout storms.
- **Physical Consistency Checks:** Enforces meteorological rules including land decay penalties, pressure-wind relationships, and minimum eye localization bounds.
- **Interactive Dashboard:** Built with React and Leaflet, displaying live advisories, storm trajectories, cone of uncertainty, and comparative benchmarks.

---

## 3. System Architecture

```text
┌────────────────────────────────────────────────────────┐
│                   Web Presentation Layer               │
│         React 18 + Leaflet GIS + Tailwind CSS          │
└───────────────────────────▲────────────────────────────┘
                            │ REST APIs / JSON
┌───────────────────────────┴────────────────────────────┐
│                    FastAPI Backend                     │
│  - /api/predict/wind     - /api/predict/genesis        │
│  - /api/forecast/track   - /api/cyclones/list          │
└─────────────▲──────────────────────────▲───────────────┘
              │                          │
┌─────────────┴──────────┐   ┌───────────┴───────────────┐
│  AI Inference Engines  │   │     Meteorological Data   │
│  - Genesis Classifier  │   │  - NOAA IBTrACS v04r01    │
│  - Multi-Lead Forecaster│  │  - IMD/WMO Standard Track │
│  - Track GRU Sequence  │   │  - Satellite Imagery Feeds│
└────────────────────────┘   └───────────────────────────┘
```

---

## 4. Machine Learning Subsystems

### Model A: Cyclone Genesis Classifier
- **Objective:** Screen pre-depression disturbances for tropical cyclogenesis.
- **Dataset Formulation:** Trained exclusively on 2,189 verified pre-genesis fixes from NOAA IBTrACS (1990–2024), strictly excluding records at or after the 34-knot threshold.
- **Missing Data Handling:** Approach 3 (Missingness Indicator flag `wind_is_missing` + Training-Split Median Imputation).
- **Architecture:** Random Forest Classifier (100 estimators, balanced class weights).
- **Lead Horizon:** Empirical analysis confirms a multi-day forecast horizon with a median lead time of 42.0 hours prior to cyclone status.
- **Status:** Experimental research prototype.

### Model B: Intensity Estimation & Forecasting
- **Spatial-Synoptic Baseline:** Gradient Boosting Regressor predicting maximum sustained winds from pressure, coordinates, and coastal distance.
- **Multi-Lead Forecaster:** Specialized models for +6h, +12h, +24h, +48h, and +72h horizons predicting both wind speed (knots) and central pressure (hPa).

### Model C: Trajectory & Landfall Forecasting
- **Benchmark:** Evaluated against 49 strictly held-out test storms with zero train-test leakage.
- **Models:** Persistence, Motion Vector Extrapolator, Polynomial Regression, Multi-Lead GRU, and Track GRU.
- **Research Benchmark Champion:** The 2-layer Track GRU sequence model achieves the lowest geodesic error across all evaluated lead times (Primary Evaluated Research Sequence Model).

---

## 5. Dataset & Meteorological Standards

- **Primary Source:** NOAA International Best Track Archive for Climate Stewardship (IBTrACS v04r01, North Indian Ocean basin).
- **Time Coverage:** Modern satellite era (1982–2024).
- **Wind Speed Standardization (WMO TD-1555):**
  - Regional RSMC standard: IMD 3-minute sustained wind standard.
  - WMO reported wind speed is treated at parity (conversion factor 1.00).
  - JTWC 1-minute sustained wind fallback is converted using factor 0.95.
  - Raw agency-specific values are preserved for transparency.

---

## 6. Verified Performance Metrics

### Genesis Classifier Evaluation (Strict Pre-Genesis Fixes, N=2,189)

| Model | Test F1 | Test Precision | Test Recall | Test ROC-AUC | Test PR-AUC | Test Brier Score | Holdout F1 (2018–2024) | Holdout ROC-AUC (2018–2024) |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| Logistic Regression | 0.7847 | 0.7236 | 0.8571 | 0.8813 | 0.8922 | 0.1433 | 0.7888 | 0.8860 |
| **Random Forest (Production)** | **0.8457** | **0.7644** | **0.9464** | **0.8649** | **0.7996** | **0.1432** | **0.7919** | **0.8746** |
| Gradient Boosting | 0.8097 | 0.7366 | 0.8988 | 0.8406 | 0.7879 | 0.1615 | 0.7692 | 0.8493 |

### Multi-Lead Intensity Forecast Errors (Test Split)

| Lead Time | Best Model | MAE (knots) | MAE (km/h) | RMSE (knots) | $R^2$ Score | IMD Category Accuracy |
| :---: | :--- | :---: | :---: | :---: | :---: | :---: |
| **+6h** | Persistence | 2.63 | 4.87 | 5.51 | 0.9212 | 78.06% |
| **+12h** | XGBoost Regressor | 4.61 | 8.54 | 6.97 | 0.8738 | 62.13% |
| **+24h** | XGBoost Regressor | 6.83 | 12.65 | 10.06 | 0.7372 | 45.37% |
| **+48h** | XGBoost Regressor | 11.38 | 21.08 | 15.57 | 0.4655 | 31.86% |
| **+72h** | Gradient Boosting | 14.43 | 26.72 | 19.57 | 0.2551 | 27.00% |

### Trajectory Geodesic Error Benchmark (49 Held-Out Test Storms)

| Lead Time | Persistence (Baseline) | Motion Vector | **Track GRU (Champion)** | Hybrid Ensemble |
| :---: | :---: | :---: | :---: | :---: |
| **+24h** | 355.3 km | 172.0 km | **159.2 km** | 155.4 km |
| **+48h** | 693.0 km | 374.0 km | **336.0 km** | 335.4 km |
| **+72h** | 1028.0 km | 611.7 km | **521.8 km** | 534.5 km |

---

## 7. Installation & Quickstart

### Prerequisites
- Python 3.11, 3.12, or 3.13
- Node.js 18+ and npm 9+
- Git

### 1. Clone & Environment Setup
```bash
git clone https://github.com/your-username/cyclone-ai.git
cd cyclone-ai

# Create Python virtual environment
python -m venv backend/.venv

# Activate on Linux/macOS:
source backend/.venv/bin/activate
# Or on Windows PowerShell:
.\backend\.venv\Scripts\Activate.ps1

# Install Python dependencies
pip install -r backend/requirements.txt
```

### 2. Configure Environment Variables
```bash
# Copy root environment template
cp .env.example .env
```

### 3. Launch Backend Service
```bash
cd backend
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```
- Health Check: `http://127.0.0.1:8000/api/health`
- Interactive API Docs: `http://127.0.0.1:8000/docs`

### 4. Launch Frontend Application
In a second terminal:
```bash
cd frontend
npm install
npm run dev
```
- Dashboard Interface: `http://127.0.0.1:5173`

---

## 8. API Reference

| Endpoint | Method | Description |
| :--- | :---: | :--- |
| `/api/health` | GET | Subsystem health, memory, and model status |
| `/api/predict/wind` | POST | Single-point spatial-synoptic intensity estimation |
| `/api/predict/genesis` | POST | Disturbance genesis probability calculation |
| `/api/forecast/track` | POST | Multi-lead trajectory projection & landfall assessment |
| `/api/forecast/evaluation` | GET | Verified held-out geodesic error benchmark report |
| `/api/cyclones/list` | GET | Filter historical storms by season, basin, or name |
| `/api/cyclones/{storm_id}/track` | GET | Chronological track coordinates, wind, and pressure |

---

## 9. Testing & Quality Assurance

Run the automated test suite across all modules:
```bash
pytest tests/ -v
```

Verify frontend production build:
```bash
npm run build --prefix frontend
```

---

## 10. Repository Structure

```text
cyclone-ai/
├── backend/                  # FastAPI web services & API routers
│   ├── app/                  # Application core, schemas, services
│   └── requirements.txt      # Pinned Python package dependencies
├── datasets/                 # Best-track processing pipelines
│   ├── processed/            # Summary metadata and schemas
│   └── scripts/              # Ingestion, parsing, and exploration
├── frontend/                 # React 18 client application
│   ├── src/components/       # UI panels, charts, GIS map components
│   └── package.json          # Node dependencies
├── ml/                       # Machine learning training & inference
│   ├── models/               # Model checkpoints (.pkl, .pth)
│   ├── reports/              # JSON benchmark and sensitivity reports
│   └── track_forecast.py     # Trajectory sequence algorithms
└── tests/                    # Unit, regression, and integration tests
```

---

## 11. Scientific Limitations

1. **Academic Scope:** Designed as an open research framework; not certified for emergency evacuation operations.
2. **Tabular & Sequence Focus:** Models utilize kinematic, synoptic, and trajectory parameters. Numerical Weather Prediction (NWP) dynamical coupling is not included.
3. **Regional Domain:** Optimized specifically for the North Indian Ocean basin. Application to other ocean basins requires regional retraining.

---

## 12. Licensing & Attribution

- **Source Code:** Distributed under the MIT License. See [LICENSE](LICENSE) for details. The MIT License applies exclusively to original project software, application interfaces, and model architecture code developed in this repository. It does not apply to external meteorological datasets.
- **Meteorological Data:** NOAA IBTrACS data is distributed by NOAA NCEI under public scientific domain standards (works of the United States Government under 17 U.S.C. § 105). External datasets are not redistributed within this Git repository and must be downloaded from official archives via the provided scripts.
- **Attribution:** When citing this work in research publications, please reference the Cyclone AI project repository and the underlying NOAA IBTrACS archive (Knapp et al., 2010, 2018; WMO TD-1555 Harper et al., 2010).
