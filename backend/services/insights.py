from __future__ import annotations

import json
from typing import Any

from .config import resolve_artifact_path
from .model_loader import FEATURE_DISPLAY_LABELS, ModelBundle


def build_global_feature_importance(bundle: ModelBundle) -> list[dict[str, Any]]:
    coefs = [float(c) for c in bundle.model.coef_[0]]
    means = [float(m) for m in bundle.scaler.mean_]
    scales = [float(s) for s in bundle.scaler.scale_]

    items = []
    for idx, feature in enumerate(bundle.feature_columns):
        coef = round(coefs[idx], 6)
        shap_imp = bundle.global_mean_abs_shap.get(feature)
        items.append(
            {
                "feature": feature,
                "label": FEATURE_DISPLAY_LABELS.get(feature, feature),
                "coefficient": coef,
                "absImportance": round(abs(coef), 4),
                "meanAbsShap": round(shap_imp, 4) if shap_imp is not None else None,
                "direction": "Positive (Higher Risk)" if coef >= 0 else "Negative (Lower Risk)",
                "scalerMean": round(means[idx], 4),
                "scalerScale": round(scales[idx], 4),
            }
        )

    items.sort(key=lambda item: item["absImportance"], reverse=True)
    return items


def get_model_insights(bundle: ModelBundle) -> dict[str, Any]:
    params = bundle.model.get_params() if hasattr(bundle.model, "get_params") else {}
    feature_importance = build_global_feature_importance(bundle)

    # Check if an explicit held-out test evaluation artifact exists (never compute from training rows)
    eval_data: dict[str, Any] | None = None
    try:
        eval_path = resolve_artifact_path("evaluation_metrics.json")
        with open(eval_path, "r", encoding="utf-8") as f:
            eval_data = json.load(f)
    except FileNotFoundError:
        eval_data = None

    full_pos_rate = 0.5534
    if bundle.dataset_df is not None and len(bundle.dataset_df) > 0:
        full_pos_rate = round(float((bundle.dataset_df["HeartDisease"] == 1).mean()), 4)

    baseline_roc = [
        {"fpr": 0.0, "baseline": 0.0},
        {"fpr": 0.25, "baseline": 0.25},
        {"fpr": 0.5, "baseline": 0.5},
        {"fpr": 0.75, "baseline": 0.75},
        {"fpr": 1.0, "baseline": 1.0},
    ]
    baseline_pr = [
        {"recall": 0.0, "baseline": full_pos_rate},
        {"recall": 0.25, "baseline": full_pos_rate},
        {"recall": 0.5, "baseline": full_pos_rate},
        {"recall": 0.75, "baseline": full_pos_rate},
        {"recall": 1.0, "baseline": full_pos_rate},
    ]

    evaluation_available = eval_data is not None

    metrics = (
        eval_data.get("metrics", {})
        if eval_data
        else {
            "accuracy": None,
            "precision": None,
            "recall": None,
            "f1Score": None,
            "rocAuc": None,
            "prAuc": None,
        }
    )

    return {
        "status": "success",
        "isLiveEvaluation": evaluation_available,
        "evaluationStatus": "verified" if evaluation_available else "unavailable",
        "evaluationNote": (
            eval_data.get("note", "Loaded from held-out evaluation artifact.")
            if eval_data
            else "No separate held-out test dataset or saved evaluation_metrics.json exists in the workspace. Metrics are intentionally omitted rather than recalculated on training data or fabricated."
        ),
        "artifactMeta": {
            "modelArtifact": "LR.pkl",
            "scalerArtifact": "scaler.pkl",
            "columnsArtifact": "columns.pkl",
            "estimator": type(bundle.model).__name__,
            "supportsProbability": bundle.supports_probability,
            "isPipeline": hasattr(bundle.model, "steps"),
            "classes": [int(c) for c in bundle.model.classes_]
            if hasattr(bundle.model, "classes_")
            else [0, 1],
            "params": {
                "penalty": params.get("penalty"),
                "C": params.get("C"),
                "solver": params.get("solver"),
            },
            "featureColumns": bundle.feature_columns,
            "intercept": round(float(bundle.model.intercept_[0]), 6),
        },
        "explanationAvailable": bundle.explanation_available,
        "explanationNote": bundle.explanation_note,
        "metrics": metrics,
        "confusionMatrix": eval_data.get("confusionMatrix") if eval_data else None,
        "rocCurve": eval_data.get("rocCurve") if eval_data else None,
        "prCurve": eval_data.get("prCurve") if eval_data else None,
        "baselineRocCurve": baseline_roc,
        "baselinePrCurve": baseline_pr,
        "featureImportance": feature_importance,
        "models": [
            {
                "id": "lr-pkl",
                "name": f"{type(bundle.model).__name__} (LR.pkl)",
                "status": (
                    "Verified Test Evaluation"
                    if evaluation_available
                    else "Loaded & Serving Predictions (No Saved Test Split Metrics)"
                ),
                "scaler": f"{type(bundle.scaler).__name__} ({len(bundle.feature_columns)} features)",
                "accuracy": metrics.get("accuracy"),
                "precision": metrics.get("precision"),
                "recall": metrics.get("recall"),
                "f1Score": metrics.get("f1Score"),
                "rocAuc": metrics.get("rocAuc"),
            }
        ],
    }
