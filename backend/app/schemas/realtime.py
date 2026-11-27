"""
Pydantic Schemas for Real-Time Meteorological & AI 2.0 Endpoints
Cyclone AI 2.0 - SIH26070
"""

from typing import List, Optional, Dict, Any
from pydantic import BaseModel, Field


class GenesisDetectionRequest(BaseModel):
    latitude: float = Field(..., ge=-90.0, le=90.0, description="Latitude (°N)")
    longitude: float = Field(..., ge=-180.0, le=180.0, description="Longitude (°E)")
    surface_pressure_hpa: Optional[float] = Field(default=1005.0, ge=850.0, le=1050.0, description="Surface/central pressure (hPa)")
    pressure_tendency_3h_hpa: Optional[float] = Field(default=-1.2, description="3-hour pressure tendency (hPa)")
    wind_speed_knots: Optional[float] = Field(default=28.0, ge=0.0, description="10m sustained wind speed (knots)")
    wind_gusts_kmh: Optional[float] = Field(default=60.0, ge=0.0, description="Peak wind gusts (km/h)")
    relative_humidity_pct: Optional[float] = Field(default=85.0, ge=0.0, le=100.0, description="Relative humidity (%)")
    temperature_c: Optional[float] = Field(default=28.5, description="Surface air temperature (°C)")
    dist2land_km: Optional[float] = Field(default=220.0, ge=0.0, description="Distance to coast (km)")
    iso_time: Optional[str] = Field(default=None, description="Observation ISO timestamp")
    subbasin: Optional[str] = Field(default=None, description="Subbasin ('BB', 'AS', 'MM')")


class GenesisDetectionResponse(BaseModel):
    status: str
    genesis_probability: float
    genesis_probability_pct: float
    risk_level: str
    model_name: str
    target_window: str
    input_coordinates: Dict[str, float]
    input_synoptic_features: Dict[str, Any]
    primary_risk_factors: List[str]
    disclaimer: str


class ActiveSystem(BaseModel):
    system_id: str
    name: str
    type: str
    basin: str
    subbasin: str
    latitude: float
    longitude: float
    central_pressure_hpa: float
    wind_speed_knots: float
    wind_speed_kmh: float
    imd_category: str
    distance_to_nearest_coast_km: float
    nearest_coastal_region: str
    genesis_probability_pct: float
    status: str
    last_updated_utc: str


class ActiveCyclonesResponse(BaseModel):
    status: str
    query_timestamp_utc: str
    active_systems_count: int
    basin_state: str
    is_official_active_cyclone_present: bool = False
    official_message: str = "No officially confirmed active cyclone currently available in the monitored region."
    official_bulletin_url: str = "https://rsmcnewdelhi.imd.gov.in"
    rsmc_outlook_summary: Optional[str] = None
    active_cyclone_detail: Optional[Dict[str, Any]] = None
    developing_disturbances_count: int = 0
    developing_disturbances: List[ActiveSystem] = []
    active_systems: List[ActiveSystem]
    freshness: Optional[Dict[str, Any]] = None
    disclaimer: str


class CoastalRiskCard(BaseModel):
    state_id: str
    state_name: str
    sector_name: str
    reference_station_name: str
    reference_latitude: float
    reference_longitude: float
    current_cyclone_distance_km: float
    forecast_proximity_km: float
    current_wind_speed_kmh: float
    current_wind_speed_knots: float
    expected_max_wind_kmh: float
    expected_max_wind_knots: float
    expected_max_gust_kmh: float
    estimated_arrival_window: str
    official_imd_warning_level: str
    official_imd_warning_color: str
    official_imd_advisory: str
    ai_experimental_risk_level: str
    ai_experimental_risk_score_pct: float
    ai_risk_rationale: List[str]
    disclaimer: str


class CoastalRisksResponse(BaseModel):
    status: str
    query_timestamp_utc: str
    storm_id: Optional[str] = None
    storm_name: Optional[str] = None
    is_active_system: bool
    basin_state: str
    coastal_cards: List[CoastalRiskCard]
    disclaimer: str


class SituationReportResponse(BaseModel):
    status: str
    query_timestamp_utc: str
    is_active_cyclone: bool
    storm_id: Optional[str] = None
    storm_name: str
    classification: str
    current_location: Optional[Dict[str, Any]] = None
    sustained_wind_speed_knots: float
    sustained_wind_speed_kmh: float
    central_pressure_hpa: float
    movement_direction: Dict[str, Any]
    movement_speed_kmh: float
    movement_speed_knots: float
    latest_observation_utc: str
    predicted_track_summary: List[Dict[str, Any]]
    potentially_affected_coastal_regions: List[str]
    official_bulletin: Dict[str, Any]
    bulletin_publication_utc: str
    bulletin_publication_ist: str
    structured_synoptic_summary: str
    official_bulletin_url: str
    is_historical_replay: bool = False
    disclaimer: str

