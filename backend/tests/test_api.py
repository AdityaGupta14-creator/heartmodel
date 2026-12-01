from __future__ import annotations

import joblib
import numpy as np
import pandas as pd
import pytest
from fastapi.testclient import TestClient

from backend.main import app
from backend.services.config import resolve_artifact_path


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as test_client:
        yield test_client


def test_health_endpoint(client: TestClient):
    res = client.get("/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "ok"
    assert body["model_loaded"] is True
    assert body["estimator"] == "LogisticRegression"
    assert body["feature_count"] == 15
    assert body["supports_probability"] is True
    assert body["explanation_available"] is True
    assert body["dataset_loaded"] is True


def test_prediction_matches_original_training_pipeline(client: TestClient):
    """Verify FastAPI preprocessing + LR.pkl output matches direct pandas + scaler + LR."""
    df = pd.read_csv(resolve_artifact_path("heart.csv"))
    cols = joblib.load(resolve_artifact_path("columns.pkl"))
    scaler = joblib.load(resolve_artifact_path("scaler.pkl"))
    lr = joblib.load(resolve_artifact_path("LR.pkl"))

    full_encoded = (
        pd.get_dummies(df.drop(columns=["HeartDisease"]), drop_first=True)
        .reindex(columns=cols, fill_value=0)
        .astype(float)
    )
    pos_idx = list(lr.classes_).index(1)

    # Test diverse rows across categories (including reference baseline categories)
    sample_indices = [0, 1, 2, 3, 19, 20, 48]
    for idx in sample_indices:
        row = df.iloc[idx]
        if row["RestingBP"] < 60 or row["Cholesterol"] < 50:
            continue

        payload = {
            "Age": int(row["Age"]),
            "Sex": str(row["Sex"]),
            "ChestPainType": str(row["ChestPainType"]),
            "RestingBP": int(row["RestingBP"]),
            "Cholesterol": int(row["Cholesterol"]),
            "FastingBS": int(row["FastingBS"]),
            "RestingECG": str(row["RestingECG"]),
            "MaxHR": int(row["MaxHR"]),
            "ExerciseAngina": str(row["ExerciseAngina"]),
            "Oldpeak": float(row["Oldpeak"]),
            "ST_Slope": str(row["ST_Slope"]),
        }

        res = client.post("/predict", json=payload)
        assert res.status_code == 200
        body = res.json()

        expected_scaled = scaler.transform(full_encoded.iloc[[idx]])
        expected_pred = int(lr.predict(expected_scaled)[0])
        expected_prob = round(float(lr.predict_proba(expected_scaled)[0][pos_idx]), 6)

        assert body["status"] == "success"
        assert body["prediction"] == expected_pred
        assert body["supports_probability"] is True
        assert abs(body["probability"] - expected_prob) < 1e-5
        assert body["encoded_vector"] == [float(v) for v in full_encoded.iloc[idx].tolist()]
        assert body["explanation_available"] is True
        assert len(body["feature_contributions"]) == 15


def test_invalid_inputs_return_clear_validation_errors(client: TestClient):
    valid_base = {
        "Age": 54,
        "Sex": "M",
        "ChestPainType": "NAP",
        "RestingBP": 130,
        "Cholesterol": 230,
        "FastingBS": 0,
        "RestingECG": "Normal",
        "MaxHR": 145,
        "ExerciseAngina": "N",
        "Oldpeak": 0.6,
        "ST_Slope": "Up",
    }

    # Out-of-range age
    res_age = client.post("/predict", json={**valid_base, "Age": 5})
    assert res_age.status_code == 422

    # Invalid category
    res_cp = client.post("/predict", json={**valid_base, "ChestPainType": "INVALID"})
    assert res_cp.status_code == 422

    # Boolean passed as integer
    res_bool = client.post("/predict", json={**valid_base, "Age": True})
    assert res_bool.status_code == 422

    # Missing required field
    missing = dict(valid_base)
    del missing["ST_Slope"]
    res_missing = client.post("/predict", json=missing)
    assert res_missing.status_code == 422

    # Extra unknown field forbidden
    res_extra = client.post("/predict", json={**valid_base, "UnknownField": 123})
    assert res_extra.status_code == 422


def test_shap_explain_endpoint_additivity(client: TestClient):
    payload = {
        "Age": 61,
        "Sex": "M",
        "ChestPainType": "ASY",
        "RestingBP": 152,
        "Cholesterol": 284,
        "FastingBS": 1,
        "RestingECG": "ST",
        "MaxHR": 108,
        "ExerciseAngina": "Y",
        "Oldpeak": 2.4,
        "ST_Slope": "Flat",
    }
    res = client.post("/explain", json=payload)
    assert res.status_code == 200
    body = res.json()

    assert body["explanation_available"] is True
    assert len(body["all_contributions"]) == 15
    assert body["base_value"] is not None
    assert body["decision_logit"] is not None

    shap_sum = sum(item["shap_value"] for item in body["all_contributions"])
    assert abs((body["base_value"] + shap_sum) - body["decision_logit"]) < 0.01

    global_res = client.get("/explain/global")
    assert global_res.status_code == 200
    assert len(global_res.json()["features"]) == 15


def test_analytics_endpoint_real_dataset_counts(client: TestClient):
    res_all = client.get("/analytics", params={"exclude_zero_chol": False})
    assert res_all.status_code == 200
    data_all = res_all.json()
    assert data_all["metadata"]["totalRecords"] == 918
    assert data_all["metadata"]["filteredRecords"] == 918
    assert data_all["metadata"]["positiveCount"] == 508
    assert data_all["metadata"]["negativeCount"] == 410

    res_male = client.get("/analytics", params={"sex": "M", "exclude_zero_chol": False})
    assert res_male.status_code == 200
    assert res_male.json()["metadata"]["filteredRecords"] == 725


def test_model_insights_does_not_fabricate_test_metrics(client: TestClient):
    res = client.get("/model-insights")
    assert res.status_code == 200
    body = res.json()
    assert body["isLiveEvaluation"] is False
    assert body["metrics"]["accuracy"] is None
    assert body["metrics"]["precision"] is None
    assert body["metrics"]["recall"] is None
    assert body["metrics"]["f1Score"] is None
    assert body["confusionMatrix"] is None
    assert len(body["featureImportance"]) == 15


def test_history_and_cors_headers(client: TestClient):
    client.delete("/history")
    assert client.get("/history").json()["count"] == 0

    payload = {
        "Age": 45,
        "Sex": "F",
        "ChestPainType": "ATA",
        "RestingBP": 120,
        "Cholesterol": 210,
        "FastingBS": 0,
        "RestingECG": "Normal",
        "MaxHR": 165,
        "ExerciseAngina": "N",
        "Oldpeak": 0.0,
        "ST_Slope": "Up",
    }
    pred_res = client.post(
        "/predict",
        json=payload,
        headers={"Origin": "http://localhost:5173"},
    )
    assert pred_res.status_code == 200
    assert pred_res.headers.get("access-control-allow-origin") == "http://localhost:5173"

    hist = client.get("/history").json()
    assert hist["count"] == 1
    assert hist["records"][0]["prediction"] == pred_res.json()["prediction"]

    client.delete("/history")
    assert client.get("/history").json()["count"] == 0
