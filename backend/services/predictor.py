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
from .model_loader import FEATURE_DISPLAY_LABELS, ModelBundle, encode_raw_dataframe

MEDICAL_DISCLAIMER = (
    "Experimental ML prediction only — not a medical diagnosis. "
    "Feature contributions explain how the statistical model weighted inputs "
    "and do not represent causal relationships or independent medical risk factors."
)


def _preprocess_single(payload: HeartPredictionInput, bundle: ModelBundle) -> tuple[pd.DataFrame, np.ndarray]:
    raw_df = pd.DataFrame([payload.model_dump()])
    encoded_df = encode_raw_dataframe(raw_df, bundle.feature_columns)
    scaled_array = bundle.scaler.transform(encoded_df)
    return encoded_df, scaled_array


def _compute_shap_contributions(
    encoded_df: pd.DataFrame,
    scaled_array: np.ndarray,
    bundle: ModelBundle,
) -> tuple[float | None, float | None, list[FeatureContributionItem]]:
    if not bundle.explanation_available or bundle.explainer is None:
        return None, None, []

    shap_values = np.asarray(bundle.explainer.shap_values(scaled_array), dtype=float)
    row_shap = shap_values[0] if shap_values.ndim == 2 else shap_values

    raw_base = bundle.explainer.expected_value
    if isinstance(raw_base, (list, np.ndarray)):
        base_value = float(np.asarray(raw_base).ravel()[0])
    else:
        base_value = float(raw_base)

    decision_logit = None
    if callable(getattr(bundle.model, "decision_function", None)):
        decision_logit = round(float(bundle.model.decision_function(scaled_array)[0]), 6)

    row_encoded = encoded_df.iloc[0]
    items: list[FeatureContributionItem] = []
    for col, sv in zip(bundle.feature_columns, row_shap):
        val = round(float(sv), 4)
        items.append(
            FeatureContributionItem(
                feature=col,
                label=FEATURE_DISPLAY_LABELS.get(col, col),
                impact=val,
                shap_value=val,
                direction="risk" if val >= 0 else "protective",
                encoded_value=float(row_encoded[col]),
            )
        )

    items.sort(key=lambda item: abs(item.impact), reverse=True)
    return round(base_value, 6), decision_logit, items


def run_prediction(
    payload: HeartPredictionInput,
    bundle: ModelBundle,
    record_history: bool = True,
) -> PredictionResponse:
    encoded_df, scaled_array = _preprocess_single(payload, bundle)

    raw_pred = bundle.model.predict(scaled_array)[0]
    prediction = 1 if int(raw_pred) == 1 else 0

    probability: float | None = None
    if bundle.supports_probability and bundle.positive_class_index is not None:
        probs = bundle.model.predict_proba(scaled_array)[0]
        probability = round(float(probs[bundle.positive_class_index]), 6)

    base_value, _, contributions = _compute_shap_contributions(
        encoded_df, scaled_array, bundle
    )

    encoded_dict = {
        col: float(encoded_df.iloc[0][col]) for col in bundle.feature_columns
    }
    encoded_vector = [encoded_dict[col] for col in bundle.feature_columns]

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
        model_name=f"{type(bundle.model).__name__} (LR.pkl)",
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
            "sourceLabel": "FastAPI ML Backend (LR.pkl)",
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
    encoded_df, scaled_array = _preprocess_single(payload, bundle)

    raw_pred = bundle.model.predict(scaled_array)[0]
    prediction = 1 if int(raw_pred) == 1 else 0

    probability: float | None = None
    if bundle.supports_probability and bundle.positive_class_index is not None:
        probs = bundle.model.predict_proba(scaled_array)[0]
        probability = round(float(probs[bundle.positive_class_index]), 6)

    base_value, decision_logit, all_items = _compute_shap_contributions(
        encoded_df, scaled_array, bundle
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
            "model's predicted log-odds relative to the baseline; they are not causal effects "
            "or clinical risk guarantees."
        ),
    )
