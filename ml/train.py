"""
Transfer-Learning CNN Training Pipeline
SIH26070: Cyclone AI - Task 3

Trains a lightweight vision classifier (MobileNetV3 / ResNet18) for satellite imagery.
Supports storm-level group splitting to prevent intra-cyclone data leakage.
"""

import sys
import os
import json
import logging
import argparse
from pathlib import Path
from typing import Dict, Any, List

# Ensure project root is in sys.path
PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

import torch
import torch.nn as nn
from torch.optim import AdamW
from torch.optim.lr_scheduler import CosineAnnealingLR

from ml.config import config
from ml.models import CycloneClassifier
from ml.data_loader import create_dataloaders

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s"
)
logger = logging.getLogger("train")


def train_model(
    data_dir: Path,
    epochs: int = 5,
    batch_size: int = 16,
    lr: float = 1e-4,
    architecture: str = "mobilenet_v3_small",
    device: str = config.device,
    save_path: Path = config.image_model_path,
    report_path: Path = config.reports_dir / "training_history.json"
) -> Dict[str, Any]:
    """
    Trains the vision classifier using PyTorch.

    Returns:
        Dictionary containing training history, final metrics, and artifact metadata.
    """
    logger.info("Initializing DataLoaders from: %s", data_dir)
    train_loader, val_loader, test_loader, class_names = create_dataloaders(
        dataset_dir=data_dir,
        batch_size=batch_size,
        target_size=config.image_size,
        num_workers=config.num_workers
    )

    num_classes = len(class_names)
    logger.info("Classes detected (%d): %s", num_classes, class_names)
    logger.info("Split sizes -> Train: %d, Val: %d, Test: %d batches",
                len(train_loader), len(val_loader), len(test_loader))

    # Initialize model
    model = CycloneClassifier(
        num_classes=num_classes,
        architecture=architecture,
        pretrained=True
    ).to(device)

    criterion = nn.CrossEntropyLoss()
    optimizer = AdamW(model.parameters(), lr=lr, weight_decay=1e-4)
    scheduler = CosineAnnealingLR(optimizer, T_max=max(1, epochs), eta_min=1e-6)

    history = {
        "train_loss": [],
        "train_acc": [],
        "val_loss": [],
        "val_acc": []
    }

    best_val_loss = float("inf")
    best_weights = None

    for epoch in range(1, epochs + 1):
        # 1. Training Phase
        model.train()
        train_loss = 0.0
        train_correct = 0
        train_total = 0

        for images, labels, _ in train_loader:
            images = images.to(device)
            labels = labels.to(device)

            optimizer.zero_grad()
            outputs = model(images)
            loss = criterion(outputs, labels)
            loss.backward()
            optimizer.step()

            train_loss += loss.item() * images.size(0)
            _, preds = torch.max(outputs, 1)
            train_correct += (preds == labels).sum().item()
            train_total += labels.size(0)

        scheduler.step()

        epoch_train_loss = train_loss / max(1, train_total)
        epoch_train_acc = train_correct / max(1, train_total)

        # 2. Validation Phase
        model.eval()
        val_loss = 0.0
        val_correct = 0
        val_total = 0

        with torch.no_grad():
            for images, labels, _ in val_loader:
                images = images.to(device)
                labels = labels.to(device)

                outputs = model(images)
                loss = criterion(outputs, labels)

                val_loss += loss.item() * images.size(0)
                _, preds = torch.max(outputs, 1)
                val_correct += (preds == labels).sum().item()
                val_total += labels.size(0)

        epoch_val_loss = val_loss / max(1, val_total)
        epoch_val_acc = val_correct / max(1, val_total)

        history["train_loss"].append(round(epoch_train_loss, 4))
        history["train_acc"].append(round(epoch_train_acc, 4))
        history["val_loss"].append(round(epoch_val_loss, 4))
        history["val_acc"].append(round(epoch_val_acc, 4))

        logger.info(
            "Epoch %d/%d | Train Loss: %.4f, Acc: %.1f%% | Val Loss: %.4f, Acc: %.1f%%",
            epoch, epochs, epoch_train_loss, epoch_train_acc * 100, epoch_val_loss, epoch_val_acc * 100
        )

        if epoch_val_loss < best_val_loss:
            best_val_loss = epoch_val_loss
            best_weights = model.state_dict()

    # 3. Save Model Artifact
    save_path = Path(save_path)
    save_path.parent.mkdir(parents=True, exist_ok=True)

    artifact = {
        "state_dict": best_weights if best_weights is not None else model.state_dict(),
        "class_names": class_names,
        "num_classes": num_classes,
        "architecture": architecture,
        "image_size": list(config.image_size),
        "best_val_loss": round(best_val_loss, 4),
        "history": history
    }

    torch.save(artifact, save_path)
    logger.info("Model checkpoint successfully saved to: %s", save_path)

    # 4. Save Report
    report_path = Path(report_path)
    report_path.parent.mkdir(parents=True, exist_ok=True)
    report_data = {
        "task": "Task 3: Cyclone Satellite Image Classification",
        "architecture": architecture,
        "epochs": epochs,
        "batch_size": batch_size,
        "learning_rate": lr,
        "device": device,
        "class_names": class_names,
        "history": history,
        "best_val_loss": round(best_val_loss, 4)
    }
    with open(report_path, "w", encoding="utf-8") as f:
        json.dump(report_data, f, indent=2)

    return report_data


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Train Cyclone Image Classifier")
    parser.add_argument("--data-dir", type=str, required=True, help="Path to labeled images root directory")
    parser.add_argument("--epochs", type=int, default=5, help="Number of training epochs")
    parser.add_argument("--batch-size", type=int, default=8, help="Batch size")
    parser.add_argument("--lr", type=float, default=1e-4, help="Learning rate")
    parser.add_argument("--arch", type=str, default="mobilenet_v3_small", choices=["mobilenet_v3_small", "resnet18"])

    args = parser.parse_args()
    train_model(
        data_dir=Path(args.data_dir),
        epochs=args.epochs,
        batch_size=args.batch_size,
        lr=args.lr,
        architecture=args.arch
    )

