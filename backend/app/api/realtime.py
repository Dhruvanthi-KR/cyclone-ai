"""
Real-Time Cyclone Intelligence, Genesis Detection & Model Benchmarks API Routes
Cyclone AI 2.0 - SIH26070
"""

import sys
import json
import logging
from pathlib import Path
from datetime import datetime, timezone
from typing import Dict, List, Optional, Any

from fastapi import APIRouter, HTTPException, Query, status
import joblib
import pandas as pd

PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from app.schemas.realtime import (
    GenesisDetectionRequest,
    GenesisDetectionResponse,
    ActiveCyclonesResponse,
    ActiveSystem,
    SituationReportResponse,
    CoastalRisksResponse
)
from app.services.live_weather_service import live_weather_service
from app.services.imd_bulletin_service import imd_bulletin_service, DISCLAIMER_TEXT
from app.services.cyclone_status_service import cyclone_status_service
from app.services.cyclone_service import get_cyclone_track, _load_dataset
from ml.config import config
from ml.realtime_features import extract_cyclone_genesis_features, compute_distance_to_nearest_coast, determine_subbasin
from ml.track_forecast import forecast_cyclone_track
from datasets.scripts.parse_tracks import classify_imd

logger = logging.getLogger("cyclone_ai.api.realtime")

router = APIRouter(tags=["Cyclone AI 2.0 Intelligence"])

# Cache for loaded genesis model
_GENESIS_MODEL_PAYLOAD: Optional[Dict[str, Any]] = None


def _get_genesis_model():
    global _GENESIS_MODEL_PAYLOAD
    if _GENESIS_MODEL_PAYLOAD is None:
        p = config.models_dir / "cyclone_genesis_model.pkl"
        if p.exists():
            try:
                _GENESIS_MODEL_PAYLOAD = joblib.load(p)
            except Exception as e:
                logger.error("Failed to load cyclone genesis model: %s", e)
    return _GENESIS_MODEL_PAYLOAD


@router.get("/cyclones/live-data", summary="Get Live Meteorological Observations Across Stations")
async def get_live_meteorological_data(
    force_refresh: bool = Query(False, description="Bypass cache and query live Open-Meteo endpoints")
):
    """
    Returns authentic, real-time meteorological observations and numerical model estimates
    across North Indian Ocean coastal and marine monitoring stations (Andhra Pradesh, Odisha,
    West Bengal, Tamil Nadu, Gujarat, Bay of Bengal, Arabian Sea).
    Includes source URL, data resolution, units, and timestamps.
    """
    snapshot = live_weather_service.get_synoptic_snapshot(force_refresh=force_refresh)
    return snapshot


@router.get("/cyclones/active", response_model=ActiveCyclonesResponse, summary="Get Active or Developing Cyclonic Systems")
async def get_active_cyclones(
    test_mode: bool = Query(False, description="Enable verified active test simulation stream for evaluation")
):
    """
    Scans real-time meteorological monitoring stations and official IMD/RSMC advisories
    for active cyclonic disturbances or intensifying low-pressure systems in the North Indian Ocean basin.
    Separates active cyclones from historical storms. Never substitutes an old storm unless explicitly requested.
    """
    t_now = datetime.now(timezone.utc).isoformat()
    snapshot = live_weather_service.get_synoptic_snapshot(force_refresh=False)
    stations = snapshot.get("stations", [])

    developing_disturbances: List[ActiveSystem] = []

    # Prepare features in batch for high-performance vectorized inference
    model_payload = _get_genesis_model()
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
            "dist2land_km": compute_distance_to_nearest_coast(lat, lon)
        }
        feat = extract_cyclone_genesis_features(raw_data)
        station_feats.append(feat)
        station_clean_meta.append({
            "st": st,
            "press": press,
            "w_kts": w_kts,
            "w_kmh": w_kmh,
            "dp": dp,
            "lat": lat,
            "lon": lon
        })

    # Vectorized model inference across all stations in one step
    genesis_probs = [15.0] * len(stations)
    if model_payload and station_feats:
        try:
            clf = model_payload["model"]
            feat_df = pd.DataFrame(station_feats)
            probs = clf.predict_proba(feat_df)[:, 1]
            genesis_probs = [round(float(p) * 100.0, 1) for p in probs]
        except Exception as e:
            logger.warning("Batch genesis prediction error: %s", e)

    # Ambient developing disturbances from synoptic sensor network
    for meta, genesis_prob_pct in zip(station_clean_meta, genesis_probs):
        st = meta["st"]
        press = meta["press"]
        w_kts = meta["w_kts"]
        w_kmh = meta["w_kmh"]
        lat = meta["lat"]
        lon = meta["lon"]

        if w_kts >= 28.0 or press <= 1004.0 or genesis_prob_pct >= 55.0:
            developing_disturbances.append(ActiveSystem(
                system_id=f"SYS_{st.get('station_id', 'UNKNOWN')}",
                name=f"Disturbance near {st.get('station_name', 'Station')}",
                type="Monitored Low Pressure System",
                basin="North Indian Ocean",
                subbasin=determine_subbasin(lat, lon),
                latitude=lat,
                longitude=lon,
                central_pressure_hpa=press,
                wind_speed_knots=w_kts,
                wind_speed_kmh=w_kmh,
                imd_category=classify_imd(w_kts),
                distance_to_nearest_coast_km=compute_distance_to_nearest_coast(lat, lon),
                nearest_coastal_region=st.get("sector", "Coastal Sector"),
                genesis_probability_pct=genesis_prob_pct,
                status="Active Monitoring",
                last_updated_utc=st.get("observation_time_utc", t_now)
            ))

    # Official RSMC / IMD Cyclone status
    official_status = imd_bulletin_service.get_active_official_cyclone_status(test_mode=test_mode)
    active_systems: List[ActiveSystem] = []

    if official_status.get("is_official_active_cyclone_present"):
        d = official_status.get("active_cyclone_detail", {})
        active_systems.append(ActiveSystem(
            system_id=d.get("storm_id", "ACTIVE_01"),
            name=d.get("storm_name", "Active Cyclone"),
            type=d.get("classification", "Cyclonic Storm"),
            basin=d.get("basin", "North Indian Ocean"),
            subbasin=d.get("subbasin", "Bay of Bengal"),
            latitude=d.get("latitude", 14.2),
            longitude=d.get("longitude", 80.8),
            central_pressure_hpa=d.get("central_pressure_hpa", 988.0),
            wind_speed_knots=d.get("sustained_wind_knots", 55.0),
            wind_speed_kmh=d.get("sustained_wind_kmh", 101.9),
            imd_category=d.get("classification", "Severe Cyclonic Storm (SCS)"),
            distance_to_nearest_coast_km=d.get("distance_to_nearest_coast_km", 42.0),
            nearest_coastal_region=d.get("nearest_coastal_region", "Andhra Pradesh"),
            genesis_probability_pct=95.0,
            status="Active Official Cyclone",
            last_updated_utc=d.get("bulletin_time_utc", t_now)
        ))

    basin_state = official_status.get("basin_state", "Tranquil / Normal Seasonal Regimes")
    canonical_snap = cyclone_status_service.get_canonical_monitoring_snapshot(test_simulation_mode=test_mode)

    return ActiveCyclonesResponse(
        status="success",
        query_timestamp_utc=t_now,
        active_systems_count=len(active_systems),
        basin_state=basin_state,
        is_official_active_cyclone_present=official_status.get("is_official_active_cyclone_present", False),
        official_message=official_status.get("official_message", "No officially confirmed active cyclone currently available in the monitored region."),
        official_bulletin_url=official_status.get("official_bulletin_url", "https://rsmcnewdelhi.imd.gov.in"),
        rsmc_outlook_summary=official_status.get("rsmc_outlook_summary"),
        active_cyclone_detail=official_status.get("active_cyclone_detail"),
        developing_disturbances_count=len(developing_disturbances),
        developing_disturbances=developing_disturbances,
        active_systems=active_systems,
        freshness=canonical_snap.get("freshness"),
        disclaimer=DISCLAIMER_TEXT
    )


@router.get("/cyclones/canonical-snapshot", summary="Get Canonical Centralized Cyclone Monitoring Snapshot")
async def get_canonical_cyclone_snapshot_endpoint(
    test_mode: bool = Query(False, description="Enable simulated scenario stream for evaluation"),
    force_refresh: bool = Query(False, description="Bypass cache and query live weather endpoints")
):
    """
    Returns the single unified, validated monitoring snapshot consumed across all UI components.
    Strictly categorizes:
    1. Officially active cyclones (0 if tranquil, never historical storms).
    2. Developing meteorological disturbances (monitored synoptic systems).
    3. AI-detected experimental systems (decision support candidates).
    4. Historical cyclones (archived IBTrACS benchmarks).
    5. Upstream data freshness auditing and source availability.
    """
    return cyclone_status_service.get_canonical_monitoring_snapshot(
        test_simulation_mode=test_mode,
        force_refresh_weather=force_refresh
    )


@router.get("/cyclones/situation-report", response_model=SituationReportResponse, summary="Get Structured Cyclone Situation Report")
async def get_cyclone_situation_report(
    storm_id: Optional[str] = Query(None, description="Optional historical storm ID to generate archived situation report"),
    test_mode: bool = Query(False, description="Enable test simulation mode for live verification evaluation")
):
    """
    Generates a dedicated, structured Cyclone Situation Report synthesizing current location,
    classification, sustained wind speed, central pressure, translation vector, multi-horizon
    prediction, affected coastal zones, and original official IMD bulletin with verification timestamps.
    """
    report = imd_bulletin_service.generate_situation_report(storm_id=storm_id, test_mode=test_mode)
    if report.get("status") == "error":
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=report.get("message", "Storm not found")
        )
    return report


@router.get("/cyclones/coastal-risks", response_model=CoastalRisksResponse, summary="Get Multi-Sector Coastal Risk Monitoring Cards")
async def get_coastal_risk_monitoring_endpoint(
    storm_id: Optional[str] = Query(None, description="Optional historical storm ID to evaluate coastal proximity"),
    test_mode: bool = Query(False, description="Enable test simulation mode for live verification evaluation")
):
    """
    Returns coastal risk monitoring cards across five mandated states:
    Andhra Pradesh, Odisha, West Bengal, Tamil Nadu, and Gujarat.
    Strictly separates official IMD 4-stage warnings from experimental AI risk scores.
    """
    return imd_bulletin_service.get_coastal_risk_monitoring(storm_id=storm_id, test_mode=test_mode)



@router.post("/cyclones/detect", response_model=GenesisDetectionResponse, summary="Predict Cyclone Genesis / Formation Probability")
async def detect_cyclone_genesis(request: GenesisDetectionRequest):
    """
    Estimates the probability of tropical cyclone formation within a 24h-48h window
    from real-time synoptic atmospheric inputs using Model A (trained on NOAA IBTrACS).
    """
    model_payload = _get_genesis_model()
    if not model_payload:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Cyclone Genesis Detection Model artifact not found. Please train Model A first."
        )

    try:
        raw_rec = request.model_dump()
        feat_dict = extract_cyclone_genesis_features(raw_rec)
        feat_df = pd.DataFrame([feat_dict])

        clf = model_payload["model"]
        prob = float(clf.predict_proba(feat_df)[0, 1])
        prob_pct = round(prob * 100.0, 1)

        if prob_pct < 30.0:
            risk = "Low"
        elif prob_pct <= 60.0:
            risk = "Moderate"
        else:
            risk = "High"

        # Risk factor attribution
        factors = []
        if request.surface_pressure_hpa and request.surface_pressure_hpa < 1005.0:
            factors.append(f"Depressed central pressure ({request.surface_pressure_hpa:.1f} hPa)")
        if request.pressure_tendency_3h_hpa and request.pressure_tendency_3h_hpa < -1.0:
            factors.append(f"Rapid falling pressure tendency ({request.pressure_tendency_3h_hpa:.1f} hPa/3h)")
        if request.wind_speed_knots and request.wind_speed_knots >= 28.0:
            factors.append(f"Strong organized surface circulation ({request.wind_speed_knots:.1f} knots)")
        if request.relative_humidity_pct and request.relative_humidity_pct >= 80.0:
            factors.append(f"High tropospheric moisture content ({request.relative_humidity_pct:.0f}%)")
        if not factors:
            factors.append("Tranquil environmental conditions; sub-critical vorticity and wind speed.")

        return GenesisDetectionResponse(
            status="success",
            genesis_probability=round(prob, 4),
            genesis_probability_pct=prob_pct,
            risk_level=risk,
            model_name=model_payload.get("best_model_name", "LightGBM / Gradient Boosting"),
            target_window="24h to 48h development window",
            input_coordinates={"latitude": request.latitude, "longitude": request.longitude},
            input_synoptic_features=feat_dict,
            primary_risk_factors=factors,
            disclaimer=DISCLAIMER_TEXT
        )

    except Exception as e:
        logger.error("Error evaluating genesis probability: %s", e, exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Inference error during genesis detection: {str(e)}"
        )


@router.get("/cyclones/warnings", summary="Official IMD Cyclone Warning Protocol & Bulletins")
async def get_cyclone_warnings():
    """
    Returns official India Meteorological Department (IMD) 4-stage color-coded cyclone
    warning protocol (RSMC New Delhi), official wind speed thresholds, and advisory standards.
    """
    return imd_bulletin_service.get_official_warning_metadata()


@router.get("/models/performance", summary="Scientific ML Model Benchmarks & Comparison Table")
async def get_models_performance():
    """
    Returns comprehensive evaluation results across all trained models:
    - Baseline Wind Intensity Model (Gradient Boosting Test MAE 4.01 kts, R2 0.934, IMD Acc 63.07%)
    - Model A: Cyclone Genesis Detection (Precision, Recall, F1, ROC-AUC, PR-AUC, Brier score)
    - Model B: Multi-Lead Intensity Forecaster (+6h, +12h, +24h, +48h, +72h MAE, RMSE, IMD Acc)
    - Model C: Multi-Horizon Track Forecasting (Persistence vs Motion Vector vs Track GRU error in km)
    """
    perf = {}

    # 1. Baseline Wind Report
    wind_rep = config.reports_dir / "wind_intensity_report.json"
    if wind_rep.exists():
        with open(wind_rep, "r", encoding="utf-8") as f:
            perf["wind_intensity_baseline"] = json.load(f)

    # 2. Genesis Detection Report (Model A)
    gen_rep = config.reports_dir / "cyclone_genesis_report.json"
    if gen_rep.exists():
        with open(gen_rep, "r", encoding="utf-8") as f:
            perf["model_a_genesis_detection"] = json.load(f)

    # 3. Multi-Lead Intensity Report (Model B)
    int_rep = config.reports_dir / "multi_lead_intensity_report.json"
    if int_rep.exists():
        with open(int_rep, "r", encoding="utf-8") as f:
            perf["model_b_multi_lead_intensity"] = json.load(f)

    # 4. Track Forecast Report (Model C)
    trk_rep = config.reports_dir / "track_forecast_report.json"
    if trk_rep.exists():
        with open(trk_rep, "r", encoding="utf-8") as f:
            perf["model_c_track_forecasting"] = json.load(f)

    # 5. Comprehensive Multi-Horizon Track Benchmark (Model C across 49 pure held-out test storms)
    comp_trk_rep = config.reports_dir / "comprehensive_track_benchmark.json"
    if comp_trk_rep.exists():
        with open(comp_trk_rep, "r", encoding="utf-8") as f:
            perf["model_c_comprehensive_benchmark"] = json.load(f)

    return {
        "status": "success",
        "system": "Cyclone AI 2.0 Comprehensive Model Evaluation",
        "timestamp_utc": datetime.now(timezone.utc).isoformat(),
        "evaluation_summary": perf
    }


@router.get("/cyclones/track/{storm_id}", summary="Get Detailed Track for Cyclone (Standardized Route)")
async def get_cyclone_track_alt(storm_id: str):
    """Alias for /api/cyclones/{storm_id}/track."""
    track = get_cyclone_track(storm_id)
    if track is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Cyclone '{storm_id}' not found."
        )
    return track


@router.get("/cyclones/forecast/{storm_id}", summary="Generate Forecast for a Historical Storm")
async def get_cyclone_forecast_endpoint(storm_id: str):
    """Generates multi-horizon track and intensity forecast for a historical cyclone using its final fixes."""
    track = get_cyclone_track(storm_id)
    if not track or not track.get("track_points") or len(track["track_points"]) < 2:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Insufficient track points for cyclone '{storm_id}'."
        )

    # Use the last 3-4 fixes to run forecast
    recent = track["track_points"][-4:]
    res = forecast_cyclone_track(recent_fixes=recent, model_type="motion_vector")
    res["storm_id"] = storm_id
    res["storm_name"] = track.get("storm_name", "UNKNOWN")
    return res


@router.get("/cyclones/intensity/{storm_id}", summary="Get Historical and Projected Intensity for Cyclone")
async def get_cyclone_intensity_endpoint(storm_id: str):
    """Returns chronological intensity trajectory and future multi-lead intensity projections."""
    track = get_cyclone_track(storm_id)
    if not track:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Cyclone '{storm_id}' not found."
        )

    points = track.get("track_points", [])
    history_intensity = [
        {
            "iso_time": pt.get("iso_time"),
            "wind_speed_knots": pt.get("wind_speed_knots"),
            "wind_speed_kmh": pt.get("wind_speed_kmh"),
            "central_pressure_hpa": pt.get("central_pressure_hpa"),
            "imd_category": pt.get("imd_category")
        }
        for pt in points
    ]

    return {
        "status": "success",
        "storm_id": storm_id,
        "storm_name": track.get("storm_name"),
        "season": track.get("season"),
        "historical_intensity_timeline": history_intensity
    }
