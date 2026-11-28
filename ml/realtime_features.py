"""
Real-Time Feature Engineering & Harmonization Pipeline
Cyclone AI 2.0 - SIH26070

Ensures mathematical and physical compatibility between historical NOAA IBTrACS best-track
features and real-time live meteorological observations (Open-Meteo, GFS, station sensors).

Features Handled:
- Latitude, Longitude, Subbasin (BB, AS, MM, NI)
- Surface/Central Pressure (hPa)
- Pressure Tendency Delta_P (hPa / 3h or 6h)
- 10m Wind Speed (knots, km/h)
- Wind Tendency Delta_V (knots / 3h or 6h)
- Translation Speed (km/h) and Movement Direction / Heading (degrees)
- Relative Humidity (%)
- Surface Air Temperature (C) and SST Proxy (C)
- Geodesic Distance to Land / Coast (km)
- Temporal Cycles (Month, Day of Year, Season)
"""

import math
from datetime import datetime, timezone
from typing import Dict, List, Optional, Any, Tuple
import numpy as np
import pandas as pd

from ml.geo_utils import (
    haversine_distance_km,
    initial_bearing_degrees,
    normalize_longitude,
    longitude_diff
)
from ml.landfall import COASTLINE_SECTORS


def compute_distance_to_nearest_coast(lat: float, lon: float) -> float:
    """
    Computes approximate geodesic distance in kilometers to the nearest
    North Indian Ocean coastal polyline sector.
    """
    min_dist = float("inf")
    for sector in COASTLINE_SECTORS:
        coords = sector["coords"]
        for c_lat, c_lon in coords:
            d = haversine_distance_km(lat, lon, c_lat, c_lon)
            if d < min_dist:
                min_dist = d
    return round(min_dist, 1)


def determine_subbasin(lat: float, lon: float) -> str:
    """
    Determines subbasin code based on North Indian Ocean geography:
    BB = Bay of Bengal (east of ~77.5°E to ~100°E)
    AS = Arabian Sea (west of ~77.5°E to ~50°E)
    MM = Myanmar / Andaman coastal region (east of ~93°E, lat 10-22°N)
    NI = North Indian Ocean General
    """
    if lon > 93.0 and 10.0 <= lat <= 22.0:
        return "MM"
    elif lon >= 77.5:
        return "BB"
    elif lon < 77.5 and lon >= 50.0:
        return "AS"
    else:
        return "NI"


def extract_cyclone_genesis_features(raw_record: Dict[str, Any]) -> Dict[str, float]:
    """
    Transforms raw synoptic/station observations into standardized feature vector
    for Cyclone Genesis / Formation Classifier (Model A).
    """
    lat = float(raw_record.get("latitude", 15.0))
    lon = normalize_longitude(float(raw_record.get("longitude", 85.0)))
    subbasin = raw_record.get("subbasin") or determine_subbasin(lat, lon)

    # Core synoptic variables
    pressure = float(raw_record.get("surface_pressure_hpa") or raw_record.get("central_pressure_hpa") or 1008.0)
    pressure_tendency_3h = float(raw_record.get("pressure_tendency_3h_hpa") or raw_record.get("pressure_tendency") or 0.0)
    
    raw_wind_kts = raw_record.get("wind_speed_knots")
    raw_wind_kmh = raw_record.get("wind_speed_kmh")
    wind_is_missing = 1.0 if (raw_wind_kts is None or pd.isna(raw_wind_kts)) and (raw_wind_kmh is None or pd.isna(raw_wind_kmh)) else 0.0

    if wind_is_missing == 0.0:
        wind_kts = float(raw_wind_kts) if raw_wind_kts is not None and not pd.isna(raw_wind_kts) else float(raw_wind_kmh) / 1.852
    else:
        wind_kts = 25.0

    wind_gusts_kmh = float(raw_record.get("wind_gusts_kmh") or (wind_kts * 1.852 * 1.3))
    humidity_pct = float(raw_record.get("relative_humidity_pct") or 80.0)
    temp_c = float(raw_record.get("temperature_c") or 28.0)
    sst_proxy = float(raw_record.get("sea_surface_temp_proxy_c") or raw_record.get("sst_c") or (temp_c - 0.5))

    # Distance to land
    dist2land = raw_record.get("dist2land_km")
    if dist2land is None:
        dist2land = compute_distance_to_nearest_coast(lat, lon)
    else:
        dist2land = float(dist2land)

    # Temporal features
    dt_str = raw_record.get("timestamp_utc") or raw_record.get("iso_time") or datetime.now(timezone.utc).isoformat()
    try:
        dt = pd.to_datetime(dt_str, utc=True)
        month = dt.month
        day_of_year = dt.dayofyear
        season = dt.year
    except Exception:
        month = 5
        day_of_year = 135
        season = 2024

    # Trigonometric cyclical seasonal encoding
    month_sin = math.sin(2.0 * math.pi * month / 12.0)
    month_cos = math.cos(2.0 * math.pi * month / 12.0)

    # Subbasin one-hot encoding
    is_bb = 1.0 if subbasin == "BB" else 0.0
    is_as = 1.0 if subbasin == "AS" else 0.0
    is_mm = 1.0 if subbasin == "MM" else 0.0

    # Coriolis parameter f = 2 * omega * sin(phi)
    # Omega = 7.2921e-5 rad/s. Multiply by 10^4 for numerical scaling
    coriolis_param = 2.0 * 7.2921e-5 * math.sin(math.radians(max(0.0, lat))) * 1e4

    # Pressure depression below standard tropical sea-level pressure (1010 hPa)
    pressure_deficit = max(0.0, 1010.0 - pressure)

    return {
        "latitude": lat,
        "longitude": lon,
        "central_pressure_hpa": pressure,
        "pressure_deficit": pressure_deficit,
        "pressure_tendency_3h_hpa": pressure_tendency_3h,
        "wind_speed_knots": wind_kts,
        "wind_gusts_kmh": wind_gusts_kmh,
        "dist2land_km": dist2land,
        "relative_humidity_pct": humidity_pct,
        "temperature_c": temp_c,
        "sst_proxy_c": sst_proxy,
        "coriolis_param": coriolis_param,
        "month": float(month),
        "month_sin": month_sin,
        "month_cos": month_cos,
        "day_of_year": float(day_of_year),
        "season": float(season),
        "subbasin_BB": is_bb,
        "subbasin_AS": is_as,
        "subbasin_MM": is_mm,
        "wind_is_missing": wind_is_missing
    }


def extract_multi_lead_intensity_features(
    history: List[Dict[str, Any]]
) -> Dict[str, float]:
    """
    Extracts lagged, kinematic, and spatial features from recent fixes
    for Multi-Lead Intensity Forecasting (Model B).
    """
    if not history:
        raise ValueError("Cannot extract intensity features from empty history.")

    curr = history[-1]
    lat = float(curr["latitude"])
    lon = normalize_longitude(float(curr["longitude"]))
    wind_now = float(curr.get("wind_speed_knots", 35.0))
    pres_now = float(curr.get("central_pressure_hpa", 1000.0))
    dist_now = float(curr.get("dist2land_km", compute_distance_to_nearest_coast(lat, lon)))
    subbasin = curr.get("subbasin") or determine_subbasin(lat, lon)

    # Compute translation speed and heading if at least 2 points available
    if len(history) >= 2:
        prev = history[-2]
        d_km = haversine_distance_km(prev["latitude"], prev["longitude"], lat, lon)
        # Calculate time step dt
        t_curr = pd.to_datetime(curr.get("iso_time") or curr.get("timestamp_utc"), utc=True)
        t_prev = pd.to_datetime(prev.get("iso_time") or prev.get("timestamp_utc"), utc=True)
        dt_hrs = max(0.5, (t_curr - t_prev).total_seconds() / 3600.0)
        
        translation_speed_kmh = round(d_km / dt_hrs, 1)
        heading_deg = round(initial_bearing_degrees(prev["latitude"], prev["longitude"], lat, lon), 1)

        # Intensification rate: delta wind and delta pressure per 6h equivalent
        rate_scale = 6.0 / dt_hrs
        wind_prev = float(prev.get("wind_speed_knots", wind_now))
        pres_prev = float(prev.get("central_pressure_hpa", pres_now))
        d_wind_6h = (wind_now - wind_prev) * rate_scale
        d_pres_6h = (pres_now - pres_prev) * rate_scale
    else:
        translation_speed_kmh = 15.0
        heading_deg = 315.0  # Common NW heading in NIO
        d_wind_6h = 0.0
        d_pres_6h = 0.0

    # Temporal
    t_dt = pd.to_datetime(curr.get("iso_time") or curr.get("timestamp_utc"), utc=True) if curr.get("iso_time") or curr.get("timestamp_utc") else datetime.now(timezone.utc)
    month = t_dt.month
    day_of_year = t_dt.dayofyear
    season = t_dt.year

    return {
        "latitude": lat,
        "longitude": lon,
        "current_wind_speed_knots": wind_now,
        "current_central_pressure_hpa": pres_now,
        "pressure_deficit": max(0.0, 1010.0 - pres_now),
        "dist2land_km": dist_now,
        "translation_speed_kmh": translation_speed_kmh,
        "heading_degrees": heading_deg,
        "wind_rate_6h_knots": round(d_wind_6h, 2),
        "pressure_rate_6h_hpa": round(d_pres_6h, 2),
        "month": float(month),
        "day_of_year": float(day_of_year),
        "season": float(season),
        "subbasin_BB": 1.0 if subbasin == "BB" else 0.0,
        "subbasin_AS": 1.0 if subbasin == "AS" else 0.0,
        "subbasin_MM": 1.0 if subbasin == "MM" else 0.0
    }
