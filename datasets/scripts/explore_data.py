"""
Cyclone AI - Historical Dataset Exploration Script
SIH26070: Task 2

Analyzes and reports actual records, missing value distributions,
available years, unique cyclone identifiers, intensity tiers,
and subbasin statistics for North Indian Ocean cyclones.
"""

import sys
from pathlib import Path
import pandas as pd
import numpy as np

BASE_DIR = Path(__file__).resolve().parent.parent
PROCESSED_DIR = BASE_DIR / "processed"
ALL_CSV = PROCESSED_DIR / "cyclones_north_indian_ocean.csv"
MODERN_CSV = PROCESSED_DIR / "cyclones_modern_satellite_era.csv"


def explore_dataset(csv_path: Path = MODERN_CSV):
    """
    Performs comprehensive statistical exploration on the processed cyclone track dataset.
    """
    csv_path = Path(csv_path)
    if not csv_path.exists():
        print(f"Error: Dataset not found at {csv_path}. Run parse_tracks.py first.")
        return

    print("=" * 80)
    print(f"CYCLONE AI: DATA EXPLORATION REPORT (SIH26070)")
    print(f"Target File: {csv_path.name}")
    print(f"File Size: {csv_path.stat().st_size / (1024 * 1024):.2f} MB")
    print("=" * 80)

    df = pd.read_csv(csv_path, low_memory=False)

    # 1. Basic Dimensions
    total_records = len(df)
    total_cols = len(df.columns)
    unique_cyclones = df["storm_id"].nunique()
    start_year = df["season"].min()
    end_year = df["season"].max()

    print("\n1. SUMMARY METRICS:")
    print(f"   * Total Track Records: {total_records:,}")
    print(f"   * Total Columns: {total_cols}")
    print(f"   * Unique Cyclone IDs (SID): {unique_cyclones:,}")
    print(f"   * Temporal Range: {start_year} to {end_year} ({end_year - start_year + 1} seasons)")

    # 2. Subbasin Breakdown
    print("\n2. SUBBASIN DISTRIBUTION:")
    subbasin_counts = df["subbasin"].value_counts(dropna=False)
    subbasin_names = {
        "BB": "Bay of Bengal",
        "AS": "Arabian Sea",
        "MM": "Myanmar / Overland",
        np.nan: "Open Ocean / Unassigned"
    }
    for sub, count in subbasin_counts.items():
        name = subbasin_names.get(sub, str(sub))
        pct = (count / total_records) * 100
        print(f"   * {sub} ({name}): {count:,} records ({pct:.1f}%)")

    # 3. Missing Value Analysis
    print("\n3. MISSING VALUE AUDIT:")
    print(f"   {'Field Name':<25} | {'Missing Count':<14} | {'Missing %':<10} | {'Valid Records'}")
    print("   " + "-" * 70)
    for col in df.columns:
        missing = df[col].isna().sum()
        pct = (missing / total_records) * 100
        valid = total_records - missing
        print(f"   {col:<25} | {missing:<14,} | {pct:<9.2f}% | {valid:,}")

    # 4. IMD Cyclone Classification Distribution
    print("\n4. IMD INTENSITY CATEGORIES:")
    if "imd_category" in df.columns:
        cat_counts = df["imd_category"].value_counts(dropna=False)
        for cat, cnt in cat_counts.items():
            pct = (cnt / total_records) * 100
            print(f"   * {cat:<35}: {cnt:>6,} ({pct:>5.1f}%)")

    # 5. Top Famous North Indian Ocean Cyclones Present
    print("\n5. NOTABLE NORTH INDIAN OCEAN CYCLONES IN DATASET:")
    named_cyclones = df[df["storm_name"] != "UNNAMED"].groupby("storm_id").agg({
        "storm_name": "first",
        "season": "first",
        "wind_speed_knots": "max",
        "central_pressure_hpa": "min",
        "imd_category": lambda x: x.iloc[0] if len(x) else ""
    }).reset_index()

    top_storms = named_cyclones.sort_values(by="wind_speed_knots", ascending=False).head(10)
    print(f"   {'Storm Name':<15} | {'Year':<6} | {'Max Wind (kts)':<14} | {'Min Pres (hPa)':<14} | {'SID'}")
    print("   " + "-" * 70)
    for _, row in top_storms.iterrows():
        name = str(row["storm_name"])
        year = str(row["season"])
        wind = f"{row['wind_speed_knots']} kts" if pd.notna(row["wind_speed_knots"]) else "N/A"
        pres = f"{row['central_pressure_hpa']} hPa" if pd.notna(row["central_pressure_hpa"]) else "N/A"
        sid = str(row["storm_id"])
        print(f"   {name:<15} | {year:<6} | {wind:<14} | {pres:<14} | {sid}")

    # 6. Landfall & Proximity Analysis
    landfall_records = df[df["dist2land_km"] == 0]
    near_coast_records = df[df["dist2land_km"] <= 50]
    print("\n6. COASTAL PROXIMITY & LANDFALL:")
    print(f"   * Exact Landfall Fixes (dist2land = 0 km): {len(landfall_records):,} records")
    print(f"   * Coastal Hazard Zone (within 50 km of coast): {len(near_coast_records):,} records ({len(near_coast_records)/total_records*100:.1f}%)")
    print(f"   * Mean Distance to Land: {df['dist2land_km'].mean():.1f} km")

    print("\n" + "=" * 80)
    print("END OF EXPLORATION REPORT")
    print("=" * 80 + "\n")


if __name__ == "__main__":
    target = MODERN_CSV if len(sys.argv) < 2 else Path(sys.argv[1])
    explore_dataset(target)
