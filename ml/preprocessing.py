"""
Preprocessing & Transformations for Images and Track Data
SIH26070: Cyclone AI - Task 3
"""

from typing import Tuple, List, Optional, Dict, Any
import pandas as pd
import numpy as np
from PIL import Image
import torch
from torchvision import transforms

# ImageNet normalization statistics (widely used for pretrained backbones)
IMAGENET_MEAN = [0.485, 0.456, 0.406]
IMAGENET_STD = [0.229, 0.224, 0.225]


def get_image_transforms(
    target_size: Tuple[int, int] = (256, 256),
    is_training: bool = False
) -> transforms.Compose:
    """
    Returns image transformation pipeline.
    Ensures input images are converted to 3-channel RGB for pretrained CNN compatibility.
    """
    transform_list = []

    if is_training:
        transform_list.extend([
            transforms.Resize(target_size),
            transforms.RandomHorizontalFlip(p=0.5),
            transforms.RandomVerticalFlip(p=0.5),
            transforms.RandomRotation(degrees=15),
            transforms.ColorJitter(brightness=0.1, contrast=0.1),
        ])
    else:
        transform_list.extend([
            transforms.Resize(target_size),
        ])

    transform_list.extend([
        transforms.ToTensor(),
        transforms.Normalize(mean=IMAGENET_MEAN, std=IMAGENET_STD)
    ])

    return transforms.Compose(transform_list)


def prepare_single_image(
    image_path: str,
    target_size: Tuple[int, int] = (256, 256)
) -> torch.Tensor:
    """
    Loads, validates, and transforms a single image for model inference.
    Returns tensor with shape (1, 3, H, W).
    """
    try:
        with Image.open(image_path) as img:
            # Convert grayscale / RGBA to RGB for CNN backbone
            if img.mode != "RGB":
                img = img.convert("RGB")
            transform = get_image_transforms(target_size=target_size, is_training=False)
            tensor = transform(img)
            return tensor.unsqueeze(0)  # Add batch dimension
    except Exception as e:
        raise ValueError(f"Failed to process image '{image_path}': {e}") from e


def extract_track_features(
    df: pd.DataFrame,
    target_column: str = "wind_speed_knots"
) -> Tuple[pd.DataFrame, pd.Series, pd.Series]:
    """
    Extracts clean independent features and target from track dataset.
    STRICTLY avoids target leakage by excluding any column directly derived
    from or measuring wind speed or categorical intensity grades.

    Parameters:
        df: Input raw or processed track DataFrame.
        target_column: Target variable name.

    Returns:
        (X: pd.DataFrame of features, y: pd.Series of targets, groups: pd.Series of storm_ids)
    """
    df = df.copy()

    # Drop rows where target is missing or non-positive
    df[target_column] = pd.to_numeric(df[target_column], errors="coerce")
    valid_mask = df[target_column].notna() & (df[target_column] > 0)
    df = df[valid_mask].copy()

    # Parse timestamps to derive calendar features
    timestamps = pd.to_datetime(df["iso_time"], errors="coerce", utc=True)
    df["month"] = timestamps.dt.month.fillna(6).astype(int)
    df["day_of_year"] = timestamps.dt.dayofyear.fillna(180).astype(int)

    # Core independent physical / spatial predictors
    feature_cols = [
        "latitude",
        "longitude",
        "central_pressure_hpa",
        "dist2land_km",
        "season",
        "month",
        "day_of_year"
    ]

    for col in ["latitude", "longitude", "central_pressure_hpa", "dist2land_km", "season"]:
        df[col] = pd.to_numeric(df[col], errors="coerce")

    # Filter rows having valid pressure and coordinates
    clean_mask = (
        df["latitude"].notna() &
        df["longitude"].notna() &
        df["central_pressure_hpa"].notna() &
        df["dist2land_km"].notna()
    )
    df = df[clean_mask].copy()

    # Extract subbasin one-hot encoding if present
    subbasin_series = df["subbasin"].fillna("UNKNOWN").astype(str)
    subbasin_dummies = pd.get_dummies(subbasin_series, prefix="subbasin", drop_first=True, dtype=float)

    X = pd.concat([df[feature_cols], subbasin_dummies], axis=1)
    y = df[target_column]
    groups = df["storm_id"]

    return X, y, groups

