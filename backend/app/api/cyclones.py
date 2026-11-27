"""
API Routes for Historical Cyclone Datasets & Explorer
SIH26070: Cyclone AI - Task 5
"""

from typing import Optional
from fastapi import APIRouter, HTTPException, Query, status

from app.schemas.cyclone import (
    CycloneListResponse,
    CycloneDetailResponse,
    CycloneDatasetSummaryResponse
)
from app.services.cyclone_service import (
    get_dataset_summary,
    search_cyclones,
    get_cyclone_track
)

router = APIRouter(prefix="/cyclones", tags=["Cyclones"])


@router.get(
    "/summary",
    response_model=CycloneDatasetSummaryResponse,
    summary="Get Historical Dataset Summary & Coverage"
)
async def get_dataset_summary_endpoint():
    """
    Returns authentic dataset statistics, year coverage, record counts, and subbasin distributions
    from NOAA IBTrACS and IMD processed archives.
    """
    summary = get_dataset_summary()
    return summary


@router.get(
    "/list",
    response_model=CycloneListResponse,
    summary="Search & Filter Historical Cyclones"
)
async def list_cyclones_endpoint(
    q: Optional[str] = Query(None, description="Search term (storm name or ID, e.g. 'Fani', 'Amphan')"),
    year: Optional[int] = Query(None, ge=1842, le=2100, description="Filter by season year"),
    basin: Optional[str] = Query(None, description="Filter by subbasin ('BB' for Bay of Bengal, 'AS' for Arabian Sea)"),
    limit: int = Query(50, ge=1, le=500, description="Maximum number of storms to return")
):
    """
    Returns real historical cyclones with their peak intensity, season, and track point counts.
    """
    return search_cyclones(q=q, year=year, basin=basin, limit=limit)


@router.get(
    "/{storm_id}/track",
    response_model=CycloneDetailResponse,
    summary="Get Detailed Chronological Track for a Cyclone"
)
async def get_cyclone_track_endpoint(
    storm_id: str
):
    """
    Returns real coordinates, timestamps, wind speeds, pressures, and IMD categories
    for all recorded fixes of the requested storm.
    """
    track = get_cyclone_track(storm_id)
    if track is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Cyclone with storm_id '{storm_id}' was not found in the processed historical database."
        )
    return track

