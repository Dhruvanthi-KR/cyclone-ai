"""
Geodesic & Spherical Trigonometry Utilities
SIH26070: Cyclone AI - Task 4

Provides accurate spherical distance (Haversine), initial compass bearing,
destination point projection, and longitude wraparound handling for tropical
cyclone track forecasting.
"""

import math
from typing import Tuple, List

EARTH_RADIUS_KM = 6371.0


def normalize_longitude(lon: float) -> float:
    """Normalizes longitude to the range [-180, 180)."""
    return ((float(lon) + 180.0) % 360.0) - 180.0


def longitude_diff(lon2: float, lon1: float) -> float:
    """Computes wraparound-safe difference (lon2 - lon1) in degrees [-180, 180]."""
    return normalize_longitude(lon2 - lon1)


def haversine_distance_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """
    Computes great-circle distance in kilometers between two latitude/longitude
    coordinates using the Haversine formula.
    """
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(longitude_diff(lon2, lon1))

    a = math.sin(dphi / 2.0) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2.0) ** 2
    a = min(1.0, max(0.0, a))  # Clamp to handle numerical float precision
    c = 2.0 * math.atan2(math.sqrt(a), math.sqrt(1.0 - a))
    return EARTH_RADIUS_KM * c


def initial_bearing_degrees(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """
    Computes initial compass bearing from (lat1, lon1) to (lat2, lon2) in degrees [0, 360).
    0 = North, 90 = East, 180 = South, 270 = West.
    """
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    dlambda = math.radians(longitude_diff(lon2, lon1))

    y = math.sin(dlambda) * math.cos(phi2)
    x = math.cos(phi1) * math.sin(phi2) - math.sin(phi1) * math.cos(phi2) * math.cos(dlambda)

    bearing_rad = math.atan2(y, x)
    bearing_deg = (math.degrees(bearing_rad) + 360.0) % 360.0
    return bearing_deg


def destination_point(lat: float, lon: float, bearing_deg: float, distance_km: float) -> Tuple[float, float]:
    """
    Calculates the destination coordinate (latitude, longitude) given an initial
    point, bearing in degrees, and distance in kilometers along a great circle.
    """
    phi1 = math.radians(lat)
    lambda1 = math.radians(lon)
    theta = math.radians(bearing_deg)
    delta = distance_km / EARTH_RADIUS_KM

    sin_phi2 = math.sin(phi1) * math.cos(delta) + math.cos(phi1) * math.sin(delta) * math.cos(theta)
    phi2 = math.asin(max(-1.0, min(1.0, sin_phi2)))

    y = math.sin(theta) * math.sin(delta) * math.cos(phi1)
    x = math.cos(delta) - math.sin(phi1) * math.sin(phi2)
    lambda2 = lambda1 + math.atan2(y, x)

    dest_lat = math.degrees(phi2)
    dest_lon = normalize_longitude(math.degrees(lambda2))
    return round(dest_lat, 2), round(dest_lon, 2)

