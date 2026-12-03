from __future__ import annotations

from datetime import datetime, timezone
from typing import Any
from uuid import uuid4

import numpy as np
import pandas as pd

from ..schemas.prediction import (
    ExplanationResponse,
    FeatureContributionItem,
    HeartPredictionInput,
    PredictionResponse,
)
from .model_loader import FEATURE_DISPLAY_LABELS, ModelBundle

MEDICAL_DISCLAIMER = (
    "Experimental ML prediction only — not a medical diagnosis. "
    "Feature contributions explain how the statistical pipeline weighted inputs "
    "and do not represent causal relationships or independent medical risk factors."
)


def _prepare_raw_dataframe(payload: HeartPredictionInput, bundle: ModelBundle) -> pd.DataFrame:
    """Build single-row DataFrame preserving exact training column order and float Oldpeak."""
    raw_dict = payload.model_dump()
    raw_df = pd.DataFrame([raw_dict])[bundle.raw_feature_columns].copy()
    raw_df["Oldpeak"] = raw_df["Oldpeak"].astype(float)
    return raw_df


def _compute_shap_contributions(
    transformed_array: np.ndarray,
    bundle: ModelBundle,
) -> tuple[float | None, float | None, list[FeatureContributionItem]]:
    if not bundle.explanation_available or bundle.explainer is None:
        return None, None, []

    shap_values = np.asarray(bundle.explainer.shap_values(transformed_array), dtype=float)
    row_shap = shap_values[0] if shap_values.ndim == 2 else shap_values

    raw_base = bundle.explainer.expected_value
    if isinstance(raw_base, (list, np.ndarray)):
        base_value = float(np.asarray(raw_base).ravel()[0])
    else:
        base_value = float(raw_base)

    decision_logit = None
    if callable(getattr(bundle.classifier, "decision_function", None)):
        decision_logit = round(float(bundle.classifier.decision_function(transformed_array)[0]), 6)

    row_vals = transformed_array[0]
    items: list[FeatureContributionItem] = []
    for idx, col in enumerate(bundle.transformed_feature_columns):
        sv = round(float(row_shap[idx]), 4)
        items.append(
            FeatureContributionItem(
                feature=col,
                label=FEATURE_DISPLAY_LABELS.get(col, col),
                impact=sv,
                shap_value=sv,
                direction="risk" if sv >= 0 else "protective",
                encoded_value=round(float(row_vals[idx]), 4),
            )
        )

    items.sort(key=lambda item: abs(item.impact), reverse=True)
    return round(base_value, 6), decision_logit, items


def run_prediction(
    payload: HeartPredictionInput,
    bundle: ModelBundle,
    record_history: bool = True,
) -> PredictionResponse:
    raw_df = _prepare_raw_dataframe(payload, bundle)
    transformed_array = bundle.preprocessor.transform(raw_df)

    raw_pred = bundle.pipeline.predict(raw_df)[0]
    prediction = 1 if int(raw_pred) == 1 else 0

    probability: float | None = None
    if bundle.supports_probability and bundle.positive_class_index is not None:
        probs = bundle.pipeline.predict_proba(raw_df)[0]
        probability = round(float(probs[bundle.positive_class_index]), 6)

    base_value, _, contributions = _compute_shap_contributions(transformed_array, bundle)

    encoded_dict = {
        col: round(float(transformed_array[0, idx]), 4)
        for idx, col in enumerate(bundle.transformed_feature_columns)
    }
    encoded_vector = [encoded_dict[col] for col in bundle.transformed_feature_columns]

    pred_id = f"PRED-{uuid4().hex[:8].upper()}"
    timestamp = datetime.now(timezone.utc).isoformat()
    label = (
        "Elevated Heart Disease Risk Pattern"
        if prediction == 1
        else "Lower Heart Disease Risk Pattern"
    )

    response = PredictionResponse(
        status="success",
        prediction_id=pred_id,
        timestamp=timestamp,
        prediction=prediction,
        prediction_label=label,
        probability=probability,
        supports_probability=bundle.supports_probability and probability is not None,
        model_name=f"{type(bundle.classifier).__name__} Pipeline (cardio_pipeline.pkl)",
        input=payload,
        encoded_features=encoded_dict,
        encoded_vector=encoded_vector,
        explanation_available=bundle.explanation_available,
        explanation_method="SHAP LinearExplainer (log-odds)" if bundle.explanation_available else "Unavailable",
        shap_base_value=base_value,
        feature_contributions=contributions,
        disclaimer=MEDICAL_DISCLAIMER,
    )

    if record_history:
        history_entry: dict[str, Any] = {
            "id": response.prediction_id,
            "createdAt": response.timestamp,
            "isMock": False,
            "isDemoRecord": False,
            "sourceLabel": "FastAPI ML Backend (cardio_pipeline.pkl)",
            "modelName": response.model_name,
            "prediction": response.prediction,
            "prediction_label": response.prediction_label,
            "probability": response.probability,
            "input": payload.model_dump(),
            "encodedFeatures": encoded_dict,
            "encodedVector": encoded_vector,
            "explanationAvailable": response.explanation_available,
            "shapBaseValue": response.shap_base_value,
            "featureContributions": [c.model_dump() for c in contributions],
        }
        bundle.prediction_history.insert(0, history_entry)
        del bundle.prediction_history[100:]

    return response


def run_explanation(payload: HeartPredictionInput, bundle: ModelBundle) -> ExplanationResponse:
    raw_df = _prepare_raw_dataframe(payload, bundle)
    transformed_array = bundle.preprocessor.transform(raw_df)

    raw_pred = bundle.pipeline.predict(raw_df)[0]
    prediction = 1 if int(raw_pred) == 1 else 0

    probability: float | None = None
    if bundle.supports_probability and bundle.positive_class_index is not None:
        probs = bundle.pipeline.predict_proba(raw_df)[0]
        probability = round(float(probs[bundle.positive_class_index]), 6)

    base_value, decision_logit, all_items = _compute_shap_contributions(
        transformed_array, bundle
    )

    positive_items = [item for item in all_items if item.impact > 0]
    negative_items = [item for item in all_items if item.impact < 0]

    return ExplanationResponse(
        status="success",
        prediction=prediction,
        probability=probability,
        explanation_available=bundle.explanation_available,
        method="SHAP LinearExplainer (log-odds)" if bundle.explanation_available else "Unavailable",
        base_value=base_value,
        decision_logit=decision_logit,
        positive_contributions=positive_items,
        negative_contributions=negative_items,
        all_contributions=all_items,
        interpretation_note=(
            f"{bundle.explanation_note} Contributions reflect how each feature shifts this "
            "model's predicted log-odds relative to the training baseline; they are not causal effects "
            "or clinical risk guarantees."
        ),
    )
