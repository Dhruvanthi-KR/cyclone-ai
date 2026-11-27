"""
Pydantic Schemas for AI/ML Inference Endpoints
SIH26070: Cyclone AI - Task 3
"""

from typing import Optional, Dict, Any
from pydantic import BaseModel, Field


class WindPredictionRequest(BaseModel):
    latitude: float = Field(..., ge=-90.0, le=90.0, description="Latitude coordinate (°N)")
    longitude: float = Field(..., ge=-180.0, le=180.0, description="Longitude coordinate (°E)")
    central_pressure_hpa: float = Field(..., ge=800.0, le=1050.0, description="Central atmospheric pressure in hPa/mb")
    dist2land_km: float = Field(default=100.0, ge=0.0, description="Distance to nearest coastline in km")
    season: int = Field(default=2024, ge=1842, le=2100, description="Season year")
    month: int = Field(default=5, ge=1, le=12, description="Month of observation (1-12)")
    subbasin: Optional[str] = Field(default="BB", description="Subbasin ('BB' for Bay of Bengal, 'AS' for Arabian Sea)")


class WindPredictionResponse(BaseModel):
    status: str
    estimated_wind_speed_knots: float
    estimated_wind_speed_kmh: float
    estimated_wind_speed_ms: float
    estimated_imd_category: str
    estimated_saffir_simpson_category: str
    model_used: str
    model_test_mae_knots: Optional[float] = None
    disclaimer: str


class ImagePredictionResponse(BaseModel):
    status: str
    message: Optional[str] = None
    image_name: Optional[str] = None
    predicted_class: Optional[str] = None
    confidence: Optional[float] = None
    confidence_percent: Optional[float] = None
    probabilities: Optional[Dict[str, float]] = None
    model_architecture: Optional[str] = None
    disclaimer: str

