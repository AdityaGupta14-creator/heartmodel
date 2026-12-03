from __future__ import annotations

from typing import Any, Callable

import pandas as pd

from .model_loader import ModelBundle

CHEST_PAIN_META = [
    ("ASY", "Asymptomatic"),
    ("ATA", "Atypical Angina"),
    ("NAP", "Non-Anginal Pain"),
    ("TA", "Typical Angina"),
]

ST_SLOPE_META = [
    ("Up", "Upsloping"),
    ("Flat", "Flat"),
    ("Down", "Downsloping"),
]


def _bucket_counts(
    df: pd.DataFrame,
    col: str,
    bins: list[dict[str, Any]],
) -> list[dict[str, Any]]:
    results = []
    series = df[col]
    target = df["HeartDisease"]

    for b in bins:
        mask: Callable[[pd.Series], pd.Series] = b["mask"]
        matched = df[mask(series)]
        total = int(len(matched))
        positive = int((matched["HeartDisease"] == 1).sum()) if total > 0 else 0
        negative = total - positive
        results.append(
            {
                "bucket": b["label"],
                "rangeMin": b["min"],
                "rangeMax": b["max"],
                "total": total,
                "positive": positive,
                "negative": negative,
                "positiveRate": round((positive / total) * 100, 1) if total > 0 else 0.0,
            }
        )
    _ = target
    return results


def compute_dataset_analytics(
    bundle: ModelBundle,
    sex: str = "ALL",
    chest_pain: str = "ALL",
    fasting_bs: str = "ALL",
    exercise_angina: str = "ALL",
    outcome: str = "ALL",
    exclude_zero_chol: bool = True,
    min_age: int = 28,
    max_age: int = 77,
) -> dict[str, Any]:
    if bundle.dataset_df is None:
        raise FileNotFoundError("Dataset heart.csv is not available.")

    full_df = bundle.dataset_df
    df = full_df.copy()

    if sex != "ALL":
        df = df[df["Sex"] == sex]
    if chest_pain != "ALL":
        df = df[df["ChestPainType"] == chest_pain]
    if fasting_bs != "ALL":
        df = df[df["FastingBS"] == int(fasting_bs)]
    if exercise_angina != "ALL":
        df = df[df["ExerciseAngina"] == exercise_angina]
    if outcome != "ALL":
        df = df[df["HeartDisease"] == int(outcome)]
    if exclude_zero_chol:
        df = df[df["Cholesterol"] > 0]
    df = df[(df["Age"] >= min_age) & (df["Age"] <= max_age)]

    age_bins = [
        {"label": "28–34", "min": 28, "max": 34, "mask": lambda s: (s >= 28) & (s <= 34)},
        {"label": "35–44", "min": 35, "max": 44, "mask": lambda s: (s >= 35) & (s <= 44)},
        {"label": "45–54", "min": 45, "max": 54, "mask": lambda s: (s >= 45) & (s <= 54)},
        {"label": "55–64", "min": 55, "max": 64, "mask": lambda s: (s >= 55) & (s <= 64)},
        {"label": "65–74", "min": 65, "max": 74, "mask": lambda s: (s >= 65) & (s <= 74)},
        {"label": "75+", "min": 75, "max": 120, "mask": lambda s: s >= 75},
    ]

    chol_bins = []
    if not exclude_zero_chol:
        chol_bins.append({"label": "0 (Missing)", "min": 0, "max": 0, "mask": lambda s: s == 0})
    chol_bins.extend(
        [
            {"label": "< 160", "min": 1, "max": 159, "mask": lambda s: (s > 0) & (s < 160)},
            {"label": "160–199", "min": 160, "max": 199, "mask": lambda s: (s >= 160) & (s <= 199)},
            {"label": "200–239", "min": 200, "max": 239, "mask": lambda s: (s >= 200) & (s <= 239)},
            {"label": "240–279", "min": 240, "max": 279, "mask": lambda s: (s >= 240) & (s <= 279)},
            {"label": "280–319", "min": 280, "max": 319, "mask": lambda s: (s >= 280) & (s <= 319)},
            {"label": "320+", "min": 320, "max": 700, "mask": lambda s: s >= 320},
        ]
    )

    bp_bins = [
        {"label": "< 110", "min": 1, "max": 109, "mask": lambda s: (s > 0) & (s < 110)},
        {"label": "110–119", "min": 110, "max": 119, "mask": lambda s: (s >= 110) & (s <= 119)},
        {"label": "120–129", "min": 120, "max": 129, "mask": lambda s: (s >= 120) & (s <= 129)},
        {"label": "130–139", "min": 130, "max": 139, "mask": lambda s: (s >= 130) & (s <= 139)},
        {"label": "140–159", "min": 140, "max": 159, "mask": lambda s: (s >= 140) & (s <= 159)},
        {"label": "160+", "min": 160, "max": 260, "mask": lambda s: s >= 160},
    ]

    hr_bins = [
        {"label": "< 100", "min": 0, "max": 99, "mask": lambda s: s < 100},
        {"label": "100–119", "min": 100, "max": 119, "mask": lambda s: (s >= 100) & (s <= 119)},
        {"label": "120–139", "min": 120, "max": 139, "mask": lambda s: (s >= 120) & (s <= 139)},
        {"label": "140–159", "min": 140, "max": 159, "mask": lambda s: (s >= 140) & (s <= 159)},
        {"label": "160–179", "min": 160, "max": 179, "mask": lambda s: (s >= 160) & (s <= 179)},
        {"label": "180+", "min": 180, "max": 240, "mask": lambda s: s >= 180},
    ]

    total_filtered = int(len(df))
    pos_filtered = int((df["HeartDisease"] == 1).sum()) if total_filtered else 0
    neg_filtered = total_filtered - pos_filtered
    denom = total_filtered or 1

    heart_disease_distribution = [
        {
            "name": "Heart Disease (Class 1)",
            "key": "positive",
            "value": pos_filtered,
            "percentage": round((pos_filtered / denom) * 100, 1) if total_filtered else 0.0,
            "color": "#e11d48",
        },
        {
            "name": "No Heart Disease (Class 0)",
            "key": "negative",
            "value": neg_filtered,
            "percentage": round((neg_filtered / denom) * 100, 1) if total_filtered else 0.0,
            "color": "#0d9488",
        },
    ]

    chest_pain_analysis = []
    for code, name in CHEST_PAIN_META:
        sub = df[df["ChestPainType"] == code]
        tot = int(len(sub))
        pos = int((sub["HeartDisease"] == 1).sum()) if tot else 0
        chest_pain_analysis.append(
            {
                "code": code,
                "name": name,
                "total": tot,
                "positive": pos,
                "negative": tot - pos,
                "positiveRate": round((pos / tot) * 100, 1) if tot else 0.0,
            }
        )

    st_slope_analysis = []
    for code, name in ST_SLOPE_META:
        sub = df[df["ST_Slope"] == code]
        tot = int(len(sub))
        pos = int((sub["HeartDisease"] == 1).sum()) if tot else 0
        st_slope_analysis.append(
            {
                "code": code,
                "name": name,
                "total": tot,
                "positive": pos,
                "negative": tot - pos,
                "positiveRate": round((pos / tot) * 100, 1) if tot else 0.0,
            }
        )

    valid_bp = df[df["RestingBP"] > 0]
    valid_chol = df[df["Cholesterol"] > 0]

    cohort_averages = {
        "count": total_filtered,
        "positiveCount": pos_filtered,
        "negativeCount": neg_filtered,
        "positiveRate": round((pos_filtered / total_filtered) * 100, 1) if total_filtered else 0.0,
        "avgAge": round(float(df["Age"].mean()), 1) if total_filtered else 0.0,
        "avgBp": round(float(valid_bp["RestingBP"].mean()), 1) if len(valid_bp) else 0.0,
        "avgChol": round(float(valid_chol["Cholesterol"].mean()), 1) if len(valid_chol) else 0.0,
        "avgHr": round(float(df["MaxHR"].mean()), 1) if total_filtered else 0.0,
        "avgOldpeak": round(float(df["Oldpeak"].mean()), 2) if total_filtered else 0.0,
    }

    # Include compact numeric arrays for percentile comparison against individual patient values
    percentiles_reference = {
        "age": sorted(int(v) for v in df["Age"].tolist()),
        "bp": sorted(int(v) for v in valid_bp["RestingBP"].tolist()),
        "chol": sorted(int(v) for v in valid_chol["Cholesterol"].tolist()),
        "hr": sorted(int(v) for v in df["MaxHR"].tolist()),
    }

    full_pos = int((full_df["HeartDisease"] == 1).sum())
    full_total = int(len(full_df))

    return {
        "status": "success",
        "isLiveBackend": True,
        "sourceLabel": f"FastAPI Analytics Endpoint (heart.csv, {full_total} total records)",
        "metadata": {
            "fileName": "heart.csv",
            "totalRecords": full_total,
            "filteredRecords": total_filtered,
            "featureCount": 11,
            "encodedFeatureCount": len(bundle.transformed_feature_columns),
            "positiveCount": full_pos,
            "negativeCount": full_total - full_pos,
            "positiveRate": round(full_pos / full_total, 4) if full_total else 0.0,
            "zeroCholesterolCount": int((full_df["Cholesterol"] == 0).sum()),
            "zeroRestingBpCount": int((full_df["RestingBP"] == 0).sum()),
        },
        "cohortAverages": cohort_averages,
        "percentilesReference": percentiles_reference,
        "charts": {
            "age_distribution": _bucket_counts(df, "Age", age_bins),
            "cholesterol_distribution": _bucket_counts(df, "Cholesterol", chol_bins),
            "resting_bp_distribution": _bucket_counts(df, "RestingBP", bp_bins),
            "max_hr_distribution": _bucket_counts(df, "MaxHR", hr_bins),
            "heart_disease_distribution": heart_disease_distribution,
            "chest_pain_analysis": chest_pain_analysis,
            "st_slope_analysis": st_slope_analysis,
        },
    }
