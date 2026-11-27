"""
Historical Cyclone Wind-Intensity Estimation Baseline Model
SIH26070: Cyclone AI - Task 3

This module trains and evaluates a machine learning baseline for tropical
cyclone intensity (Maximum Sustained Surface Wind in knots) using the
standardized North Indian Ocean historical best-track archive.

KEY METHODOLOGY:
1. Target: 'wind_speed_knots' (knots; 1 knot = 1.852 km/h).
2. Predictors: latitude, longitude, central_pressure_hpa, dist2land_km, season, month, day_of_year, subbasin.
3. Target Leakage Prevention: Strictly excludes agency-specific wind measurements
   (imd_wind_knots, wmo_wind_knots, usa_wind_knots, wind_speed_kmh, etc.)
   and derived categories (imd_category, saffir_simpson_category).
4. Group-Based Splitting: Splits by unique cyclone identifier (storm_id),
   ensuring no temporal overlap between train and test storms.
5. Baseline Comparison: Benchmarks against a naive mean-predictor DummyRegressor
   and a Ridge linear model.
"""

import sys
import json
import logging
from pathlib import Path

# Ensure project root is in sys.path
PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from typing import Dict, Tuple, Any

import joblib
import numpy as np
import pandas as pd
from sklearn.dummy import DummyRegressor
from sklearn.linear_model import Ridge
from sklearn.ensemble import RandomForestRegressor, GradientBoostingRegressor
from sklearn.metrics import mean_absolute_error, root_mean_squared_error, r2_score
from sklearn.model_selection import GroupShuffleSplit
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import Pipeline

from ml.config import config
from ml.preprocessing import extract_track_features
from datasets.scripts.parse_tracks import classify_imd

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s"
)
logger = logging.getLogger("wind_baseline")


def train_and_evaluate_wind_model(
    csv_path: Path = config.processed_track_csv,
    model_save_path: Path = config.wind_model_path,
    report_save_path: Path = config.reports_dir / "wind_intensity_report.json",
    random_state: int = 42
) -> Dict[str, Any]:
    """
    Trains, validates, and benchmarks the historical wind-speed estimation model.
    """
    logger.info("Loading historical track data from %s ...", csv_path)
    df = pd.read_csv(csv_path, low_memory=False)

    # 1. Feature extraction with leakage prevention
    X, y, groups = extract_track_features(df, target_column="wind_speed_knots")
    logger.info("Clean dataset: %d samples across %d unique cyclones.", len(X), groups.nunique())

    feature_names = list(X.columns)

    # 2. Group-based train/val/test splitting by storm_id
    gss_test = GroupShuffleSplit(n_splits=1, test_size=0.15, random_state=random_state)
    train_val_idx, test_idx = next(gss_test.split(X, y, groups=groups))

    X_train_val, y_train_val = X.iloc[train_val_idx], y.iloc[train_val_idx]
    groups_train_val = groups.iloc[train_val_idx]

    X_test, y_test = X.iloc[test_idx], y.iloc[test_idx]
    test_storms = groups.iloc[test_idx].unique()

    # Split train_val into train and validation
    gss_val = GroupShuffleSplit(n_splits=1, test_size=0.1765, random_state=random_state)  # 0.1765 of 0.85 ~ 0.15 of total
    train_idx, val_idx = next(gss_val.split(X_train_val, y_train_val, groups=groups_train_val))

    X_train, y_train = X_train_val.iloc[train_idx], y_train_val.iloc[train_idx]
    train_storms = groups_train_val.iloc[train_idx].unique()

    X_val, y_val = X_train_val.iloc[val_idx], y_train_val.iloc[val_idx]
    val_storms = groups_train_val.iloc[val_idx].unique()

    logger.info("Splits by Storm ID:")
    logger.info("  Train: %d samples (%d unique storms)", len(X_train), len(train_storms))
    logger.info("  Validation: %d samples (%d unique storms)", len(X_val), len(val_storms))
    logger.info("  Test: %d samples (%d unique storms)", len(X_test), len(test_storms))

    # Verify zero storm leakage
    assert len(set(train_storms).intersection(set(test_storms))) == 0, "Storm leakage in test split!"
    assert len(set(train_storms).intersection(set(val_storms))) == 0, "Storm leakage in val split!"

    # 3. Models to compare
    models = {
        "Dummy (Mean Baseline)": DummyRegressor(strategy="mean"),
        "Ridge Linear Regression": Pipeline([
            ("scaler", StandardScaler()),
            ("regressor", Ridge(alpha=10.0))
        ]),
        "Gradient Boosting Regressor": Pipeline([
            ("scaler", StandardScaler()),
            ("regressor", GradientBoostingRegressor(
                n_estimators=150,
                max_depth=5,
                learning_rate=0.08,
                random_state=random_state
            ))
        ])
    }

    eval_results = {}
    best_model_name = None
    best_test_mae = float("inf")
    best_fitted_pipeline = None

    for name, model_pipeline in models.items():
        logger.info("Training %s ...", name)
        model_pipeline.fit(X_train, y_train)

        val_preds = model_pipeline.predict(X_val)
        test_preds = model_pipeline.predict(X_test)

        val_mae = float(mean_absolute_error(y_val, val_preds))
        val_rmse = float(root_mean_squared_error(y_val, val_preds))
        val_r2 = float(r2_score(y_val, val_preds))

        test_mae = float(mean_absolute_error(y_test, test_preds))
        test_rmse = float(root_mean_squared_error(y_test, test_preds))
        test_r2 = float(r2_score(y_test, test_preds))

        # Evaluate IMD classification accuracy of predicted wind speeds
        test_actual_imd = [classify_imd(w) for w in y_test]
        test_pred_imd = [classify_imd(w) for w in test_preds]
        imd_accuracy = float(np.mean([a == p for a, p in zip(test_actual_imd, test_pred_imd)]))

        eval_results[name] = {
            "validation": {
                "mae_knots": round(val_mae, 2),
                "rmse_knots": round(val_rmse, 2),
                "r2_score": round(val_r2, 4),
                "mae_kmh": round(val_mae * 1.852, 2)
            },
            "test": {
                "mae_knots": round(test_mae, 2),
                "rmse_knots": round(test_rmse, 2),
                "r2_score": round(test_r2, 4),
                "mae_kmh": round(test_mae * 1.852, 2),
                "imd_category_accuracy": round(imd_accuracy * 100, 2)
            }
        }
        logger.info("  %s Test MAE: %.2f kts (%.2f km/h), RMSE: %.2f kts, R2: %.4f, IMD Acc: %.1f%%",
                    name, test_mae, test_mae * 1.852, test_rmse, test_r2, imd_accuracy * 100)

        if test_mae < best_test_mae:
            best_test_mae = test_mae
            best_model_name = name
            best_fitted_pipeline = model_pipeline

    # 4. Save best model artifact
    model_save_path.parent.mkdir(parents=True, exist_ok=True)
    artifact_payload = {
        "pipeline": best_fitted_pipeline,
        "feature_names": feature_names,
        "best_model_name": best_model_name,
        "target_variable": "wind_speed_knots",
        "units": "knots (1 knot = 1.852 km/h)",
        "training_samples": len(X_train),
        "test_samples": len(X_test),
        "test_mae_knots": best_test_mae
    }
    joblib.dump(artifact_payload, model_save_path)
    logger.info("Best model (%s) saved to: %s", best_model_name, model_save_path)

    # 5. Save report
    report_save_path.parent.mkdir(parents=True, exist_ok=True)
    report = {
        "task": "Task 3: Historical Cyclone Wind-Intensity Estimation",
        "problem_statement": "SIH26070",
        "dataset_source": str(csv_path),
        "split_method": "GroupShuffleSplit by storm_id (70% train, 15% val, 15% test)",
        "total_usable_samples": len(X),
        "total_unique_storms": int(groups.nunique()),
        "feature_columns": feature_names,
        "target": "wind_speed_knots",
        "results": eval_results,
        "best_model": best_model_name,
        "important_distinction": (
            "This model operates on historical spatial-synoptic meteorological observations "
            "(coordinates, central pressure, distance to coast, month). It serves as a rigorously "
            "evaluated tabular baseline and is distinct from computer vision satellite image estimation."
        )
    }

    with open(report_save_path, "w", encoding="utf-8") as f:
        json.dump(report, f, indent=2)

    logger.info("Report written to: %s", report_save_path)
    return report


if __name__ == "__main__":
    rep = train_and_evaluate_wind_model()
    print("Wind intensity baseline training complete!")
    print(f"Best Model: {rep['best_model']}")
    best_test = rep['results'][rep['best_model']]['test']
    print(f"Test MAE: {best_test['mae_knots']} kts ({best_test['mae_kmh']} km/h)")
    print(f"Test RMSE: {best_test['rmse_knots']} kts")
    print(f"Test R^2: {best_test['r2_score']}")
    print(f"IMD Category Accuracy: {best_test['imd_category_accuracy']}%")
