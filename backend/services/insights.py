from __future__ import annotations

from typing import Any

from .model_loader import FEATURE_DISPLAY_LABELS, ModelBundle


def build_global_feature_importance(bundle: ModelBundle) -> list[dict[str, Any]]:
    coefs = [float(c) for c in bundle.classifier.coef_[0]]
    continuous_cols = set(
        bundle.metadata.get(
            "zeroImputedNumericalColumns", ["RestingBP", "Cholesterol"]
        )
        + bundle.metadata.get("continuousNumericalColumns", ["Age", "MaxHR", "Oldpeak"])
    )

    items = []
    for idx, feature in enumerate(bundle.transformed_feature_columns):
        coef = round(coefs[idx], 6)
        shap_imp = bundle.global_mean_abs_shap.get(feature)
        items.append(
            {
                "feature": feature,
                "label": FEATURE_DISPLAY_LABELS.get(feature, feature),
                "coefficient": coef,
                "absImportance": round(abs(coef), 4),
                "meanAbsShap": round(shap_imp, 4) if shap_imp is not None else None,
                "featureScaleType": "Standardized" if feature in continuous_cols else "Binary (0/1)",
                "direction": "Positive (Higher Risk)" if coef >= 0 else "Negative (Lower Risk)",
            }
        )

    items.sort(
        key=lambda item: (item["meanAbsShap"] if item["meanAbsShap"] is not None else item["absImportance"]),
        reverse=True,
    )
    return items


def get_model_insights(bundle: ModelBundle) -> dict[str, Any]:
    params = bundle.classifier.get_params() if hasattr(bundle.classifier, "get_params") else {}
    feature_importance = build_global_feature_importance(bundle)
    eval_data = bundle.evaluation_metrics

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
            "brierScore": None,
            "falseNegativeRate": None,
            "falsePositiveRate": None,
            "specificity": None,
        }
    )

    return {
        "status": "success",
        "isLiveEvaluation": evaluation_available,
        "evaluationStatus": "verified" if evaluation_available else "unavailable",
        "evaluationNote": (
            eval_data.get("note", "Loaded from held-out evaluation artifact.")
            if eval_data
            else "No separate held-out evaluation_metrics.json artifact was found."
        ),
        "artifactMeta": {
            "modelArtifact": "cardio_pipeline.pkl",
            "metadataArtifact": "cardio_metadata.json",
            "evaluationArtifact": "evaluation_metrics.json" if evaluation_available else None,
            "estimator": type(bundle.classifier).__name__,
            "supportsProbability": bundle.supports_probability,
            "isPipeline": hasattr(bundle.pipeline, "steps"),
            "classes": [int(c) for c in bundle.classifier.classes_]
            if hasattr(bundle.classifier, "classes_")
            else [0, 1],
            "params": {
                "C": params.get("C"),
                "solver": params.get("solver"),
                "max_iter": params.get("max_iter"),
                "random_state": params.get("random_state"),
            },
            "rawFeatureColumns": bundle.raw_feature_columns,
            "featureColumns": bundle.transformed_feature_columns,
            "intercept": round(float(bundle.classifier.intercept_[0]), 6),
            "split": bundle.metadata.get("split"),
            "targetMapping": bundle.metadata.get("targetMapping", {"0": "No Heart Disease", "1": "Heart Disease"}),
        },
        "explanationAvailable": bundle.explanation_available,
        "explanationNote": bundle.explanation_note,
        "metrics": metrics,
        "confusionMatrix": eval_data.get("confusionMatrix") if eval_data else None,
        "classificationReport": eval_data.get("classificationReport") if eval_data else None,
        "calibrationBins": eval_data.get("calibrationBins") if eval_data else None,
        "trainCrossValidation5Fold": eval_data.get("trainCrossValidation5Fold") if eval_data else None,
        "rocCurve": eval_data.get("rocCurve") if eval_data else None,
        "prCurve": eval_data.get("prCurve") if eval_data else None,
        "baselineRocCurve": baseline_roc,
        "baselinePrCurve": baseline_pr,
        "featureImportance": feature_importance,
        "models": [
            {
                "id": "cardio-pipeline-pkl",
                "name": "LogisticRegression Pipeline (cardio_pipeline.pkl)",
                "status": (
                    f"Verified Held-Out Evaluation (n={eval_data.get('testRows', 184)})"
                    if evaluation_available
                    else "Loaded & Serving Predictions"
                ),
                "scaler": f"ColumnTransformer + StandardScaler + OneHotEncoder ({len(bundle.transformed_feature_columns)} features)",
                "accuracy": metrics.get("accuracy"),
                "precision": metrics.get("precision"),
                "recall": metrics.get("recall"),
                "f1Score": metrics.get("f1Score"),
                "rocAuc": metrics.get("rocAuc"),
            }
        ],
    }
