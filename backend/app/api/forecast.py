"""
Track Forecasting & Landfall Evaluation API Routes
SIH26070: Cyclone AI - Task 4
"""

import sys
import json
import time
import logging
from pathlib import Path
from typing import Dict, Any

from fastapi import APIRouter, HTTPException, status

logger = logging.getLogger("cyclone_ai.api.forecast")

# Ensure project root is in sys.path
PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from app.schemas.forecast import TrackForecastRequest, TrackForecastResponse
from ml.track_forecast import forecast_cyclone_track, REPORT_PATH

router = APIRouter(prefix="/forecast", tags=["Track Forecasting"])


@router.post("/track", response_model=TrackForecastResponse, status_code=status.HTTP_200_OK)
def forecast_cyclone_positions(request: TrackForecastRequest) -> TrackForecastResponse:
    """
    Predicts cyclone trajectory positions for +24h, +48h, and +72h horizons
    and estimates coastal landfall arrival window and intersection coordinates.
    Requires at least 2 chronological past track observations.
    Executed in standard synchronous threadpool worker to avoid blocking ASGI event loop.
    """
    t0 = time.perf_counter()
    logger.info(
        "Initiating track forecast: %d observations received, requested model_type='%s'",
        len(request.observations),
        request.model_type or "motion_vector"
    )

    if len(request.observations) < 2:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="At least 2 chronological observations are required to estimate velocity and trajectory."
        )

    try:
        raw_fixes = [obs.model_dump() for obs in request.observations]
        result = forecast_cyclone_track(
            recent_fixes=raw_fixes,
            model_type=request.model_type or "motion_vector"
        )
        elapsed_ms = (time.perf_counter() - t0) * 1000.0
        logger.info(
            "Track forecast successfully produced %d forecast points in %.2f ms (landfall status: %s)",
            len(result.get("forecast_points", [])),
            elapsed_ms,
            result.get("landfall_assessment", {}).get("status", "unknown")
        )
        return TrackForecastResponse(**result)

    except ValueError as val_err:
        logger.warning("Validation error in track forecast request: %s", val_err)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(val_err)
        )
    except Exception as e:
        logger.error("Internal error processing track forecast: %s", e, exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error executing track forecast: {str(e)}"
        )


@router.get("/evaluation", status_code=status.HTTP_200_OK)
def get_forecast_evaluation() -> Dict[str, Any]:
    """
    Returns actual geodesic (Haversine) evaluation metrics on held-out test storms
    for the 24h, 48h, and 72h forecast horizons across Persistence, Motion Vector,
    and Track GRU sequence models.
    """
    if not REPORT_PATH.exists():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Track forecast evaluation report not found. Please run the evaluation pipeline first."
        )

    try:
        with open(REPORT_PATH, "r", encoding="utf-8") as f:
            data = json.load(f)
        return data
    except Exception as e:
        logger.error("Failed to read evaluation report: %s", e, exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to read evaluation report: {str(e)}"
        )

