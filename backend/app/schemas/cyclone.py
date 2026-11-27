"""
Pydantic Schemas for Historical Cyclone Data & Explorer Endpoints
SIH26070: Cyclone AI - Task 5
"""

from typing import List, Optional, Dict, Any
from pydantic import BaseModel, Field


class CycloneListItem(BaseModel):
    storm_id: str
    storm_name: str
    season: int
    subbasin: str
    subbasin_name: str
    track_points_count: int
    start_time: str
    end_time: str
    max_wind_speed_knots: Optional[float] = None
    max_wind_speed_kmh: Optional[float] = None
    min_central_pressure_hpa: Optional[float] = None
    peak_imd_category: Optional[str] = None


class CycloneListResponse(BaseModel):
    total: int
    count: int
    cyclones: List[CycloneListItem]


class HistoricalTrackPoint(BaseModel):
    iso_time: str
    latitude: float
    longitude: float
    wind_speed_knots: Optional[float] = None
    wind_speed_kmh: Optional[float] = None
    central_pressure_hpa: Optional[float] = None
    dist2land_km: Optional[float] = None
    imd_category: Optional[str] = None
    nature: Optional[str] = None


class CycloneDetailResponse(BaseModel):
    storm_id: str
    storm_name: str
    season: int
    subbasin: str
    subbasin_name: str
    start_time: str
    end_time: str
    max_wind_speed_knots: Optional[float] = None
    max_wind_speed_kmh: Optional[float] = None
    min_central_pressure_hpa: Optional[float] = None
    peak_imd_category: Optional[str] = None
    track_points_count: int
    track_points: List[HistoricalTrackPoint]


class CycloneDatasetSummaryResponse(BaseModel):
    dataset_name: str
    problem_statement: str
    source_authority: str
    source_version: str
    regional_specialized_center: str
    basin: str
    subbasins: Dict[str, str]
    modern_satellite_era_statistics: Dict[str, Any]
    full_dataset_statistics: Dict[str, Any]

