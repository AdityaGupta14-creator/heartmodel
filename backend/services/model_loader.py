from __future__ import annotations

import logging
from dataclasses import dataclass, field
from typing import Any

import joblib
import numpy as np
import pandas as pd
import shap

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


def encode_raw_dataframe(raw_df: pd.DataFrame, feature_columns: list[str]) -> pd.DataFrame:
    """Encode raw clinical rows into the exact 15-feature training column order.

    Uses `drop_first=False` followed by `.reindex(columns=feature_columns, fill_value=0)`
    so single-row inference preserves the identical `drop_first=True` baseline encoding
    used when training `LR.pkl` and `scaler.pkl`.
    """
    encoded = pd.get_dummies(raw_df, drop_first=False)
    aligned = encoded.reindex(columns=feature_columns, fill_value=0).astype(float)
    return aligned


@dataclass
class ModelBundle:
    model: Any
    scaler: Any
    feature_columns: list[str]
    dataset_df: pd.DataFrame | None
    explainer: Any | None
    explanation_available: bool
    explanation_note: str
    global_mean_abs_shap: dict[str, float] = field(default_factory=dict)
    positive_class_index: int | None = None
    supports_probability: bool = False
    prediction_history: list[dict[str, Any]] = field(default_factory=list)


def load_model_bundle() -> ModelBundle:
    """Load existing ML model, scaler, column schema, dataset, and SHAP explainer once."""
    model_path = resolve_artifact_path("LR.pkl")
    scaler_path = resolve_artifact_path("scaler.pkl")
    columns_path = resolve_artifact_path("columns.pkl")

    model = joblib.load(model_path)
    scaler = joblib.load(scaler_path)
    feature_columns = list(joblib.load(columns_path))

    if hasattr(scaler, "n_features_in_") and int(scaler.n_features_in_) != len(feature_columns):
        raise RuntimeError("Scaler feature dimensionality does not match column schema.")

    if hasattr(model, "n_features_in_") and int(model.n_features_in_) != len(feature_columns):
        raise RuntimeError("Model feature dimensionality does not match column schema.")

    supports_probability = callable(getattr(model, "predict_proba", None))
    positive_class_index: int | None = None
    if supports_probability and hasattr(model, "classes_"):
        classes = list(model.classes_)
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
            raw_features = dataset_df.drop(columns=["HeartDisease"])
            encoded_bg = encode_raw_dataframe(raw_features, feature_columns)
            scaled_bg = scaler.transform(encoded_bg)
            masker = shap.maskers.Independent(scaled_bg, max_samples=len(scaled_bg))
            explainer = shap.LinearExplainer(model, masker)

            shap_matrix = np.asarray(explainer.shap_values(scaled_bg), dtype=float)
            mean_abs = np.mean(np.abs(shap_matrix), axis=0)
            global_mean_abs_shap = {
                col: round(float(val), 6) for col, val in zip(feature_columns, mean_abs)
            }
            explanation_available = True
            explanation_note = (
                "SHAP LinearExplainer computed in log-odds space using the standardized "
                "heart.csv reference background (918 samples)."
            )
        else:
            zero_bg = np.zeros((1, len(feature_columns)), dtype=float)
            explainer = shap.LinearExplainer(model, zero_bg)
            explanation_available = True
            explanation_note = (
                "SHAP LinearExplainer computed in log-odds space relative to the scaler's "
                "standardized mean (zero vector)."
            )
    except Exception as exc:  # pragma: no cover - defensive fallback
        logger.warning("SHAP initialization failed: %s", exc)
        explainer = None
        explanation_available = False
        explanation_note = (
            "SHAP explanation engine could not be initialized for the loaded estimator."
        )

    logger.info(
        "Loaded model=%s features=%d predict_proba=%s shap=%s",
        type(model).__name__,
        len(feature_columns),
        supports_probability,
        explanation_available,
    )

    return ModelBundle(
        model=model,
        scaler=scaler,
        feature_columns=feature_columns,
        dataset_df=dataset_df,
        explainer=explainer,
        explanation_available=explanation_available,
        explanation_note=explanation_note,
        global_mean_abs_shap=global_mean_abs_shap,
        positive_class_index=positive_class_index,
        supports_probability=supports_probability,
    )
