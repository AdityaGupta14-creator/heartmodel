from __future__ import annotations

import logging
from contextlib import asynccontextmanager
from typing import Literal

from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .schemas.prediction import ExplanationResponse, HeartPredictionInput, PredictionResponse
from .services.analytics import compute_dataset_analytics
from .services.config import get_cors_origins
from .services.insights import build_global_feature_importance, get_model_insights
from .services.model_loader import ModelBundle, load_model_bundle
from .services.predictor import run_explanation, run_prediction

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("cardiopredict.api")


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Load ML model, scaler, column schema, dataset, and SHAP explainer once on startup."""
    bundle = load_model_bundle()
    app.state.model_bundle = bundle
    yield


app = FastAPI(
    title="CardioPredict ML API",
    description="FastAPI prediction, SHAP explanation, dataset analytics, and model inspection backend for CardioPredict.",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=get_cors_origins(),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _get_bundle(request: Request) -> ModelBundle:
    bundle = getattr(request.app.state, "model_bundle", None)
    if bundle is None:
        raise HTTPException(
            status_code=503,
            detail="Model service is initializing or unavailable.",
        )
    return bundle


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception) -> JSONResponse:
    """Never leak internal stack traces or filesystem paths to clients."""
    logger.exception("Unhandled backend error on %s", request.url.path)
    return JSONResponse(
        status_code=500,
        content={
            "status": "error",
            "detail": "An unexpected internal error occurred while processing the request.",
        },
    )


@app.get("/health")
async def health_check(request: Request):
    bundle = _get_bundle(request)
    return {
        "status": "ok",
        "model_loaded": True,
        "artifact": "cardio_pipeline.pkl",
        "is_pipeline": hasattr(bundle.pipeline, "steps"),
        "estimator": type(bundle.classifier).__name__,
        "raw_feature_count": len(bundle.raw_feature_columns),
        "feature_count": len(bundle.transformed_feature_columns),
        "supports_probability": bundle.supports_probability,
        "explanation_available": bundle.explanation_available,
        "evaluation_available": bundle.evaluation_metrics is not None,
        "dataset_loaded": bundle.dataset_df is not None,
    }


@app.post("/predict", response_model=PredictionResponse)
async def predict(payload: HeartPredictionInput, request: Request):
    bundle = _get_bundle(request)
    try:
        return run_prediction(payload, bundle, record_history=True)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except Exception as exc:
        logger.exception("Prediction failed")
        raise HTTPException(
            status_code=500,
            detail="Prediction could not be completed by the model service.",
        ) from exc


@app.post("/explain", response_model=ExplanationResponse)
async def explain(payload: HeartPredictionInput, request: Request):
    bundle = _get_bundle(request)
    try:
        return run_explanation(payload, bundle)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except Exception as exc:
        logger.exception("Explanation failed")
        raise HTTPException(
            status_code=500,
            detail="Feature explanation could not be generated.",
        ) from exc


@app.get("/explain/global")
async def explain_global(request: Request):
    bundle = _get_bundle(request)
    return {
        "status": "success",
        "explanation_available": bundle.explanation_available,
        "note": (
            f"{bundle.explanation_note} Global importance measures statistical magnitude in "
            "the model and does not imply medical causality."
        ),
        "features": build_global_feature_importance(bundle),
    }


@app.get("/analytics")
async def analytics(
    request: Request,
    sex: Literal["ALL", "M", "F"] = Query("ALL"),
    chest_pain: Literal["ALL", "ASY", "ATA", "NAP", "TA"] = Query("ALL"),
    fasting_bs: Literal["ALL", "0", "1"] = Query("ALL"),
    exercise_angina: Literal["ALL", "N", "Y"] = Query("ALL"),
    outcome: Literal["ALL", "0", "1"] = Query("ALL"),
    exclude_zero_chol: bool = Query(True),
    min_age: int = Query(28, ge=0, le=120),
    max_age: int = Query(77, ge=0, le=120),
):
    bundle = _get_bundle(request)
    try:
        return compute_dataset_analytics(
            bundle=bundle,
            sex=sex,
            chest_pain=chest_pain,
            fasting_bs=fasting_bs,
            exercise_angina=exercise_angina,
            outcome=outcome,
            exclude_zero_chol=exclude_zero_chol,
            min_age=min_age,
            max_age=max_age,
        )
    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail="Reference dataset is unavailable.") from exc


@app.get("/model-insights")
async def model_insights(request: Request):
    bundle = _get_bundle(request)
    return get_model_insights(bundle)


@app.get("/history")
async def get_history(request: Request):
    bundle = _get_bundle(request)
    return {
        "status": "success",
        "count": len(bundle.prediction_history),
        "records": bundle.prediction_history,
    }


@app.delete("/history")
async def clear_history(request: Request):
    bundle = _get_bundle(request)
    bundle.prediction_history.clear()
    return {"status": "success", "count": 0}
