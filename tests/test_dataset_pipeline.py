"""
Unit and Integration Tests for Cyclone AI Dataset Pipeline (Task 2)
SIH26070
"""

import sys
import json
import tempfile
from pathlib import Path

# Add project root and datasets/scripts to sys.path
root_dir = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(root_dir))
sys.path.insert(0, str(root_dir / "datasets" / "scripts"))

import pytest
import numpy as np
import pandas as pd
from PIL import Image

from datasets.scripts.parse_tracks import (
    classify_imd,
    classify_saffir_simpson,
    parse_ibtracs_data,
    ALL_PROCESSED_CSV,
    MODERN_PROCESSED_CSV,
    METADATA_JSON
)
from datasets.scripts.prepare_satellite import (
    validate_image_file,
    preprocess_satellite_image,
    create_calibration_fixture,
    compute_sha256,
    TARGET_IMAGE_SIZE
)


class TestTrackClassification:
    """Tests for IMD and Saffir-Simpson meteorological intensity classifications."""

    def test_imd_categories(self):
        assert classify_imd(130) == "Super Cyclonic Storm (SuCS)"
        assert classify_imd(120) == "Super Cyclonic Storm (SuCS)"
        assert classify_imd(100) == "Extremely Severe Cyclonic Storm (ESCS)"
        assert classify_imd(75) == "Very Severe Cyclonic Storm (VSCS)"
        assert classify_imd(55) == "Severe Cyclonic Storm (SCS)"
        assert classify_imd(40) == "Cyclonic Storm (CS)"
        assert classify_imd(30) == "Deep Depression (DD)"
        assert classify_imd(20) == "Depression (D)"
        assert classify_imd(10) == "Low Pressure Area / Remnant"
        assert classify_imd(None) == "Unknown"
        assert classify_imd(np.nan) == "Unknown"

    def test_saffir_simpson_categories(self):
        assert classify_saffir_simpson(140) == "Category 5"
        assert classify_saffir_simpson(120) == "Category 4"
        assert classify_saffir_simpson(100) == "Category 3"
        assert classify_saffir_simpson(85) == "Category 2"
        assert classify_saffir_simpson(70) == "Category 1"
        assert classify_saffir_simpson(50) == "Tropical Storm"
        assert classify_saffir_simpson(25) == "Tropical Depression"
        assert classify_saffir_simpson(np.nan) == "Unknown"


class TestTrackDataParsing:
    """Tests parsing logic, missing value sanitization, and unit conversions."""

    def test_synthetic_ibtracs_parsing(self, tmp_path):
        """Verify parsing with controlled synthetic IBTrACS CSV input."""
        sample_csv = tmp_path / "sample_ibtracs.csv"
        # Line 0: Header, Line 1: Units, Line 2+: Data
        content = (
            "SID,SEASON,NUMBER,BASIN,SUBBASIN,NAME,ISO_TIME,NATURE,LAT,LON,WMO_WIND,WMO_PRES,DIST2LAND,LANDFALL,NEWDELHI_WIND,NEWDELHI_PRES,USA_WIND,USA_PRES\n"
            " ,Year, , , , , , ,degrees_north,degrees_east,kts,mb,km,km,kts,mb,kts,mb\n"
            "2020136N10088,2020,1,NI,BB,AMPHAN,2020-05-18 00:00:00,TS,13.2,86.3,125,920,540,0,130,920,125,925\n"
            "2020136N10088,2020,1,NI,BB,AMPHAN,2020-05-18 06:00:00,TS,13.7,86.2, , ,510,0, , ,120,930\n"
            "2020136N10088,2020,1,NI,BB,AMPHAN,2020-05-18 12:00:00,TS,14.1,86.0,100,940,480,0, , ,110,940\n"
            "1842001N10080,1842,1,NI,AS,UNNAMED,1842-10-01 00:00:00,NR,12.0,65.0, , ,800,0, , , , \n"
            "INVALID000000,2020,2,NI,BB,BADCOORDS,2020-05-20 00:00:00,TS,120.0,300.0,50,990,0,0,50,990,50,990\n"
        )
        sample_csv.write_text(content, encoding="utf-8")

        df = parse_ibtracs_data(sample_csv)

        # Record with invalid coords (LAT=120, LON=300) must be discarded
        assert len(df) == 4

        # Record 1 check: AMPHAN (Native IMD Primary)
        amphan = df[df["storm_name"] == "AMPHAN"].iloc[0]
        assert amphan["storm_id"] == "2020136N10088"
        assert amphan["season"] == 2020
        assert amphan["subbasin"] == "BB"
        assert amphan["latitude"] == 13.2
        assert amphan["longitude"] == 86.3
        # Preferred IMD wind = 130
        assert amphan["wind_speed_knots"] == 130.0
        # Knots to km/h conversion
        assert amphan["wind_speed_kmh"] == round(130.0 * 1.852, 1)
        assert amphan["imd_category"] == "Super Cyclonic Storm (SuCS)"
        assert amphan["primary_wind_source"] == "IMD (New Delhi)"
        assert amphan["wind_averaging_standard"] == "3-min sustained (IMD direct)"

        # Record 2 check: Missing IMD/WMO wind harmonized from USA_WIND (120 kts 1-min -> 114 kts 3-min via WMO TD-1555 0.95 factor)
        amphan_t2 = df[df["storm_name"] == "AMPHAN"].iloc[1]
        assert amphan_t2["usa_wind_knots"] == 120.0
        assert amphan_t2["wind_speed_knots"] == 114.0
        assert amphan_t2["primary_wind_source"] == "JTWC (USA)"
        assert "WMO TD-1555" in amphan_t2["wind_averaging_standard"]

        # Record 3 check: Missing IMD wind fallback to WMO NI consensus (100 kts -> 100 kts direct 3-min equivalent, factor 1.00)
        amphan_t3 = df[df["storm_name"] == "AMPHAN"].iloc[2]
        assert amphan_t3["wmo_wind_knots"] == 100.0
        assert amphan_t3["wind_speed_knots"] == 100.0
        assert amphan_t3["primary_wind_source"] == "WMO Consensus"
        assert "direct IMD equivalent" in amphan_t3["wind_averaging_standard"]

        # Record 4 check: Missing wind values correctly converted to NaN / Unknown
        unnamed = df[df["storm_name"] == "UNNAMED"].iloc[0]
        assert pd.isna(unnamed["wind_speed_knots"])
        assert unnamed["imd_category"] == "Unknown"

    def test_processed_dataset_integrity(self):
        """Verifies the actual generated processed dataset files on disk."""
        assert ALL_PROCESSED_CSV.exists(), "Full historical dataset must exist"
        assert MODERN_PROCESSED_CSV.exists(), "Modern satellite era dataset must exist"
        assert METADATA_JSON.exists(), "Metadata summary JSON must exist"

        full_df = pd.read_csv(ALL_PROCESSED_CSV, nrows=50)
        expected_cols = [
            "storm_id", "season", "storm_number", "storm_name", "iso_time",
            "basin", "subbasin", "latitude", "longitude", "dist2land_km",
            "wind_speed_knots", "wind_speed_kmh", "wind_speed_ms",
            "central_pressure_hpa", "imd_category", "saffir_simpson_category"
        ]
        for col in expected_cols:
            assert col in full_df.columns, f"Missing required column: {col}"

        # Verify metadata JSON fields
        with open(METADATA_JSON, "r", encoding="utf-8") as f:
            meta = json.load(f)
        assert meta["problem_statement"] == "SIH26070"
        assert meta["full_dataset_statistics"]["total_records"] > 60000
        assert meta["modern_satellite_era_statistics"]["total_records"] > 14000


class TestSatellitePipeline:
    """Tests satellite image validation, corruption detection, and standardization."""

    def test_valid_image_processing(self, tmp_path):
        """Verify calibration fixture validates and resizes properly."""
        raw_dir = tmp_path / "raw"
        proc_dir = tmp_path / "processed"
        fixture_file = create_calibration_fixture(raw_dir)

        is_valid, reason, info = validate_image_file(fixture_file)
        assert is_valid is True
        assert reason is None
        assert info["original_width"] == 300
        assert info["original_height"] == 300

        # Preprocess
        out_file = proc_dir / "standardized_test.png"
        meta = preprocess_satellite_image(fixture_file, out_file, target_size=(256, 256))

        assert out_file.exists()
        assert meta["processed_dimensions"] == [256, 256]
        assert meta["labeled"] is False
        assert meta["mode"] == "L"

        # Verify processed dimensions on disk
        with Image.open(out_file) as out_img:
            assert out_img.size == (256, 256)

    def test_empty_image_rejection(self, tmp_path):
        """Verify 0-byte file is rejected cleanly."""
        empty_file = tmp_path / "empty_image.png"
        empty_file.touch()

        is_valid, reason, info = validate_image_file(empty_file)
        assert is_valid is False
        assert "Empty file" in reason

    def test_corrupted_image_rejection(self, tmp_path):
        """Verify non-image text file with .png extension is rejected."""
        corrupt_file = tmp_path / "fake_corrupt.png"
        corrupt_file.write_text("THIS IS NOT A PNG IMAGE FILE", encoding="utf-8")

        is_valid, reason, info = validate_image_file(corrupt_file)
        assert is_valid is False
        assert "Image corruption or unrecognized format" in reason

    def test_nonexistent_image_rejection(self, tmp_path):
        """Verify nonexistent file returns False without crashing."""
        nonexistent = tmp_path / "missing.png"
        is_valid, reason, info = validate_image_file(nonexistent)
        assert is_valid is False
        assert "does not exist" in reason

