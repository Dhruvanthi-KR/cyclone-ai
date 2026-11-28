"""
Pydantic Schemas for Cyclone Track Forecasting and Landfall Estimation
SIH26070: Cyclone AI - Task 4
"""

from typing import List, Optional, Dict, Any
from pydantic import BaseModel, Field


class TrackObservation(BaseModel):
    latitude: float = Field(..., ge=-90.0, le=90.0, description="Observed latitude (°N)")
    longitude: float = Field(..., ge=-180.0, le=180.0, description="Observed longitude (°E)")
    iso_time: str = Field(..., description="Observation timestamp in ISO 8601 UTC format")
    wind_speed_knots: Optional[float] = Field(default=None, ge=0.0, description="Observed wind speed (knots)")
    central_pressure_hpa: Optional[float] = Field(default=None, ge=800.0, le=1050.0, description="Central pressure (hPa)")
    dist2land_km: Optional[float] = Field(default=None, ge=0.0, description="Distance to coast (km)")


class TrackForecastRequest(BaseModel):
    observations: List[TrackObservation] = Field(
        ...,
        min_length=2,
        max_length=50,
        description="Chronological list of past track fixes (minimum 2 points required)"
    )
    model_type: Optional[str] = Field(
        default="motion_vector",
        description="Forecasting model to use: 'motion_vector' (physics-guided), 'track_gru' (deep neural network), 'ensemble' (hybrid physics+GRU), or 'persistence'"
    )


class ForecastPoint(BaseModel):
    lead_hours: int
    forecast_time: str
    latitude: float
    longitude: float
    point_type: str
    uncertainty_radius_km: Optional[float] = None
    wind_speed_knots: Optional[float] = None
    wind_speed_kmh: Optional[float] = None
    central_pressure_hpa: Optional[float] = None
    imd_category: Optional[str] = None
    movement_direction_deg: Optional[float] = None
    translation_speed_kmh: Optional[float] = None


class LandfallAssessment(BaseModel):
    status: str
    landfall_expected: bool
    estimated_arrival_hours: Optional[float] = None
    arrival_window: Optional[str] = None
    estimated_coordinates: Optional[Dict[str, float]] = None
    coastal_sector: Optional[str] = None
    all_intersections_count: Optional[int] = None
    closest_approach_lead_hours: Optional[int] = None
    message: Optional[str] = None
    disclaimer: str


class TrackForecastResponse(BaseModel):
    status: str
    current_fix: Dict[str, Any]
    forecasting_model: str
    horizons_supported: List[int]
    forecast_points: List[ForecastPoint]
    landfall_assessment: LandfallAssessment
    disclaimer: str

