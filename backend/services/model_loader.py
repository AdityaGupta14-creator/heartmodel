from __future__ import annotations

import json
import logging
from dataclasses import dataclass, field
from typing import Any

import joblib
import numpy as np
import pandas as pd
import shap
from sklearn.model_selection import train_test_split

from .config import resolve_artifact_path

logger = logging.getLogger("cardiopredict.loader")

FEATURE_DISPLAY_LABELS: dict[str, str] = {
    "Age": "Age (years)",
    "RestingBP": "Resting BP (mm Hg)",
    "Cholesterol": "Cholesterol (mg/dL)",
    "FastingBS": "Fasting Blood Sugar > 120",
    "MaxHR": "Max Heart Rate (bpm)",
    "Oldpeak": "ST Depression (Oldpeak)",
    "Sex_M": "Sex: Male",
    "ChestPainType_ATA": "Chest Pain: Atypical Angina",
    "ChestPainType_NAP": "Chest Pain: Non-Anginal",
    "ChestPainType_TA": "Chest Pain: Typical Angina",
    "RestingECG_Normal": "Resting ECG: Normal",
    "RestingECG_ST": "Resting ECG: ST-T Wave",
    "ExerciseAngina_Y": "Exercise-Induced Angina: Yes",
    "ST_Slope_Flat": "ST Slope: Flat",
    "ST_Slope_Up": "ST Slope: Upsloping",
}

DEFAULT_RAW_FEATURE_COLUMNS = [
    "Age",
    "Sex",
    "ChestPainType",
    "RestingBP",
    "Cholesterol",
    "FastingBS",
    "RestingECG",
    "MaxHR",
    "ExerciseAngina",
    "Oldpeak",
    "ST_Slope",
]


@dataclass
class ModelBundle:
    pipeline: Any
    preprocessor: Any
    classifier: Any
    raw_feature_columns: list[str]
    transformed_feature_columns: list[str]
    metadata: dict[str, Any]
    evaluation_metrics: dict[str, Any] | None
    dataset_df: pd.DataFrame | None
    explainer: Any | None
    explanation_available: bool
    explanation_note: str
    global_mean_abs_shap: dict[str, float] = field(default_factory=dict)
    positive_class_index: int | None = None
    supports_probability: bool = False
    prediction_history: list[dict[str, Any]] = field(default_factory=list)


def load_model_bundle() -> ModelBundle:
    """Load the recovered cardio_pipeline.pkl, metadata, evaluation results, and SHAP explainer once."""
    pipeline_path = resolve_artifact_path("cardio_pipeline.pkl")
    pipeline = joblib.load(pipeline_path)

    if not hasattr(pipeline, "named_steps") or "preprocessor" not in pipeline.named_steps or "classifier" not in pipeline.named_steps:
        raise RuntimeError("cardio_pipeline.pkl must contain 'preprocessor' and 'classifier' pipeline steps.")

    preprocessor = pipeline.named_steps["preprocessor"]
    classifier = pipeline.named_steps["classifier"]

    metadata: dict[str, Any] = {}
    try:
        metadata_path = resolve_artifact_path("cardio_metadata.json")
        with open(metadata_path, "r", encoding="utf-8") as f:
            metadata = json.load(f)
    except FileNotFoundError:
        logger.warning("cardio_metadata.json not found; using default raw feature ordering.")

    evaluation_metrics: dict[str, Any] | None = None
    try:
        eval_path = resolve_artifact_path("evaluation_metrics.json")
        with open(eval_path, "r", encoding="utf-8") as f:
            evaluation_metrics = json.load(f)
    except FileNotFoundError:
        logger.warning("evaluation_metrics.json not found; evaluation metrics remain disabled.")

    raw_feature_columns = list(metadata.get("rawFeatureColumns", DEFAULT_RAW_FEATURE_COLUMNS))
    transformed_feature_columns = [str(c) for c in preprocessor.get_feature_names_out()]

    supports_probability = callable(getattr(pipeline, "predict_proba", None))
    positive_class_index: int | None = None
    if supports_probability and hasattr(classifier, "classes_"):
        classes = list(classifier.classes_)
        if 1 in classes:
            positive_class_index = classes.index(1)

    dataset_df: pd.DataFrame | None = None
    try:
        dataset_path = resolve_artifact_path("heart.csv")
        dataset_df = pd.read_csv(dataset_path)
    except FileNotFoundError:
        logger.warning("Optional dataset file heart.csv not found; analytics disabled.")

    explainer = None
    explanation_available = False
    explanation_note = ""
    global_mean_abs_shap: dict[str, float] = {}

    try:
        if dataset_df is not None and "HeartDisease" in dataset_df.columns:
            split_cfg = metadata.get("split", {})
            test_size = float(split_cfg.get("testSize", 0.2))
            random_seed = int(split_cfg.get("randomSeed", 42))

            X_all = dataset_df[raw_feature_columns].copy()
            X_all["Oldpeak"] = X_all["Oldpeak"].astype(float)
            y_all = dataset_df["HeartDisease"].astype(int)

            # Use ONLY X_train as SHAP reference background so test samples stay untouched
            X_train_bg, _, _, _ = train_test_split(
                X_all, y_all, test_size=test_size, stratify=y_all, random_state=random_seed
            )
            transformed_bg = preprocessor.transform(X_train_bg)
            masker = shap.maskers.Independent(transformed_bg, max_samples=len(transformed_bg))
            explainer = shap.LinearExplainer(classifier, masker)

            shap_matrix = np.asarray(explainer.shap_values(transformed_bg), dtype=float)
            mean_abs = np.mean(np.abs(shap_matrix), axis=0)
            global_mean_abs_shap = {
                col: round(float(val), 6)
                for col, val in zip(transformed_feature_columns, mean_abs)
            }
            explanation_available = True
            explanation_note = (
                f"SHAP LinearExplainer computed in log-odds space over the clean imputed "
                f"training background ({len(X_train_bg)} X_train rows)."
            )
        else:
            zero_bg = np.zeros((1, len(transformed_feature_columns)), dtype=float)
            explainer = shap.LinearExplainer(classifier, zero_bg)
            explanation_available = True
            explanation_note = (
                "SHAP LinearExplainer computed in log-odds space relative to a zero reference vector."
            )
    except Exception as exc:  # pragma: no cover
        logger.warning("SHAP initialization failed: %s", exc)
        explainer = None
        explanation_available = False
        explanation_note = (
            "SHAP explanation engine could not be initialized for the loaded pipeline."
        )

    logger.info(
        "Loaded pipeline=%s estimator=%s raw_features=%d transformed_features=%d predict_proba=%s shap=%s",
        pipeline_path.name,
        type(classifier).__name__,
        len(raw_feature_columns),
        len(transformed_feature_columns),
        supports_probability,
        explanation_available,
    )

    return ModelBundle(
        pipeline=pipeline,
        preprocessor=preprocessor,
        classifier=classifier,
        raw_feature_columns=raw_feature_columns,
        transformed_feature_columns=transformed_feature_columns,
        metadata=metadata,
        evaluation_metrics=evaluation_metrics,
        dataset_df=dataset_df,
        explainer=explainer,
        explanation_available=explanation_available,
        explanation_note=explanation_note,
        global_mean_abs_shap=global_mean_abs_shap,
        positive_class_index=positive_class_index,
        supports_probability=supports_probability,
    )
