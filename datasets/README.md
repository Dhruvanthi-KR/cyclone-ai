# Cyclone AI - Datasets & Preprocessing Pipelines (SIH26070)

This directory contains the data collection, parsing, standardization, and image preparation pipelines developed for **Smart India Hackathon Problem Statement SIH26070: AI-Powered Cyclone Detection and Monitoring**.

---

## 1. Verified Official Data Sources

### A. Historical Cyclone Best Tracks: NOAA NCEI IBTrACS
* **Source Authority:** National Oceanic and Atmospheric Administration (NOAA) National Centers for Environmental Information (NCEI).
* **Dataset:** International Best Track Archive for Climate Stewardship (IBTrACS), Version **v04r01**.
* **Regional Basin:** **North Indian Ocean (NI)**, encompassing the **Bay of Bengal (BB)** and the **Arabian Sea (AS)**.
* **Official Endpoint:** [https://www.ncei.noaa.gov/data/international-best-track-archive-for-climate-stewardship-ibtracs/v04r01/access/csv/ibtracs.NI.list.v04r01.csv](https://www.ncei.noaa.gov/data/international-best-track-archive-for-climate-stewardship-ibtracs/v04r01/access/csv/ibtracs.NI.list.v04r01.csv)
* **Raw File Size:** 26.60 MB (62,873 records, 174 raw attributes, 1842–2026).
* **Regional Meteorological Agency:** RSMC New Delhi / India Meteorological Department (IMD). The parser ingests official IMD metrics (`NEWDELHI_WIND`, `NEWDELHI_PRES`, `NEWDELHI_GRADE`, `NEWDELHI_CI`) and harmonizes them with WMO-consensus and JTWC records.

### B. Satellite Imagery: ISRO MOSDAC & IMD INSAT-3D/3DR
* **Source Authority:** Space Applications Centre (SAC), ISRO & India Meteorological Department (IMD).
* **Satellites:** INSAT-3D (launched 2013) & INSAT-3DR (launched 2016).
* **Key Spectral Channels for Cyclone Tracking:**
  * **TIR-1 (Thermal Infrared 1):** 10.8 µm — Primary channel for cloud-top temperature measurement and cyclone eye structure.
  * **TIR-2 (Thermal Infrared 2):** 12.0 µm — Split-window atmospheric moisture and cloud profiling.
  * **MIR (Middle Infrared):** 3.9 µm — Low-level water cloud detection and night fire/thermal mapping.
  * **WV (Water Vapor):** 6.8 µm — Upper tropospheric wind circulation and steering flow.
* **Access Protocols & Authentication:** 
  Raw Level-1 and Level-2 geophysical data in HDF5 and GeoTIFF formats require an authenticated user account on the ISRO Meteorological and Oceanographic Satellite Data Archival Centre ([mosdac.gov.in](https://mosdac.gov.in)). 
* **Pipeline Readiness:** The satellite image pipeline in `datasets/scripts/prepare_satellite.py` validates input frames, flags corrupted/empty files, standardizes spatial geometry to uniform 256x256 pixel grids with Lanczos interpolation, and registers SHA-256 provenance in `satellite_manifest.json` without asserting unverified labels.

---

## 2. Directory Layout

```text
datasets/
├── raw/                                    # Raw downloaded datasets
│   └── ibtracs.NI.list.v04r01.csv          # Raw NOAA IBTrACS NI basin record (26.6 MB)
├── processed/                              # Cleaned, standardized datasets
│   ├── cyclones_north_indian_ocean.csv     # Complete historical record (1842-2026, 62,873 rows)
│   ├── cyclones_modern_satellite_era.csv   # Modern satellite era (1990-2026, 14,433 rows, 96.2% wind coverage)
│   └── cyclone_summary_metadata.json      # Machine-readable schema, units, and statistics
├── satellite/                              # Satellite image ingestion & preparation
│   ├── raw/                                # Incoming satellite image frames
│   ├── processed/                          # Resized (256x256), normalized, validated frames
│   └── manifests/                          # JSON catalogs with SHA-256 hashes and provenance
│       └── satellite_manifest.json
├── scripts/                                # Python automation scripts
│   ├── __init__.py
│   ├── download_ibtracs.py                 # Resilient HTTP downloader with progress reporting
│   ├── parse_tracks.py                     # Track parser, unit converter, IMD classifier
│   ├── explore_data.py                     # Data exploration, missing-value audit, top cyclones
│   └── prepare_satellite.py                # Image validator, resizer, and manifest generator
└── README.md                               # This documentation
```

---

## 3. Data Fields and Units Dictionary

| Field Name | Type | Unit | Description |
| :--- | :--- | :--- | :--- |
| `storm_id` | String | Identifier | Unique IBTrACS storm identifier (e.g., `1999298N12093` for 1999 Odisha Super Cyclone, `2020136N10088` for Cyclone Amphan) |
| `season` | Integer | Year | Year of cyclone activity (1842 to 2026) |
| `storm_number` | Integer | Count | Sequential storm number within the season |
| `storm_name` | String | Name | Assigned name (e.g., `AMPHAN`, `FANI`, `BIPARJOY`, `MOCHA`, or `UNNAMED`) |
| `iso_time` | Timestamp | UTC | Standardized timestamp in ISO 8601 (`YYYY-MM-DD HH:MM:SS`) |
| `basin` | String | Code | Basin code (`NI` = North Indian Ocean) |
| `subbasin` | String | Code | Subbasin (`BB` = Bay of Bengal, `AS` = Arabian Sea, `MM` = Myanmar/Overland) |
| `nature` | String | Code | Storm type (`TS` = Tropical Storm, `ET` = Extratropical, `DS` = Disturbance) |
| `latitude` | Float | °N | Latitude coordinate in decimal degrees North `[-90, 90]` |
| `longitude` | Float | °E | Longitude coordinate in decimal degrees East `[-180, 180]` |
| `dist2land_km` | Float | km | Distance to nearest landmass/coastline in kilometers |
| `landfall` | Float | Flag | Landfall indicator (0 km at landfall point) |
| `wind_speed_knots` | Float | knots | Harmonized maximum sustained wind speed (coalesced: IMD -> WMO -> JTWC) |
| `wind_speed_kmh` | Float | km/h | Harmonized maximum sustained wind speed (`knots * 1.852`) |
| `wind_speed_ms` | Float | m/s | Harmonized maximum sustained wind speed (`knots * 0.514444`) |
| `central_pressure_hpa` | Float | hPa / mb | Harmonized minimum central atmospheric pressure |
| `imd_category` | String | Class | Official IMD storm grade (SuCS, ESCS, VSCS, SCS, CS, DD, D, Low) |
| `saffir_simpson_category`| String | Class | Saffir-Simpson Hurricane Wind Scale category (Cat 1–5, TS, TD) |
| `primary_wind_source` | String | Authority | Reporting authority for the harmonized wind value (`IMD`, `WMO`, `JTWC`) |
| `imd_wind_knots` | Float | knots | Direct IMD reported wind speed (RSMC New Delhi) |
| `imd_pressure_hpa` | Float | hPa | Direct IMD reported central pressure |
| `wmo_wind_knots` | Float | knots | Direct WMO consensus reported wind speed |
| `usa_wind_knots` | Float | knots | Direct JTWC (USA) reported wind speed |

---

## 4. IMD Classification Reference Scale

| Category | Abbreviation | Sustained Wind (knots) | Sustained Wind (km/h) |
| :--- | :--- | :--- | :--- |
| **Super Cyclonic Storm** | SuCS | ≥ 120 kts | ≥ 222 km/h |
| **Extremely Severe Cyclonic Storm** | ESCS | 90 – 119 kts | 167 – 221 km/h |
| **Very Severe Cyclonic Storm** | VSCS | 64 – 89 kts | 118 – 166 km/h |
| **Severe Cyclonic Storm** | SCS | 48 – 63 kts | 89 – 117 km/h |
| **Cyclonic Storm** | CS | 34 – 47 kts | 62 – 88 km/h |
| **Deep Depression** | DD | 28 – 33 kts | 50 – 61 km/h |
| **Depression** | D | 17 – 27 kts | 31 – 49 km/h |
| **Low Pressure Area / Remnant** | Low | < 17 kts | < 31 km/h |

---

## 5. Execution Commands

All scripts can be executed using the project's Python virtual environment:

### Step 1: Download NOAA IBTrACS NI Raw Data
```powershell
.\backend\.venv\Scripts\python.exe datasets\scripts\download_ibtracs.py
```
*(Skips re-downloading if `datasets/raw/ibtracs.NI.list.v04r01.csv` is already present and valid; pass `--force` to refresh).*

### Step 2: Parse, Harmonize, and Standardize Tracks
```powershell
.\backend\.venv\Scripts\python.exe datasets\scripts\parse_tracks.py
```
*(Generates `cyclones_north_indian_ocean.csv`, `cyclones_modern_satellite_era.csv`, and `cyclone_summary_metadata.json`).*

### Step 3: Run Data Exploration and Statistical Audit
```powershell
# Modern satellite era report (1990-2026)
.\backend\.venv\Scripts\python.exe datasets\scripts\explore_data.py datasets\processed\cyclones_modern_satellite_era.csv

# Full historical report (1842-2026)
.\backend\.venv\Scripts\python.exe datasets\scripts\explore_data.py datasets\processed\cyclones_north_indian_ocean.csv
```

### Step 4: Batch Satellite Image Validation & Preprocessing
```powershell
.\backend\.venv\Scripts\python.exe datasets\scripts\prepare_satellite.py
```

---

## 6. Dataset Limitations and Analytical Findings

1. **Pre-Satellite Wind Speed Sparse Coverage (1842–1980):**
   In the full historical dataset, records prior to ~1980 frequently lack quantitative wind speed measurements (68.8% missing in the 1842–2026 aggregate). This is expected because early records relied on ship logs and coastal pressure barometers before meteorological satellite sensors existed.
2. **Modern Satellite Era High Completeness (1990–2026):**
   Filtering for the modern satellite era (`cyclones_modern_satellite_era.csv`) yields **14,433 records** across **369 unique cyclones** with **96.2% wind speed completeness** and **100% coordinate validity**. This subset is the recommended baseline for AI/ML training and validation.
3. **Satellite Data Authentication Gate:**
   Real-time and archived raw INSAT-3D/3DR Level-1 HDF-5 payloads from ISRO MOSDAC require user authorization. Our pipeline provides standardized preprocessing for images matching standard INSAT geometries without fabricating scientific values.
