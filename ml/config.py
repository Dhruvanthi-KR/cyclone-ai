"""
ML Configuration & Hyperparameter Management
SIH26070: Cyclone AI - Task 3
"""

import os
from pathlib import Path
from dataclasses import dataclass, field
from typing import List, Tuple
import torch

BASE_DIR = Path(__file__).resolve().parent
PROJECT_ROOT = BASE_DIR.parent
DATASETS_DIR = PROJECT_ROOT / "datasets"


@dataclass
class MLConfig:
    """Master configuration for Cyclone AI machine learning pipelines."""

    # Hardware & Runtime
    seed: int = 42
    device: str = "cuda" if torch.cuda.is_available() else "cpu"
    num_workers: int = 0  # 0 for Windows multiprocessing safety

    # Directory Paths
    project_root: Path = PROJECT_ROOT
    datasets_dir: Path = DATASETS_DIR
    models_dir: Path = BASE_DIR / "models"
    reports_dir: Path = BASE_DIR / "reports"
    schemas_dir: Path = BASE_DIR / "schemas"

    # Dataset Files
    processed_track_csv: Path = DATASETS_DIR / "processed" / "cyclones_modern_satellite_era.csv"
    full_track_csv: Path = DATASETS_DIR / "processed" / "cyclones_north_indian_ocean.csv"
    satellite_manifest_path: Path = DATASETS_DIR / "satellite" / "manifests" / "satellite_manifest.json"

    # Model Artifact Paths
    wind_model_path: Path = BASE_DIR / "models" / "wind_intensity_model.pkl"
    image_model_path: Path = BASE_DIR / "models" / "cyclone_classifier.pth"
    eye_model_path: Path = BASE_DIR / "models" / "eye_localization_model.pth"

    # Image Classifier Hyperparameters
    architecture: str = "mobilenet_v3_small"  # 'mobilenet_v3_small' or 'resnet18'
    image_size: Tuple[int, int] = (256, 256)
    batch_size: int = 16
    learning_rate: float = 1e-4
    weight_decay: float = 1e-4
    epochs: int = 10
    num_classes: int = 3
    class_names: List[str] = field(default_factory=lambda: [
        "No_Cyclone",
        "Tropical_Cyclone_Low",
        "Tropical_Cyclone_Severe"
    ])

    # Wind Intensity Model Hyperparameters
    wind_features: List[str] = field(default_factory=lambda: [
        "latitude",
        "longitude",
        "central_pressure_hpa",
        "dist2land_km",
        "season",
        "month",
        "day_of_year"
    ])
    wind_target: str = "wind_speed_knots"

    def ensure_directories(self):
        """Creates required model and report directories."""
        self.models_dir.mkdir(parents=True, exist_ok=True)
        self.reports_dir.mkdir(parents=True, exist_ok=True)
        self.schemas_dir.mkdir(parents=True, exist_ok=True)


config = MLConfig()
config.ensure_directories()

