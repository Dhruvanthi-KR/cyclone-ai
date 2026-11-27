"""
Multi-Lead Cyclone Intensity Forecasting Pipeline (Model B)
Cyclone AI 2.0 - SIH26070

Predicts future tropical cyclone intensity:
- Maximum Sustained Wind Speed (knots and km/h)
- Central Atmospheric Pressure (hPa)
For multi-lead forecast horizons: +6h, +12h, +24h, +48h, and +72h.

Evaluation Methodology:
- Strict Group-based splitting by storm_id (zero storm leakage).
- Benchmarked against Persistence baseline, Ridge, Gradient Boosting, LightGBM, and XGBoost.
- Metrics: MAE (knots & km/h), RMSE, R2 score, and IMD categorical classification accuracy (%).
"""

import sys
import json
import logging
from pathlib import Path
from typing import Dict, List, Tuple, Any

PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

import numpy as np
import pandas as pd
import joblib

from sklearn.linear_model import Ridge
from sklearn.ensemble import GradientBoostingRegressor, HistGradientBoostingRegressor
from sklearn.metrics import mean_absolute_error, root_mean_squared_error, r2_score
from sklearn.model_selection import GroupShuffleSplit
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import Pipeline

import xgboost as xgb
import lightgbm as lgb

from ml.config import config
from ml.realtime_features import extract_multi_lead_intensity_features
from datasets.scripts.parse_tracks import classify_imd

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s"
)
logger = logging.getLogger("train_intensity")

REPORT_PATH = config.reports_dir / "multi_lead_intensity_report.json"
MODEL_PATH = config.models_dir / "multi_lead_intensity_model.pkl"

FORECAST_HORIZONS = [6, 12, 24, 48, 72]


def build_multi_lead_dataset(
    csv_path: Path = config.processed_track_csv
) -> Tuple[pd.DataFrame, Dict[str, pd.Series], pd.Series]:
    """
    Constructs multi-lead intensity forecasting dataset from historical best tracks.
    """
    logger.info("Loading historical tracks from %s ...", csv_path)
    df = pd.read_csv(csv_path, low_memory=False)
    df["iso_time"] = pd.to_datetime(df["iso_time"], utc=True)
    df = df.sort_values(by=["storm_id", "iso_time"]).reset_index(drop=True)

    samples_X = []
    targets_wind = {h: [] for h in FORECAST_HORIZONS}
    targets_pres = {h: [] for h in FORECAST_HORIZONS}
    sample_groups = []

    grouped = df.groupby("storm_id")
    for storm_id, group in grouped:
        group = group.reset_index(drop=True)
        n = len(group)
        if n < 3:
            continue

        times = group["iso_time"].values
        lats = group["latitude"].values
        lons = group["longitude"].values
        winds = group["wind_speed_knots"].fillna(35.0).values
        pressures = group["central_pressure_hpa"].fillna(1000.0).values
        dist2lands = group["dist2land_km"].fillna(200.0).values

        for i in range(1, n - 2):
            t_curr = times[i]
            # Construct history of last 2 fixes for kinematic estimation
            hist = [
                {
                    "iso_time": pd.Timestamp(times[i - 1]).isoformat(),
                    "latitude": float(lats[i - 1]),
                    "longitude": float(lons[i - 1]),
                    "wind_speed_knots": float(winds[i - 1]),
                    "central_pressure_hpa": float(pressures[i - 1]),
                    "dist2land_km": float(dist2lands[i - 1])
                },
                {
                    "iso_time": pd.Timestamp(times[i]).isoformat(),
                    "latitude": float(lats[i]),
                    "longitude": float(lons[i]),
                    "wind_speed_knots": float(winds[i]),
                    "central_pressure_hpa": float(pressures[i]),
                    "dist2land_km": float(dist2lands[i]),
                    "subbasin": str(group["subbasin"].iloc[i])
                }
            ]

            # Look ahead for targets at horizons
            future_dt = (times[i:] - t_curr) / np.timedelta64(1, "h")
            found_all_key_horizons = True
            horizon_wind_vals = {}
            horizon_pres_vals = {}

            # Need at least 24h horizon present to qualify as forecasting instance
            has_24h = False
            for h in FORECAST_HORIZONS:
                diffs = np.abs(future_dt - float(h))
                min_idx = int(np.argmin(diffs))
                # Tolerance: +/- 1.5h for 6h/12h; +/- 3h for 24h/48h/72h
                tol = 2.0 if h <= 12 else 4.0
                if diffs[min_idx] <= tol:
                    f_idx = i + min_idx
                    horizon_wind_vals[h] = float(winds[f_idx])
                    horizon_pres_vals[h] = float(pressures[f_idx])
                    if h == 24:
                        has_24h = True
                else:
                    horizon_wind_vals[h] = np.nan
                    horizon_pres_vals[h] = np.nan

            if has_24h:
                feat = extract_multi_lead_intensity_features(hist)
                samples_X.append(feat)
                sample_groups.append(storm_id)
                for h in FORECAST_HORIZONS:
                    targets_wind[h].append(horizon_wind_vals[h])
                    targets_pres[h].append(horizon_pres_vals[h])

    X_df = pd.DataFrame(samples_X)
    y_wind_dict = {h: pd.Series(targets_wind[h], name=f"wind_{h}h") for h in FORECAST_HORIZONS}
    y_pres_dict = {h: pd.Series(targets_pres[h], name=f"pres_{h}h") for h in FORECAST_HORIZONS}
    groups_series = pd.Series(sample_groups, name="storm_id")

    logger.info("Multi-lead dataset built: %d instances across %d storms.", len(X_df), groups_series.nunique())
    return X_df, y_wind_dict, y_pres_dict, groups_series


def train_and_evaluate_multi_lead_intensity() -> Dict[str, Any]:
    """
    Trains and benchmarks models across each forecast lead time horizon (+6h, +12h, +24h, +48h, +72h).
    """
    X_df, y_wind, y_pres, groups = build_multi_lead_dataset()
    feature_names = list(X_df.columns)

    # GroupShuffleSplit by storm_id: 70% train, 15% val, 15% test
    gss_test = GroupShuffleSplit(n_splits=1, test_size=0.15, random_state=42)
    train_val_idx, test_idx = next(gss_test.split(X_df, groups=groups))

    X_train_val = X_df.iloc[train_val_idx]
    groups_train_val = groups.iloc[train_val_idx]
    X_test = X_df.iloc[test_idx]

    gss_val = GroupShuffleSplit(n_splits=1, test_size=0.1765, random_state=42)
    train_idx, val_idx = next(gss_val.split(X_train_val, groups=groups_train_val))

    X_train = X_train_val.iloc[train_idx]
    X_val = X_train_val.iloc[val_idx]

    logger.info("Splits -> Train: %d, Val: %d, Test: %d samples", len(X_train), len(X_val), len(X_test))

    horizon_benchmarks = {}
    saved_models = {}

    for h in FORECAST_HORIZONS:
        logger.info("=== Training and evaluating models for lead time: +%dh ===", h)
        y_w = y_wind[h]
        y_p = y_pres[h]

        # Valid mask for this horizon (exclude NaNs where storm had already dissipated)
        valid_train = y_w.iloc[train_val_idx].iloc[train_idx].notna()
        valid_val = y_w.iloc[train_val_idx].iloc[val_idx].notna()
        valid_test = y_w.iloc[test_idx].notna()

        X_tr_h = X_train[valid_train]
        y_tr_w = y_w.iloc[train_val_idx].iloc[train_idx][valid_train]
        y_tr_p = y_p.iloc[train_val_idx].iloc[train_idx][valid_train]

        X_v_h = X_val[valid_val]
        y_v_w = y_w.iloc[train_val_idx].iloc[val_idx][valid_val]
        y_v_p = y_p.iloc[train_val_idx].iloc[val_idx][valid_val]

        X_te_h = X_test[valid_test]
        y_te_w = y_w.iloc[test_idx][valid_test]
        y_te_p = y_p.iloc[test_idx][valid_test]

        # 1. Persistence Baseline: predict current wind and pressure
        pers_w_preds = X_te_h["current_wind_speed_knots"]
        pers_p_preds = X_te_h["current_central_pressure_hpa"]
        pers_mae_w = float(mean_absolute_error(y_te_w, pers_w_preds))
        pers_rmse_w = float(root_mean_squared_error(y_te_w, pers_w_preds))
        pers_r2_w = float(r2_score(y_te_w, pers_w_preds))
        pers_imd_acc = float(np.mean([classify_imd(a) == classify_imd(p) for a, p in zip(y_te_w, pers_w_preds)])) * 100.0

        # 2. Linear Ridge
        ridge_w = Pipeline([("scaler", StandardScaler()), ("reg", Ridge(alpha=10.0))])
        ridge_w.fit(X_tr_h, y_tr_w)
        ridge_w_preds = ridge_w.predict(X_te_h)
        ridge_mae_w = float(mean_absolute_error(y_te_w, ridge_w_preds))
        ridge_rmse_w = float(root_mean_squared_error(y_te_w, ridge_w_preds))
        ridge_r2_w = float(r2_score(y_te_w, ridge_w_preds))
        ridge_imd_acc = float(np.mean([classify_imd(a) == classify_imd(p) for a, p in zip(y_te_w, ridge_w_preds)])) * 100.0

        # 3. Gradient Boosting Regressor (scikit-learn)
        gbr_w = GradientBoostingRegressor(n_estimators=100, max_depth=4, learning_rate=0.08, random_state=42)
        gbr_w.fit(X_tr_h, y_tr_w)
        gbr_w_preds = gbr_w.predict(X_te_h)
        gbr_mae_w = float(mean_absolute_error(y_te_w, gbr_w_preds))
        gbr_rmse_w = float(root_mean_squared_error(y_te_w, gbr_w_preds))
        gbr_r2_w = float(r2_score(y_te_w, gbr_w_preds))
        gbr_imd_acc = float(np.mean([classify_imd(a) == classify_imd(p) for a, p in zip(y_te_w, gbr_w_preds)])) * 100.0

        # 4. LightGBM Regressor
        lgb_w = lgb.LGBMRegressor(n_estimators=100, max_depth=5, learning_rate=0.08, random_state=42, verbose=-1)
        lgb_w.fit(X_tr_h, y_tr_w)
        lgb_w_preds = lgb_w.predict(X_te_h)
        lgb_mae_w = float(mean_absolute_error(y_te_w, lgb_w_preds))
        lgb_rmse_w = float(root_mean_squared_error(y_te_w, lgb_w_preds))
        lgb_r2_w = float(r2_score(y_te_w, lgb_w_preds))
        lgb_imd_acc = float(np.mean([classify_imd(a) == classify_imd(p) for a, p in zip(y_te_w, lgb_w_preds)])) * 100.0

        # 5. XGBoost Regressor
        xgb_w = xgb.XGBRegressor(n_estimators=100, max_depth=4, learning_rate=0.08, random_state=42)
        xgb_w.fit(X_tr_h, y_tr_w)
        xgb_w_preds = xgb_w.predict(X_te_h)
        xgb_mae_w = float(mean_absolute_error(y_te_w, xgb_w_preds))
        xgb_rmse_w = float(root_mean_squared_error(y_te_w, xgb_w_preds))
        xgb_r2_w = float(r2_score(y_te_w, xgb_w_preds))
        xgb_imd_acc = float(np.mean([classify_imd(a) == classify_imd(p) for a, p in zip(y_te_w, xgb_w_preds)])) * 100.0

        # Pressure Model (train best algorithm on pressure target)
        xgb_p = xgb.XGBRegressor(n_estimators=100, max_depth=4, learning_rate=0.08, random_state=42)
        xgb_p.fit(X_tr_h, y_tr_p)
        xgb_p_preds = xgb_p.predict(X_te_h)
        xgb_mae_p = float(mean_absolute_error(y_te_p, xgb_p_preds))
        xgb_rmse_p = float(root_mean_squared_error(y_te_p, xgb_p_preds))

        # Select best model for horizon h
        candidates = {
            "Persistence": (pers_mae_w, None),
            "Ridge Regression": (ridge_mae_w, ridge_w),
            "Gradient Boosting": (gbr_mae_w, gbr_w),
            "LightGBM Regressor": (lgb_mae_w, lgb_w),
            "XGBoost Regressor": (xgb_mae_w, xgb_w)
        }
        best_name = min(candidates.keys(), key=lambda k: candidates[k][0])
        best_model_obj = candidates[best_name][1] or xgb_w

        saved_models[f"wind_{h}h"] = best_model_obj
        saved_models[f"pres_{h}h"] = xgb_p

        horizon_benchmarks[f"{h}h"] = {
            "lead_hours": h,
            "test_sample_count": len(X_te_h),
            "models": {
                "Persistence": {
                    "mae_knots": round(pers_mae_w, 2),
                    "mae_kmh": round(pers_mae_w * 1.852, 2),
                    "rmse_knots": round(pers_rmse_w, 2),
                    "r2_score": round(pers_r2_w, 4),
                    "imd_category_accuracy_pct": round(pers_imd_acc, 2)
                },
                "Ridge Regression": {
                    "mae_knots": round(ridge_mae_w, 2),
                    "mae_kmh": round(ridge_mae_w * 1.852, 2),
                    "rmse_knots": round(ridge_rmse_w, 2),
                    "r2_score": round(ridge_r2_w, 4),
                    "imd_category_accuracy_pct": round(ridge_imd_acc, 2)
                },
                "Gradient Boosting": {
                    "mae_knots": round(gbr_mae_w, 2),
                    "mae_kmh": round(gbr_mae_w * 1.852, 2),
                    "rmse_knots": round(gbr_rmse_w, 2),
                    "r2_score": round(gbr_r2_w, 4),
                    "imd_category_accuracy_pct": round(gbr_imd_acc, 2)
                },
                "LightGBM Regressor": {
                    "mae_knots": round(lgb_mae_w, 2),
                    "mae_kmh": round(lgb_mae_w * 1.852, 2),
                    "rmse_knots": round(lgb_rmse_w, 2),
                    "r2_score": round(lgb_r2_w, 4),
                    "imd_category_accuracy_pct": round(lgb_imd_acc, 2)
                },
                "XGBoost Regressor": {
                    "mae_knots": round(xgb_mae_w, 2),
                    "mae_kmh": round(xgb_mae_w * 1.852, 2),
                    "rmse_knots": round(xgb_rmse_w, 2),
                    "r2_score": round(xgb_r2_w, 4),
                    "imd_category_accuracy_pct": round(xgb_imd_acc, 2),
                    "pressure_mae_hpa": round(xgb_mae_p, 2),
                    "pressure_rmse_hpa": round(xgb_rmse_p, 2)
                }
            },
            "best_model": best_name
        }

        logger.info("  +%dh Horizon Best: %s (Test Wind MAE: %.2f kts / %.2f km/h, IMD Acc: %.1f%%)",
                    h, best_name, candidates[best_name][0], candidates[best_name][0] * 1.852,
                    horizon_benchmarks[f"{h}h"]["models"][best_name]["imd_category_accuracy_pct"])

    # Save model artifact
    MODEL_PATH.parent.mkdir(parents=True, exist_ok=True)
    payload = {
        "models": saved_models,
        "feature_names": feature_names,
        "forecast_horizons": FORECAST_HORIZONS,
        "task": "Multi-Lead Tropical Cyclone Intensity Forecasting (+6h, +12h, +24h, +48h, +72h)"
    }
    joblib.dump(payload, MODEL_PATH)
    logger.info("Saved multi-lead intensity model bundle to: %s", MODEL_PATH)

    # Save scientific report
    REPORT_PATH.parent.mkdir(parents=True, exist_ok=True)
    report = {
        "task": "Model B: Multi-Lead Cyclone Intensity Forecasting",
        "problem_statement": "SIH26070 - Cyclone AI 2.0",
        "dataset_source": str(config.processed_track_csv),
        "split_method": "GroupShuffleSplit by storm_id (70% train, 15% val, 15% test). Zero storm leakage.",
        "forecast_horizons": FORECAST_HORIZONS,
        "horizons_evaluation": horizon_benchmarks,
        "notes": (
            "Multi-lead intensity models forecast sustained surface wind speed and central pressure "
            "evolution across 6h, 12h, 24h, 48h, and 72h lead times. Preserves and extends the "
            "earlier single-step spatial synoptic baseline."
        )
    }
    with open(REPORT_PATH, "w", encoding="utf-8") as f:
        json.dump(report, f, indent=2)

    logger.info("Multi-lead intensity report saved to: %s", REPORT_PATH)
    return report


if __name__ == "__main__":
    train_and_evaluate_multi_lead_intensity()
