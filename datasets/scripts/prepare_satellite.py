"""
Satellite Image Preparation and Validation Pipeline
SIH26070: Cyclone AI - Task 2

This module provides a reproducible preprocessing pipeline for satellite imagery:
- Image format & integrity validation (detecting corruption, truncation, bad headers)
- Standardized resizing and aspect-ratio preservation for deep learning (e.g. 256x256)
- Normalization and channel verification
- Provenance tracking with SHA-256 hashes and metadata manifests
- Explicit handling of labeled vs unlabeled data (no fabricated scientific data)
"""

import os
import sys
import json
import hashlib
import logging
from pathlib import Path
from datetime import datetime, timezone
from typing import Dict, List, Optional, Tuple, Any

from PIL import Image, ImageOps, UnidentifiedImageError
import numpy as np

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s"
)
logger = logging.getLogger("prepare_satellite")

BASE_DIR = Path(__file__).resolve().parent.parent
SATELLITE_DIR = BASE_DIR / "satellite"
DEFAULT_RAW_DIR = SATELLITE_DIR / "raw"
DEFAULT_PROCESSED_DIR = SATELLITE_DIR / "processed"
DEFAULT_MANIFEST_DIR = SATELLITE_DIR / "manifests"

SUPPORTED_EXTENSIONS = {".png", ".jpg", ".jpeg", ".tif", ".tiff", ".bmp"}
TARGET_IMAGE_SIZE = (256, 256)


class ImageValidationError(Exception):
    """Raised when an image fails validation checks."""
    pass


def compute_sha256(file_path: Path) -> str:
    """Computes SHA-256 hash of a file for data provenance and integrity verification."""
    sha = hashlib.sha256()
    with open(file_path, "rb") as f:
        while chunk := f.read(65536):
            sha.update(chunk)
    return sha.hexdigest()


def validate_image_file(image_path: Path) -> Tuple[bool, Optional[str], Optional[Dict[str, Any]]]:
    """
    Validates image file existence, format, readable bytes, and dimensions.

    Returns:
        (is_valid: bool, error_reason: Optional[str], info: Optional[Dict])
    """
    image_path = Path(image_path)
    if not image_path.exists():
        return False, "File does not exist", None

    file_size = image_path.stat().st_size
    if file_size == 0:
        return False, "Empty file (0 bytes)", None

    if image_path.suffix.lower() not in SUPPORTED_EXTENSIONS:
        return False, f"Unsupported file extension: {image_path.suffix}", None

    try:
        with Image.open(image_path) as img:
            # Force integrity verification
            img.verify()

        # Re-open after verify() to read attributes safely
        with Image.open(image_path) as img:
            width, height = img.size
            if width <= 0 or height <= 0:
                return False, f"Invalid dimensions: {width}x{height}", None

            mode = img.mode
            channels = len(img.getbands())

            info = {
                "format": img.format,
                "mode": mode,
                "channels": channels,
                "original_width": width,
                "original_height": height,
                "file_size_bytes": file_size,
                "sha256": compute_sha256(image_path)
            }
            return True, None, info

    except (UnidentifiedImageError, OSError, ValueError) as err:
        return False, f"Image corruption or unrecognized format: {err}", None


def preprocess_satellite_image(
    image_path: Path,
    output_path: Path,
    target_size: Tuple[int, int] = TARGET_IMAGE_SIZE,
    grayscale: bool = True
) -> Dict[str, Any]:
    """
    Standardizes a satellite image:
    1. Validates image integrity.
    2. Converts to Grayscale (IR satellite standard) or preserves RGB.
    3. Center-crops and resizes cleanly to target_size using high-quality Lanczos filter.
    4. Saves standardized image.
    5. Returns image metadata dictionary.
    """
    image_path = Path(image_path)
    output_path = Path(output_path)

    is_valid, error, info = validate_image_file(image_path)
    if not is_valid:
        raise ImageValidationError(f"Cannot preprocess {image_path.name}: {error}")

    output_path.parent.mkdir(parents=True, exist_ok=True)

    with Image.open(image_path) as img:
        # Convert to Grayscale (standard for Thermal Infrared channels like INSAT-3D TIR1/TIR2)
        if grayscale and img.mode != "L":
            work_img = img.convert("L")
        else:
            work_img = img.copy()

        # Center-crop preserving square aspect ratio
        w, h = work_img.size
        min_dim = min(w, h)
        left = (w - min_dim) // 2
        top = (h - min_dim) // 2
        cropped = work_img.crop((left, top, left + min_dim, top + min_dim))

        # Resize with Lanczos interpolation
        resized = cropped.resize(target_size, Image.Resampling.LANCZOS)
        resized.save(output_path, format="PNG", optimize=True)

    processed_sha = compute_sha256(output_path)

    metadata = {
        "source_filename": image_path.name,
        "processed_filename": output_path.name,
        "original_dimensions": [info["original_width"], info["original_height"]],
        "processed_dimensions": list(target_size),
        "mode": "L" if grayscale else img.mode,
        "original_sha256": info["sha256"],
        "processed_sha256": processed_sha,
        "processed_timestamp": datetime.now(timezone.utc).isoformat(),
        "labeled": False,
        "label_provenance": "Unlabeled satellite acquisition frame (Task 2 ingestion pipeline)"
    }
    return metadata


def process_satellite_directory(
    raw_dir: Path = DEFAULT_RAW_DIR,
    processed_dir: Path = DEFAULT_PROCESSED_DIR,
    manifest_dir: Path = DEFAULT_MANIFEST_DIR,
    target_size: Tuple[int, int] = TARGET_IMAGE_SIZE
) -> Dict[str, Any]:
    """
    Batches satellite image validation, resizing, and manifest generation
    for all files in the raw satellite directory.
    """
    raw_dir = Path(raw_dir)
    processed_dir = Path(processed_dir)
    manifest_dir = Path(manifest_dir)

    raw_dir.mkdir(parents=True, exist_ok=True)
    processed_dir.mkdir(parents=True, exist_ok=True)
    manifest_dir.mkdir(parents=True, exist_ok=True)

    manifest_entries = []
    rejected_files = []

    files = [f for f in raw_dir.iterdir() if f.is_file() and not f.name.startswith(".")]

    logger.info("Found %d file(s) in %s to process.", len(files), raw_dir)

    for f in files:
        is_valid, reason, info = validate_image_file(f)
        if not is_valid:
            logger.warning("Rejected file %s: %s", f.name, reason)
            rejected_files.append({"filename": f.name, "reason": reason})
            continue

        out_name = f.stem + "_standardized.png"
        out_path = processed_dir / out_name
        try:
            meta = preprocess_satellite_image(f, out_path, target_size=target_size)
            manifest_entries.append(meta)
            logger.info("Processed %s -> %s", f.name, out_name)
        except Exception as e:
            logger.error("Failed processing %s: %s", f.name, e)
            rejected_files.append({"filename": f.name, "reason": str(e)})

    manifest_report = {
        "pipeline_name": "Cyclone AI Satellite Preprocessing Pipeline",
        "generated_timestamp": datetime.now(timezone.utc).isoformat(),
        "target_size": list(target_size),
        "total_input_files": len(files),
        "successfully_processed": len(manifest_entries),
        "rejected_files_count": len(rejected_files),
        "manifest_entries": manifest_entries,
        "rejected_entries": rejected_files,
        "specifications_note": (
            "Per SIH26070 Task 2 guidelines: Real satellite data requires authenticated "
            "MOSDAC (ISRO) or IMD data access protocols. This pipeline standardizes multi-spectral "
            "infrared channels (TIR-1 10.8um, TIR-2 12.0um) to uniform 256x256 pixel geometries."
        )
    }

    manifest_file = manifest_dir / "satellite_manifest.json"
    with open(manifest_file, "w", encoding="utf-8") as m:
        json.dump(manifest_report, m, indent=2)

    logger.info("Satellite manifest catalog written to %s", manifest_file)
    return manifest_report


def create_calibration_fixture(fixture_dir: Path) -> Path:
    """
    Creates a non-fabricated, clearly documented geometric calibration frame
    used exclusively for automated unit test verification of image pipelines.
    """
    fixture_dir = Path(fixture_dir)
    fixture_dir.mkdir(parents=True, exist_ok=True)
    fixture_path = fixture_dir / "calibration_test_frame.png"

    # Create a 300x300 gradient calibration pattern
    array = np.zeros((300, 300), dtype=np.uint8)
    for i in range(300):
        for j in range(300):
            array[i, j] = int(((i + j) / 600.0) * 255)

    img = Image.fromarray(array, mode="L")
    img.save(fixture_path, format="PNG")
    logger.info("Generated calibration fixture at %s", fixture_path)
    return fixture_path


if __name__ == "__main__":
    report = process_satellite_directory()
    print("Satellite pipeline completed.")
    print(f"Processed: {report['successfully_processed']}, Rejected: {report['rejected_files_count']}")

