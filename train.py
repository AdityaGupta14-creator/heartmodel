"""Reproducible training and evaluation pipeline for CardioPredict.

Rebuilds the heart disease classification pipeline from `heart.csv` without
modifying or overwriting the original legacy artifacts (`LR.pkl`, `scaler.pkl`,
`columns.pkl`). All preprocessing (zero-value imputation for physiological
measurements, standard scaling of continuous features, and one-hot encoding of
categoricals) is encapsulated inside a single `sklearn.pipeline.Pipeline` and
fitted strictly on the stratified training split (`X_train`).
"""

from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd
import sklearn
from sklearn.calibration import calibration_curve
from sklearn.compose import ColumnTransformer
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    average_precision_score,
    brier_score_loss,
    classification_report,
    confusion_matrix,
    f1_score,
    precision_recall_curve,
    precision_score,
    recall_score,
    roc_auc_score,
    roc_curve,
)
from sklearn.model_selection import StratifiedKFold, cross_validate, train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

PROJECT_ROOT = Path(__file__).resolve().parent
DATASET_PATH = PROJECT_ROOT / "heart.csv"
PIPELINE_OUTPUT_PATH = PROJECT_ROOT / "cardio_pipeline.pkl"
METADATA_OUTPUT_PATH = PROJECT_ROOT / "cardio_metadata.json"
EVAL_OUTPUT_PATH = PROJECT_ROOT / "evaluation_metrics.json"
TEST_SPLIT_OUTPUT_PATH = PROJECT_ROOT / "backups" / "heldout_test_split.csv"

RANDOM_SEED = 42
TEST_SIZE = 0.2

TARGET_COLUMN = "HeartDisease"
TARGET_MAPPING = {
    "0": "No Heart Disease",
    "1": "Heart Disease",
}
POSITIVE_CLASS = 1

RAW_FEATURE_COLUMNS = [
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

ZERO_IMPUTED_NUMERICAL_COLUMNS = ["RestingBP", "Cholesterol"]
CONTINUOUS_NUMERICAL_COLUMNS = ["Age", "MaxHR", "Oldpeak"]
BINARY_PASSTHROUGH_COLUMNS = ["FastingBS"]
CATEGORICAL_COLUMNS = [
    "Sex",
    "ChestPainType",
    "RestingECG",
    "ExerciseAngina",
    "ST_Slope",
]


def build_training_pipeline(random_seed: int = RANDOM_SEED) -> Pipeline:
    """Create the leak-free preprocessing + LogisticRegression pipeline."""
    zero_imputed_transformer = Pipeline(
        steps=[
            ("imputer", SimpleImputer(missing_values=0, strategy="median")),
            ("scaler", StandardScaler()),
        ]
    )

    continuous_transformer = Pipeline(
        steps=[
            ("scaler", StandardScaler()),
        ]
    )

    categorical_transformer = OneHotEncoder(
        drop="first",
        handle_unknown="ignore",
        sparse_output=False,
    )

    preprocessor = ColumnTransformer(
        transformers=[
            ("zero_imputed_num", zero_imputed_transformer, ZERO_IMPUTED_NUMERICAL_COLUMNS),
            ("continuous_num", continuous_transformer, CONTINUOUS_NUMERICAL_COLUMNS),
            ("binary_num", "passthrough", BINARY_PASSTHROUGH_COLUMNS),
            ("categorical", categorical_transformer, CATEGORICAL_COLUMNS),
        ],
        remainder="drop",
        verbose_feature_names_out=False,
    )

    classifier = LogisticRegression(
        C=1.0,
        solver="lbfgs",
        max_iter=1000,
        random_state=random_seed,
    )

    return Pipeline(
        steps=[
            ("preprocessor", preprocessor),
            ("classifier", classifier),
        ]
    )


def _sample_curve(x_vals: np.ndarray, y_vals: np.ndarray, max_points: int = 25) -> list[tuple[float, float]]:
    if len(x_vals) <= max_points:
        indices = np.arange(len(x_vals))
    else:
        indices = np.unique(np.linspace(0, len(x_vals) - 1, num=max_points, dtype=int))
    return [(round(float(x_vals[i]), 4), round(float(y_vals[i]), 4)) for i in indices]


def train_and_evaluate() -> dict[str, Any]:
    df = pd.read_csv(DATASET_PATH)

    # Preserve exact raw feature ordering and continuous float64 dtype for Oldpeak
    X = df[RAW_FEATURE_COLUMNS].copy()
    X["Oldpeak"] = X["Oldpeak"].astype(float)
    y = df[TARGET_COLUMN].astype(int)

    # Stratified split with fixed random seed; test set stays completely untouched until final evaluation
    X_train, X_test, y_train, y_test = train_test_split(
        X,
        y,
        test_size=TEST_SIZE,
        stratify=y,
        random_state=RANDOM_SEED,
    )

    # Cross-validation strictly inside X_train to check pipeline stability without touching X_test
    cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=RANDOM_SEED)
    cv_results = cross_validate(
        build_training_pipeline(RANDOM_SEED),
        X_train,
        y_train,
        cv=cv,
        scoring=["accuracy", "precision", "recall", "f1", "roc_auc"],
    )

    cv_summary = {
        metric: {
            "mean": round(float(np.mean(cv_results[f"test_{metric}"])), 4),
            "std": round(float(np.std(cv_results[f"test_{metric}"])), 4),
        }
        for metric in ["accuracy", "precision", "recall", "f1", "roc_auc"]
    }

    # Fit final pipeline exclusively on X_train
    pipeline = build_training_pipeline(RANDOM_SEED)
    pipeline.fit(X_train, y_train)

    # Single independent evaluation on untouched X_test
    classifier = pipeline.named_steps["classifier"]
    classes = list(classifier.classes_)
    pos_idx = classes.index(POSITIVE_CLASS)

    y_pred = pipeline.predict(X_test)
    y_prob = pipeline.predict_proba(X_test)[:, pos_idx]

    cm = confusion_matrix(y_test, y_pred, labels=[0, 1])
    tn, fp, fn, tp = (int(v) for v in cm.ravel())

    fnr = fn / (fn + tp) if (fn + tp) > 0 else 0.0
    fpr = fp / (fp + tn) if (fp + tn) > 0 else 0.0
    specificity = tn / (tn + fp) if (tn + fp) > 0 else 0.0

    accuracy = float(accuracy_score(y_test, y_pred))
    precision = float(precision_score(y_test, y_pred, pos_label=POSITIVE_CLASS))
    recall = float(recall_score(y_test, y_pred, pos_label=POSITIVE_CLASS))
    f1 = float(f1_score(y_test, y_pred, pos_label=POSITIVE_CLASS))
    roc_auc = float(roc_auc_score(y_test, y_prob))
    pr_auc = float(average_precision_score(y_test, y_prob))
    brier = float(brier_score_loss(y_test, y_prob))

    cls_report_dict = classification_report(
        y_test, y_pred, target_names=["No Heart Disease (0)", "Heart Disease (1)"], output_dict=True
    )
    cls_report_text = classification_report(
        y_test, y_pred, target_names=["No Heart Disease (0)", "Heart Disease (1)"], digits=4
    )

    fpr_curve, tpr_curve, _ = roc_curve(y_test, y_prob, pos_label=POSITIVE_CLASS)
    roc_points = [
        {"fpr": x, "tpr": y_val, "baseline": x}
        for x, y_val in _sample_curve(fpr_curve, tpr_curve, max_points=30)
    ]

    pr_prec, pr_rec, _ = precision_recall_curve(y_test, y_prob, pos_label=POSITIVE_CLASS)
    test_prevalence = round(float(y_test.mean()), 4)
    # precision_recall_curve returns recall descending; sort ascending for chart rendering
    order = np.argsort(pr_rec)
    pr_points = [
        {"recall": r_val, "precision": p_val, "baseline": test_prevalence}
        for r_val, p_val in _sample_curve(pr_rec[order], pr_prec[order], max_points=30)
    ]

    prob_true, prob_pred = calibration_curve(y_test, y_prob, n_bins=5, strategy="quantile")
    calibration_bins = [
        {
            "bin": idx + 1,
            "meanPredicted": round(float(pp), 4),
            "actualFraction": round(float(pt), 4),
            "gap": round(float(pp - pt), 4),
        }
        for idx, (pt, pp) in enumerate(zip(prob_true, prob_pred))
    ]

    preprocessor = pipeline.named_steps["preprocessor"]
    transformed_feature_names = [str(c) for c in preprocessor.get_feature_names_out()]

    # Save complete new pipeline artifact (without overwriting LR.pkl, scaler.pkl, columns.pkl)
    joblib.dump(pipeline, PIPELINE_OUTPUT_PATH)

    # Save untouched test split for audit reproducibility
    TEST_SPLIT_OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    test_df = X_test.copy()
    test_df[TARGET_COLUMN] = y_test
    test_df.to_csv(TEST_SPLIT_OUTPUT_PATH, index=False)

    trained_at = datetime.now(timezone.utc).isoformat()

    metadata = {
        "artifact": PIPELINE_OUTPUT_PATH.name,
        "trainedAt": trained_at,
        "sklearnVersion": sklearn.__version__,
        "algorithm": type(classifier).__name__,
        "hyperparameters": {
            "C": classifier.C,
            "solver": classifier.solver,
            "max_iter": classifier.max_iter,
            "random_state": RANDOM_SEED,
        },
        "dataset": {
            "file": DATASET_PATH.name,
            "totalRows": int(len(df)),
            "duplicates": int(df.duplicated().sum()),
            "nanValues": int(df.isna().sum().sum()),
            "zeroRestingBPCount": int((df["RestingBP"] == 0).sum()),
            "zeroCholesterolCount": int((df["Cholesterol"] == 0).sum()),
            "classCounts": {str(k): int(v) for k, v in y.value_counts().to_dict().items()},
        },
        "split": {
            "strategy": "Stratified train/test split",
            "testSize": TEST_SIZE,
            "randomSeed": RANDOM_SEED,
            "trainRows": int(len(X_train)),
            "testRows": int(len(X_test)),
            "trainPositiveCount": int((y_train == POSITIVE_CLASS).sum()),
            "trainNegativeCount": int((y_train == 0).sum()),
            "testPositiveCount": int((y_test == POSITIVE_CLASS).sum()),
            "testNegativeCount": int((y_test == 0).sum()),
        },
        "rawFeatureColumns": RAW_FEATURE_COLUMNS,
        "transformedFeatureColumns": transformed_feature_names,
        "categoricalColumns": CATEGORICAL_COLUMNS,
        "zeroImputedNumericalColumns": ZERO_IMPUTED_NUMERICAL_COLUMNS,
        "continuousNumericalColumns": CONTINUOUS_NUMERICAL_COLUMNS,
        "binaryPassthroughColumns": BINARY_PASSTHROUGH_COLUMNS,
        "targetColumn": TARGET_COLUMN,
        "targetMapping": TARGET_MAPPING,
        "positiveClass": POSITIVE_CLASS,
        "oldpeakDtype": str(X["Oldpeak"].dtype),
    }

    with open(METADATA_OUTPUT_PATH, "w", encoding="utf-8") as f:
        json.dump(metadata, f, indent=2)

    evaluation_payload = {
        "artifact": PIPELINE_OUTPUT_PATH.name,
        "evaluatedAt": trained_at,
        "testRows": int(len(X_test)),
        "trainRows": int(len(X_train)),
        "randomSeed": RANDOM_SEED,
        "positiveClass": POSITIVE_CLASS,
        "targetMapping": TARGET_MAPPING,
        "note": (
            f"Verified evaluation of newly trained {PIPELINE_OUTPUT_PATH.name} on an "
            f"untouched stratified held-out test set ({len(X_test)} rows, seed={RANDOM_SEED}). "
            "All preprocessing was fitted exclusively on X_train."
        ),
        "metrics": {
            "accuracy": round(accuracy, 4),
            "precision": round(precision, 4),
            "recall": round(recall, 4),
            "f1Score": round(f1, 4),
            "rocAuc": round(roc_auc, 4),
            "prAuc": round(pr_auc, 4),
            "brierScore": round(brier, 4),
            "falseNegativeRate": round(fnr, 4),
            "falsePositiveRate": round(fpr, 4),
            "specificity": round(specificity, 4),
        },
        "confusionMatrix": {"tn": tn, "fp": fp, "fn": fn, "tp": tp},
        "classificationReport": cls_report_dict,
        "classificationReportText": cls_report_text,
        "calibrationBins": calibration_bins,
        "trainCrossValidation5Fold": cv_summary,
        "rocCurve": roc_points,
        "prCurve": pr_points,
    }

    with open(EVAL_OUTPUT_PATH, "w", encoding="utf-8") as f:
        json.dump(evaluation_payload, f, indent=2)

    return evaluation_payload


if __name__ == "__main__":
    results = train_and_evaluate()
    print("=== CardioPredict Pipeline Recovery Complete ===")
    print("Saved:", PIPELINE_OUTPUT_PATH.name, METADATA_OUTPUT_PATH.name, EVAL_OUTPUT_PATH.name)
    print("Train 5-fold CV:", json.dumps(results["trainCrossValidation5Fold"], indent=2))
    print("Untouched Test Metrics:", json.dumps(results["metrics"], indent=2))
    print("Confusion Matrix:", results["confusionMatrix"])
    print("Calibration Bins:", json.dumps(results["calibrationBins"], indent=2))
    print("\nClassification Report:\n" + results["classificationReportText"])
