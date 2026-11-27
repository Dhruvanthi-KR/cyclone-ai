"""
Model Architectures for Image Classification and Cyclone Eye Localization
SIH26070: Cyclone AI - Task 3
"""

from typing import Tuple, Optional, Dict, Any
import torch
import torch.nn as nn
from torchvision import models


class CycloneClassifier(nn.Module):
    """
    Lightweight Transfer-Learning Classifier for Satellite Imagery.
    Supports MobileNetV3-Small (default, ultra-fast CPU inference) and ResNet18.
    """

    def __init__(
        self,
        num_classes: int = 3,
        architecture: str = "mobilenet_v3_small",
        pretrained: bool = True
    ):
        super().__init__()
        self.architecture = architecture
        self.num_classes = num_classes

        if architecture == "mobilenet_v3_small":
            weights = models.MobileNet_V3_Small_Weights.DEFAULT if pretrained else None
            backbone = models.mobilenet_v3_small(weights=weights)
            in_features = backbone.classifier[0].in_features
            # Replace classifier head with regularization
            backbone.classifier = nn.Sequential(
                nn.Linear(in_features, 256),
                nn.Hardswish(),
                nn.Dropout(p=0.3),
                nn.Linear(256, num_classes)
            )
            self.model = backbone

        elif architecture == "resnet18":
            weights = models.ResNet18_Weights.DEFAULT if pretrained else None
            backbone = models.resnet18(weights=weights)
            in_features = backbone.fc.in_features
            backbone.fc = nn.Sequential(
                nn.Dropout(p=0.3),
                nn.Linear(in_features, num_classes)
            )
            self.model = backbone

        else:
            raise ValueError(f"Unsupported architecture: {architecture}. Choose 'mobilenet_v3_small' or 'resnet18'.")

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        """
        Forward pass. Returns raw logits of shape (batch_size, num_classes).
        """
        return self.model(x)

    def predict_proba(self, x: torch.Tensor) -> torch.Tensor:
        """
        Computes softmax class probabilities.
        """
        logits = self.forward(x)
        return torch.softmax(logits, dim=1)


class CycloneEyeLocalizationModel(nn.Module):
    """
    Interface and Architecture for Cyclone Eye Center Detection.
    Outputs:
      1. Normalized bounding box [x_min, y_min, x_max, y_max] in [0, 1]
      2. Confidence / presence probability of an organized eye wall in [0, 1]

    NOTE: Per SIH26070 Task 3 guidelines, this architecture is defined as a
    reproducible interface and will only be trained when verified ground-truth
    annotations (eye center coordinates or masks) are acquired.
    """

    def __init__(self, architecture: str = "mobilenet_v3_small", pretrained: bool = True):
        super().__init__()
        self.architecture = architecture

        if architecture == "mobilenet_v3_small":
            weights = models.MobileNet_V3_Small_Weights.DEFAULT if pretrained else None
            backbone = models.mobilenet_v3_small(weights=weights)
            in_features = backbone.classifier[0].in_features
            # Remove default classifier
            backbone.classifier = nn.Identity()
            self.features = backbone
        else:
            weights = models.ResNet18_Weights.DEFAULT if pretrained else None
            backbone = models.resnet18(weights=weights)
            in_features = backbone.fc.in_features
            backbone.fc = nn.Identity()
            self.features = backbone

        # Bounding box regression head (x_min, y_min, x_max, y_max)
        self.bbox_head = nn.Sequential(
            nn.Linear(in_features, 128),
            nn.ReLU(),
            nn.Linear(128, 4),
            nn.Sigmoid()  # Bound predictions to [0, 1]
        )

        # Eye presence classification head (Is an organized eye visible?)
        self.presence_head = nn.Sequential(
            nn.Linear(in_features, 64),
            nn.ReLU(),
            nn.Linear(64, 1),
            nn.Sigmoid()
        )

    def forward(self, x: torch.Tensor) -> Tuple[torch.Tensor, torch.Tensor]:
        feat = self.features(x)
        bbox = self.bbox_head(feat)
        presence = self.presence_head(feat)
        return bbox, presence

