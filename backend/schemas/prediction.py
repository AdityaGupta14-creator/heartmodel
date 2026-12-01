from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator


class HeartPredictionInput(BaseModel):
    """Exact clinical input schema matching heart.csv columns and training inputs."""

    model_config = ConfigDict(extra="forbid")

    Age: int = Field(..., ge=18, le=110, description="Patient age in years (18–110)")
    Sex: Literal["M", "F"] = Field(..., description="Biological sex: 'M' or 'F'")
    ChestPainType: Literal["ASY", "ATA", "NAP", "TA"] = Field(
        ..., description="Chest pain category: ASY, ATA, NAP, or TA"
    )
    RestingBP: int = Field(
        ..., ge=60, le=240, description="Resting systolic blood pressure in mm Hg"
    )
    Cholesterol: int = Field(
        ..., ge=50, le=650, description="Serum cholesterol in mg/dL"
    )
    FastingBS: Literal[0, 1] = Field(
        ..., description="Fasting blood sugar > 120 mg/dL (1 = True, 0 = False)"
    )
    RestingECG: Literal["Normal", "ST", "LVH"] = Field(
        ..., description="Resting ECG result: Normal, ST, or LVH"
    )
    MaxHR: int = Field(..., ge=50, le=220, description="Maximum heart rate achieved (bpm)")
    ExerciseAngina: Literal["N", "Y"] = Field(
        ..., description="Exercise-induced angina: 'N' or 'Y'"
    )
    Oldpeak: float = Field(
        ..., ge=-3.0, le=7.0, description="Exercise-induced ST depression (mm)"
    )
    ST_Slope: Literal["Up", "Flat", "Down"] = Field(
        ..., description="Slope of peak exercise ST segment: Up, Flat, or Down"
    )

    @field_validator("Age", "RestingBP", "Cholesterol", "MaxHR", "FastingBS", mode="before")
    @classmethod
    def reject_boolean_numbers(cls, value: Any) -> Any:
        if isinstance(value, bool):
            raise ValueError("Boolean values are not valid numeric clinical inputs.")
        return value

    @field_validator("Oldpeak", mode="before")
    @classmethod
    def reject_boolean_oldpeak(cls, value: Any) -> Any:
        if isinstance(value, bool):
            raise ValueError("Boolean values are not valid for Oldpeak.")
        return value


class FeatureContributionItem(BaseModel):
    feature: str
    label: str
    impact: float
    shap_value: float | None = None
    direction: Literal["risk", "protective"]
    encoded_value: float


class PredictionResponse(BaseModel):
    status: Literal["success"] = "success"
    prediction_id: str
    timestamp: str
    prediction: Literal[0, 1]
    prediction_label: str
    probability: float | None
    supports_probability: bool
    model_name: str
    input: HeartPredictionInput
    encoded_features: dict[str, float]
    encoded_vector: list[float]
    explanation_available: bool
    explanation_method: str
    shap_base_value: float | None = None
    feature_contributions: list[FeatureContributionItem]
    disclaimer: str


class ExplanationResponse(BaseModel):
    status: Literal["success"] = "success"
    prediction: Literal[0, 1]
    probability: float | None
    explanation_available: bool
    method: str
    base_value: float | None
    decision_logit: float | None
    positive_contributions: list[FeatureContributionItem]
    negative_contributions: list[FeatureContributionItem]
    all_contributions: list[FeatureContributionItem]
    interpretation_note: str
