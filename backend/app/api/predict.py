"""
AI/ML Prediction & Inference API Routes
SIH26070: Cyclone AI - Task 3
"""

import sys
import tempfile
from pathlib import Path
from typing import Dict, Any

from fastapi import APIRouter, File, UploadFile, HTTPException, status
from PIL import Image, UnidentifiedImageError

# Ensure project root is in sys.path
PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from app.schemas.predict import (
    WindPredictionRequest,
    WindPredictionResponse,
    ImagePredictionResponse
)
from ml.config import config
from ml.predict import predict_wind_intensity, predict_image, DISCLAIMER

router = APIRouter(prefix="/predict", tags=["Inference"])

MAX_IMAGE_SIZE_BYTES = 10 * 1024 * 1024  # 10 MB limit
ALLOWED_MIME_TYPES = {"image/png", "image/jpeg", "image/jpg", "image/tiff", "image/bmp"}


@router.post("/wind", response_model=WindPredictionResponse, status_code=status.HTTP_200_OK)
async def predict_cyclone_wind(request: WindPredictionRequest) -> WindPredictionResponse:
    """
    Estimates tropical cyclone intensity (wind speed and IMD grade) from spatial-synoptic
    features using the trained historical North Indian Ocean baseline model.
    """
    if not config.wind_model_path.exists():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Wind intensity estimation model artifact not found. Please train the model first."
        )

    try:
        features = {
            "latitude": request.latitude,
            "longitude": request.longitude,
            "central_pressure_hpa": request.central_pressure_hpa,
            "dist2land_km": request.dist2land_km,
            "season": request.season,
            "month": request.month,
            "day_of_year": request.month * 30,
            "subbasin": request.subbasin
        }
        res = predict_wind_intensity(features, model_path=config.wind_model_path)
        return WindPredictionResponse(**res)
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Inference error during wind estimation: {str(e)}"
        )


@router.post("/image", response_model=ImagePredictionResponse, status_code=status.HTTP_200_OK)
async def predict_cyclone_image(file: UploadFile = File(...)) -> ImagePredictionResponse:
    """
    Performs cyclone classification on an uploaded satellite image frame.
    Validates file MIME type, size, and readability.
    If no trained vision model checkpoint exists, returns model_unavailable status.
    """
    # 1. Validate MIME type
    if file.content_type not in ALLOWED_MIME_TYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported file type '{file.content_type}'. Supported: PNG, JPEG, TIFF, BMP."
        )

    # 2. Read bytes & validate size
    contents = await file.read()
    if len(contents) == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is empty (0 bytes)."
        )

    if len(contents) > MAX_IMAGE_SIZE_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="Uploaded image exceeds 10 MB limit."
        )

    # 3. Save to temporary file and verify image integrity with Pillow
    suffix = Path(file.filename or "temp.png").suffix or ".png"
    with tempfile.NamedTemporaryFile(suffix=suffix, delete=False) as tmp:
        tmp.write(contents)
        tmp_path = Path(tmp.name)

    try:
        try:
            with Image.open(tmp_path) as img:
                img.verify()
        except (UnidentifiedImageError, OSError) as err:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Corrupted or invalid image file: {str(err)}"
            )

        # 4. Check if trained model checkpoint exists
        if not config.image_model_path.exists():
            return ImagePredictionResponse(
                status="model_unavailable",
                message=(
                    "Satellite vision classifier is not yet configured with verified ground-truth "
                    "satellite labels (SIH26070 Task 3). Historical track wind estimation is active via POST /api/predict/wind."
                ),
                image_name=file.filename,
                disclaimer=DISCLAIMER
            )

        # 5. Run inference if model exists
        result = predict_image(tmp_path, model_path=config.image_model_path)
        return ImagePredictionResponse(**result)

    finally:
        # Clean up temporary file
        if tmp_path.exists():
            tmp_path.unlink()

