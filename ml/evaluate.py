"""
Evaluation Metrics & Confusion Matrix for Cyclone Classifier
SIH26070: Cyclone AI - Task 3
"""

import sys
import json
import logging
import argparse
from pathlib import Path
from typing import Dict, Any, List, Optional

PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

import torch
import numpy as np
from sklearn.metrics import (
    accuracy_score,
    precision_score,
    recall_score,
    f1_score,
    confusion_matrix,
    classification_report
)

from ml.config import config
from ml.models import CycloneClassifier
from ml.data_loader import create_dataloaders

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s"
)
logger = logging.getLogger("evaluate")


def evaluate_model(
    model_path: Path = config.image_model_path,
    data_dir: Optional[Path] = None,
    report_path: Path = config.reports_dir / "evaluation_metrics.json",
    device: str = config.device
) -> Dict[str, Any]:
    """
    Evaluates a saved model checkpoint against the test dataset split.
    """
    model_path = Path(model_path)
    if not model_path.exists():
        raise FileNotFoundError(f"Model checkpoint not found at: {model_path}")

    logger.info("Loading model checkpoint from: %s", model_path)
    checkpoint = torch.load(model_path, map_location=device)

    class_names = checkpoint["class_names"]
    architecture = checkpoint.get("architecture", "mobilenet_v3_small")
    num_classes = len(class_names)

    model = CycloneClassifier(
        num_classes=num_classes,
        architecture=architecture,
        pretrained=False
    ).to(device)

    model.load_state_dict(checkpoint["state_dict"])
    model.eval()

    if data_dir is None:
        raise ValueError("data_dir must be specified for evaluation.")

    _, _, test_loader, _ = create_dataloaders(
        dataset_dir=Path(data_dir),
        batch_size=config.batch_size,
        target_size=config.image_size,
        num_workers=config.num_workers
    )

    all_preds = []
    all_labels = []

    logger.info("Running evaluation on %d test batches...", len(test_loader))
    with torch.no_grad():
        for images, labels, _ in test_loader:
            images = images.to(device)
            outputs = model(images)
            _, preds = torch.max(outputs, 1)

            all_preds.extend(preds.cpu().numpy())
            all_labels.extend(labels.numpy())

    all_preds = np.array(all_preds)
    all_labels = np.array(all_labels)

    # Compute classification metrics
    acc = float(accuracy_score(all_labels, all_preds))
    prec_macro = float(precision_score(all_labels, all_preds, average="macro", zero_division=0))
    prec_weighted = float(precision_score(all_labels, all_preds, average="weighted", zero_division=0))
    rec_macro = float(recall_score(all_labels, all_preds, average="macro", zero_division=0))
    rec_weighted = float(recall_score(all_labels, all_preds, average="weighted", zero_division=0))
    f1_macro = float(f1_score(all_labels, all_preds, average="macro", zero_division=0))
    f1_weighted = float(f1_score(all_labels, all_preds, average="weighted", zero_division=0))

    cm = confusion_matrix(all_labels, all_preds, labels=list(range(num_classes))).tolist()
    clf_report = classification_report(
        all_labels,
        all_preds,
        target_names=class_names,
        output_dict=True,
        zero_division=0
    )

    metrics = {
        "model_path": str(model_path),
        "architecture": architecture,
        "class_names": class_names,
        "test_samples": len(all_labels),
        "accuracy": round(acc, 4),
        "precision_macro": round(prec_macro, 4),
        "precision_weighted": round(prec_weighted, 4),
        "recall_macro": round(rec_macro, 4),
        "recall_weighted": round(rec_weighted, 4),
        "f1_macro": round(f1_macro, 4),
        "f1_weighted": round(f1_weighted, 4),
        "confusion_matrix": cm,
        "classification_report": clf_report
    }

    report_path = Path(report_path)
    report_path.parent.mkdir(parents=True, exist_ok=True)
    with open(report_path, "w", encoding="utf-8") as f:
        json.dump(metrics, f, indent=2)

    logger.info("Evaluation complete! Accuracy: %.2f%%, Macro F1: %.4f", acc * 100, f1_macro)
    logger.info("Report written to: %s", report_path)
    return metrics


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Evaluate Cyclone Image Classifier")
    parser.add_argument("--model-path", type=str, default=str(config.image_model_path))
    parser.add_argument("--data-dir", type=str, required=True, help="Path to labeled images dataset root")
    args = parser.parse_args()

    evaluate_model(model_path=Path(args.model_path), data_dir=Path(args.data_dir))
