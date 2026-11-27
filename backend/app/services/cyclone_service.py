"""
Cyclone Data Service
Provides fast queries over processed historical best-track datasets.
SIH26070: Cyclone AI - Task 5
"""

import json
from pathlib import Path
from typing import Optional, List, Dict, Any
import pandas as pd

# Paths
BASE_DIR = Path(__file__).resolve().parent.parent.parent.parent
PROCESSED_DIR = BASE_DIR / "datasets" / "processed"
METADATA_PATH = PROCESSED_DIR / "cyclone_summary_metadata.json"
MODERN_CSV_PATH = PROCESSED_DIR / "cyclones_modern_satellite_era.csv"

# In-memory caches
_CACHED_DF: Optional[pd.DataFrame] = None
_CACHED_SUMMARIES: Optional[List[Dict[str, Any]]] = None
_CACHED_METADATA: Optional[Dict[str, Any]] = None

SUBBASIN_NAMES = {
    "BB": "Bay of Bengal",
    "AS": "Arabian Sea",
    "MM": "Myanmar / Coastal",
    "NI": "North Indian Ocean"
}


def _load_dataset() -> pd.DataFrame:
    global _CACHED_DF
    if _CACHED_DF is None:
        if not MODERN_CSV_PATH.exists():
            raise FileNotFoundError(f"Processed dataset not found at {MODERN_CSV_PATH}")
        df = pd.read_csv(MODERN_CSV_PATH, low_memory=False)
        df["iso_time"] = df["iso_time"].astype(str)
        _CACHED_DF = df
    return _CACHED_DF


def _build_storm_summaries(df: pd.DataFrame) -> List[Dict[str, Any]]:
    global _CACHED_SUMMARIES
    if _CACHED_SUMMARIES is not None:
        return _CACHED_SUMMARIES

    summaries = []
    # Group by storm_id
    grouped = df.groupby("storm_id", sort=False)
    for storm_id, group in grouped:
        first_row = group.iloc[0]
        storm_name = str(first_row.get("storm_name", "UNNAMED"))
        season = int(first_row.get("season", 0))
        subbasin = str(first_row.get("subbasin", "NI"))
        
        # Max wind
        valid_winds = group["wind_speed_knots"].dropna()
        max_wind_kts = float(valid_winds.max()) if not valid_winds.empty else None
        
        valid_wind_kmh = group["wind_speed_kmh"].dropna()
        max_wind_kmh = float(valid_wind_kmh.max()) if not valid_wind_kmh.empty else None
        
        # Min pressure
        valid_press = group["central_pressure_hpa"].dropna()
        min_press = float(valid_press.min()) if not valid_press.empty else None
        
        # Peak IMD category (find the row with max wind or last non-null)
        valid_cats = group["imd_category"].dropna()
        peak_cat = str(valid_cats.iloc[-1]) if not valid_cats.empty else None
        if not valid_winds.empty:
            max_idx = valid_winds.idxmax()
            cat_at_max = group.loc[max_idx, "imd_category"]
            if pd.notna(cat_at_max):
                peak_cat = str(cat_at_max)
                
        times = group["iso_time"].tolist()
        start_time = times[0] if times else ""
        end_time = times[-1] if times else ""

        summaries.append({
            "storm_id": str(storm_id),
            "storm_name": storm_name,
            "season": season,
            "subbasin": subbasin,
            "subbasin_name": SUBBASIN_NAMES.get(subbasin, subbasin),
            "track_points_count": len(group),
            "start_time": start_time,
            "end_time": end_time,
            "max_wind_speed_knots": max_wind_kts,
            "max_wind_speed_kmh": max_wind_kmh,
            "min_central_pressure_hpa": min_press,
            "peak_imd_category": peak_cat
        })

    # Sort descending by season, then storm_id
    summaries.sort(key=lambda s: (s["season"], s["start_time"]), reverse=True)
    _CACHED_SUMMARIES = summaries
    return _CACHED_SUMMARIES


def get_dataset_summary() -> Dict[str, Any]:
    global _CACHED_METADATA
    if _CACHED_METADATA is None:
        if METADATA_PATH.exists():
            with open(METADATA_PATH, "r", encoding="utf-8") as f:
                _CACHED_METADATA = json.load(f)
        else:
            _CACHED_METADATA = {
                "dataset_name": "Cyclone AI - North Indian Ocean Best Tracks",
                "problem_statement": "SIH26070",
                "source_authority": "NOAA NCEI IBTrACS v04r01 / RSMC New Delhi IMD",
                "source_version": "v04r01",
                "regional_specialized_center": "RSMC New Delhi / IMD",
                "basin": "North Indian Ocean (NI)",
                "subbasins": SUBBASIN_NAMES,
                "modern_satellite_era_statistics": {},
                "full_dataset_statistics": {}
            }
    return _CACHED_METADATA


def search_cyclones(
    q: Optional[str] = None,
    year: Optional[int] = None,
    basin: Optional[str] = None,
    limit: int = 50
) -> Dict[str, Any]:
    df = _load_dataset()
    all_summaries = _build_storm_summaries(df)

    filtered = all_summaries
    if q:
        query_lower = q.strip().lower()
        filtered = [
            s for s in filtered
            if query_lower in s["storm_name"].lower() or query_lower in s["storm_id"].lower()
        ]

    if year is not None:
        filtered = [s for s in filtered if s["season"] == year]

    if basin:
        basin_upper = basin.strip().upper()
        filtered = [s for s in filtered if s["subbasin"] == basin_upper]

    total_matches = len(filtered)
    results = filtered[:limit]

    return {
        "total": total_matches,
        "count": len(results),
        "cyclones": results
    }


def get_cyclone_track(storm_id: str) -> Optional[Dict[str, Any]]:
    df = _load_dataset()
    storm_rows = df[df["storm_id"] == storm_id]
    if storm_rows.empty:
        return None

    first_row = storm_rows.iloc[0]
    subbasin = str(first_row.get("subbasin", "NI"))
    
    # Compute summary aggregates
    valid_winds = storm_rows["wind_speed_knots"].dropna()
    max_wind_kts = float(valid_winds.max()) if not valid_winds.empty else None
    
    valid_wind_kmh = storm_rows["wind_speed_kmh"].dropna()
    max_wind_kmh = float(valid_wind_kmh.max()) if not valid_wind_kmh.empty else None
    
    valid_press = storm_rows["central_pressure_hpa"].dropna()
    min_press = float(valid_press.min()) if not valid_press.empty else None
    
    valid_cats = storm_rows["imd_category"].dropna()
    peak_cat = str(valid_cats.iloc[-1]) if not valid_cats.empty else None
    if not valid_winds.empty:
        max_idx = valid_winds.idxmax()
        cat_at_max = storm_rows.loc[max_idx, "imd_category"]
        if pd.notna(cat_at_max):
            peak_cat = str(cat_at_max)

    track_points = []
    for _, row in storm_rows.iterrows():
        lat = float(row["latitude"])
        lon = float(row["longitude"])
        iso_time = str(row["iso_time"])
        
        w_kts = float(row["wind_speed_knots"]) if pd.notna(row["wind_speed_knots"]) else None
        w_kmh = float(row["wind_speed_kmh"]) if pd.notna(row["wind_speed_kmh"]) else None
        press = float(row["central_pressure_hpa"]) if pd.notna(row["central_pressure_hpa"]) else None
        dist = float(row["dist2land_km"]) if pd.notna(row["dist2land_km"]) else None
        cat = str(row["imd_category"]) if pd.notna(row["imd_category"]) else None
        nat = str(row["nature"]) if pd.notna(row["nature"]) else None

        track_points.append({
            "iso_time": iso_time,
            "latitude": lat,
            "longitude": lon,
            "wind_speed_knots": w_kts,
            "wind_speed_kmh": w_kmh,
            "central_pressure_hpa": press,
            "dist2land_km": dist,
            "imd_category": cat,
            "nature": nat
        })

    times = [p["iso_time"] for p in track_points]
    return {
        "storm_id": str(storm_id),
        "storm_name": str(first_row.get("storm_name", "UNNAMED")),
        "season": int(first_row.get("season", 0)),
        "subbasin": subbasin,
        "subbasin_name": SUBBASIN_NAMES.get(subbasin, subbasin),
        "start_time": times[0] if times else "",
        "end_time": times[-1] if times else "",
        "max_wind_speed_knots": max_wind_kts,
        "max_wind_speed_kmh": max_wind_kmh,
        "min_central_pressure_hpa": min_press,
        "peak_imd_category": peak_cat,
        "track_points_count": len(track_points),
        "track_points": track_points
    }

