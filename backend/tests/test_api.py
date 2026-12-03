from __future__ import annotations

import hashlib
import json

import joblib
import pandas as pd
import pytest
from fastapi.testclient import TestClient
from sklearn.pipeline import Pipeline

from backend.main import app
from backend.services.config import PROJECT_ROOT, resolve_artifact_path


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as test_client:
        yield test_client


def test_original_artifacts_backed_up_and_unmodified():
    backup_dir = PROJECT_ROOT / "backups" / "original_artifacts"
    for filename in ["LR.pkl", "scaler.pkl", "columns.pkl"]:
        orig = PROJECT_ROOT / filename
        backup = backup_dir / filename
        assert orig.exists()
        assert backup.exists()
        assert hashlib.sha256(orig.read_bytes()).hexdigest() == hashlib.sha256(
            backup.read_bytes()
        ).hexdigest()


def test_pipeline_loading_and_health_endpoint(client: TestClient):
    pipeline = joblib.load(resolve_artifact_path("cardio_pipeline.pkl"))
    assert isinstance(pipeline, Pipeline)
    assert "preprocessor" in pipeline.named_steps
    assert "classifier" in pipeline.named_steps

    res = client.get("/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "ok"
    assert body["model_loaded"] is True
    assert body["artifact"] == "cardio_pipeline.pkl"
    assert body["is_pipeline"] is True
    assert body["estimator"] == "LogisticRegression"
    assert body["raw_feature_count"] == 11
    assert body["feature_count"] == 15
    assert body["supports_probability"] is True
    assert body["explanation_available"] is True
    assert body["evaluation_available"] is True
    assert body["dataset_loaded"] is True


def test_direct_pipeline_and_api_prediction_consistency(client: TestClient):
    """Verify FastAPI POST /predict matches direct cardio_pipeline.predict / predict_proba."""
    pipeline = joblib.load(resolve_artifact_path("cardio_pipeline.pkl"))
    with open(resolve_artifact_path("cardio_metadata.json"), "r", encoding="utf-8") as f:
        meta = json.load(f)

    raw_cols = meta["rawFeatureColumns"]
    test_df = pd.read_csv(PROJECT_ROOT / "backups" / "heldout_test_split.csv")
    pos_idx = list(pipeline.named_steps["classifier"].classes_).index(1)

    tested = 0
    for _, row in test_df.iterrows():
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

        raw_df = pd.DataFrame([payload])[raw_cols].copy()
        raw_df["Oldpeak"] = raw_df["Oldpeak"].astype(float)
        expected_pred = int(pipeline.predict(raw_df)[0])
        expected_prob = round(float(pipeline.predict_proba(raw_df)[0][pos_idx]), 6)

        assert body["status"] == "success"
        assert body["prediction"] == expected_pred
        assert body["supports_probability"] is True
        assert abs(body["probability"] - expected_prob) < 1e-6
        assert len(body["encoded_vector"]) == 15
        assert len(body["feature_contributions"]) == 15

        tested += 1
        if tested >= 15:
            break

    assert tested == 15


def test_feature_ordering_invariance(client: TestClient):
    """Permuted JSON key order must produce identical transformed features and predictions."""
    canonical = {
        "Age": 57,
        "Sex": "M",
        "ChestPainType": "ASY",
        "RestingBP": 140,
        "Cholesterol": 250,
        "FastingBS": 1,
        "RestingECG": "ST",
        "MaxHR": 122,
        "ExerciseAngina": "Y",
        "Oldpeak": 1.7,
        "ST_Slope": "Flat",
    }
    reversed_order = {k: canonical[k] for k in reversed(list(canonical.keys()))}

    r1 = client.post("/predict", json=canonical)
    r2 = client.post("/predict", json=reversed_order)
    assert r1.status_code == 200
    assert r2.status_code == 200
    assert r1.json()["prediction"] == r2.json()["prediction"]
    assert r1.json()["probability"] == r2.json()["probability"]
    assert r1.json()["encoded_vector"] == r2.json()["encoded_vector"]


def test_oldpeak_preserves_continuous_decimal_values(client: TestClient):
    """Oldpeak=0.2 and Oldpeak=0.8 must NOT truncate to 0 and must yield distinct probabilities."""
    base = {
        "Age": 55,
        "Sex": "M",
        "ChestPainType": "NAP",
        "RestingBP": 130,
        "Cholesterol": 230,
        "FastingBS": 0,
        "RestingECG": "Normal",
        "MaxHR": 140,
        "ExerciseAngina": "N",
        "ST_Slope": "Flat",
    }
    res_low = client.post("/predict", json={**base, "Oldpeak": 0.2})
    res_high = client.post("/predict", json={**base, "Oldpeak": 0.8})
    assert res_low.status_code == 200
    assert res_high.status_code == 200

    b_low = res_low.json()
    b_high = res_high.json()
    assert b_low["encoded_features"]["Oldpeak"] != b_high["encoded_features"]["Oldpeak"]
    assert b_high["probability"] > b_low["probability"]


def test_invalid_inputs_and_missing_features_rejected(client: TestClient):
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

    assert client.post("/predict", json={**valid_base, "Age": 5}).status_code == 422
    assert client.post("/predict", json={**valid_base, "RestingBP": 0}).status_code == 422
    assert client.post("/predict", json={**valid_base, "Cholesterol": 0}).status_code == 422
    assert client.post("/predict", json={**valid_base, "ChestPainType": "INVALID"}).status_code == 422
    assert client.post("/predict", json={**valid_base, "Age": True}).status_code == 422
    assert client.post("/predict", json={**valid_base, "UnknownField": 123}).status_code == 422

    missing = dict(valid_base)
    del missing["ST_Slope"]
    assert client.post("/predict", json=missing).status_code == 422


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


def test_analytics_and_verified_model_insights(client: TestClient):
    res_all = client.get("/analytics", params={"exclude_zero_chol": False})
    assert res_all.status_code == 200
    data_all = res_all.json()
    assert data_all["metadata"]["totalRecords"] == 918
    assert data_all["metadata"]["filteredRecords"] == 918
    assert data_all["metadata"]["positiveCount"] == 508
    assert data_all["metadata"]["negativeCount"] == 410

    insights = client.get("/model-insights").json()
    assert insights["isLiveEvaluation"] is True
    assert insights["artifactMeta"]["modelArtifact"] == "cardio_pipeline.pkl"
    assert insights["artifactMeta"]["isPipeline"] is True
    assert insights["metrics"]["accuracy"] == 0.8859
    assert insights["metrics"]["rocAuc"] == 0.9329
    assert insights["metrics"]["falseNegativeRate"] == 0.0882
    assert insights["confusionMatrix"] == {"tn": 70, "fp": 12, "fn": 9, "tp": 93}
    assert len(insights["featureImportance"]) == 15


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
