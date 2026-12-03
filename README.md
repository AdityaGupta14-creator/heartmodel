# CardioPredict — Heart Disease Prediction & Analytics Platform

Full-stack healthcare analytics and machine learning prediction application integrating a **React + Vite + Tailwind CSS + Recharts** frontend with a **Python FastAPI** backend powered by a reproducible scikit-learn pipeline (`cardio_pipeline.pkl`) trained via `train.py` on `heart.csv`.

## 1. Architecture Overview

```text
heart/
├── train.py               # Reproducible pipeline training & held-out evaluation script
├── cardio_pipeline.pkl    # Recovered Pipeline (ColumnTransformer + LogisticRegression)
├── cardio_metadata.json   # Feature schema, target mapping, split & hyperparameter metadata
├── evaluation_metrics.json# Verified held-out test metrics, confusion matrix, ROC/PR & calibration
├── MODEL_RECOVERY_REPORT.md# Forensic findings, recovery steps, metrics & limitations
├── heart.csv              # Clinical reference dataset (918 records)
├── backups/               # Preserved SHA-256 backups of legacy LR.pkl, scaler.pkl, columns.pkl & test split
├── LR.pkl, scaler.pkl, columns.pkl # Original legacy artifacts (kept untouched)
├── backend/
│   ├── main.py            # FastAPI app, startup lifespan loader, CORS, routes
│   ├── requirements.txt   # Python dependencies
│   ├── model/             # Optional standalone model dir (defaults to project root)
│   ├── schemas/           # Pydantic v2 request/response validation schemas
│   ├── services/
│   │   ├── config.py      # Artifact path resolution & CORS config
│   │   ├── model_loader.py# Startup-once loader for cardio_pipeline.pkl, metadata, metrics & SHAP
│   │   ├── predictor.py   # Pipeline inference, probability, and SHAP log-odds explanation
│   │   ├── analytics.py   # Real Recharts cohort aggregations from heart.csv
│   │   └── insights.py    # Global SHAP importance, coefficients & verified test metrics
│   └── tests/
│       └── test_api.py    # pytest integration suite
├── src/
│   ├── components/        # Reusable UI, layout, form, result & chart components
│   ├── context/           # AppStateContext (backend health + session history)
│   ├── hooks/             # usePrediction, usePredictionHistory, useDatasetAnalytics, useModelInsights
│   ├── pages/             # Overview, Prediction, Results, Analytics, Model Insights, History
│   ├── services/api.js    # Centralized Axios client calling FastAPI endpoints
│   └── utils/             # Exact schema definitions, validation & formatters
├── .env                   # Frontend API base URL configuration
├── .env.example           # Example frontend environment configuration
└── package.json           # React + Vite dependencies
```

### Model & Preprocessing Details
- **Pipeline (`cardio_pipeline.pkl`)**: `Pipeline([('preprocessor', ColumnTransformer(...)), ('classifier', LogisticRegression(C=1.0, solver='lbfgs', max_iter=1000, random_state=42))])`, supporting `predict_proba` with classes `[0, 1]` (`1` = Heart Disease).
- **Train-Only Preprocessing**:
  - `RestingBP`, `Cholesterol`: `SimpleImputer(missing_values=0, strategy='median')` → `StandardScaler()`.
  - `Age`, `MaxHR`, `Oldpeak`: `StandardScaler()` (`Oldpeak` preserved as continuous `float64`).
  - `FastingBS`: binary passthrough (`0/1`).
  - `Sex`, `ChestPainType`, `RestingECG`, `ExerciseAngina`, `ST_Slope`: `OneHotEncoder(drop='first', handle_unknown='ignore', sparse_output=False)`.
- **SHAP Explainability**: Uses `shap.LinearExplainer` over the clean imputed/transformed `X_train` background (`734` rows) in log-odds space. Feature contributions explain model weighting only and do not imply causal medical relationships.

---

## 2. Backend Setup & Running FastAPI

### Prerequisites
- Python 3.10+ (tested on Python 3.14.7)
- `heart.csv` and recovered pipeline files (`cardio_pipeline.pkl`, `cardio_metadata.json`, `evaluation_metrics.json`) in the project root (run `python train.py` to regenerate them cleanly).

### Install Backend Dependencies

```powershell
python -m pip install -r backend/requirements.txt
```

### Start FastAPI Server (Windows PowerShell / CMD)

From the project root (`c:\Users\Aditya\Desktop\heart`):

```powershell
python -m uvicorn backend.main:app --reload --port 8000
```

FastAPI interactive docs will be available at `http://localhost:8000/docs`.

---

## 3. Frontend Setup & Running React

### Install Dependencies

```bash
npm install
```

### Environment Variables

`.env` (or copy `.env.example`):

```env
VITE_API_BASE_URL=http://localhost:8000
VITE_API_TIMEOUT_MS=15000
```

Optional Backend Environment Variables:
- `CARDIOPREDICT_MODEL_DIR`: Override directory containing `cardio_pipeline.pkl`, `cardio_metadata.json`, `evaluation_metrics.json`, and `heart.csv`.
- `CARDIOPREDICT_CORS_ORIGINS`: Comma-separated list of allowed frontend origins (defaults include `http://localhost:5173` and `http://localhost:4173`).

### Start React Development Server

```bash
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## 4. API Endpoints

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/health` | Returns backend health, loaded estimator metadata, probability & SHAP support. |
| `POST` | `/predict` | Validates 11 clinical parameters, runs `cardio_pipeline.pkl`, and returns class, positive-class probability, and SHAP contributions. |
| `POST` | `/explain` | Returns full individual SHAP log-odds breakdown (`base_value`, `decision_logit`, positive & negative feature drivers). |
| `GET` | `/explain/global` | Returns global mean `|SHAP|` importance and model coefficients across all 15 features. |
| `GET` | `/analytics` | Computes real Recharts distributions and cohort averages from `heart.csv` with optional query filters (`sex`, `chest_pain`, `fasting_bs`, `exercise_angina`, `outcome`, `exclude_zero_chol`, `min_age`, `max_age`). |
| `GET` | `/model-insights` | Returns pipeline specification, global feature importance, and verified held-out test metrics from `evaluation_metrics.json`. |
| `GET` | `/history` | Lists real predictions generated during the active backend session. |
| `DELETE` | `/history` | Clears in-memory backend session predictions. |

---

## 5. Testing Predictions

### Run Automated Backend Tests (`pytest`)

```bash
python -m pytest -v backend/tests/test_api.py
```

### Test `POST /predict` via HTTP (Windows PowerShell)

```powershell
$body = @{
  Age = 54
  Sex = "M"
  ChestPainType = "NAP"
  RestingBP = 130
  Cholesterol = 230
  FastingBS = 0
  RestingECG = "Normal"
  MaxHR = 145
  ExerciseAngina = "N"
  Oldpeak = 0.6
  ST_Slope = "Up"
} | ConvertTo-Json

Invoke-RestMethod -Uri "http://localhost:8000/predict" -Method Post -ContentType "application/json" -Body $body
```

Or using `curl.exe` in Windows Command Prompt (`cmd.exe`):

```cmd
curl.exe -X POST http://localhost:8000/predict -H "Content-Type: application/json" -d "{\"Age\":54,\"Sex\":\"M\",\"ChestPainType\":\"NAP\",\"RestingBP\":130,\"Cholesterol\":230,\"FastingBS\":0,\"RestingECG\":\"Normal\",\"MaxHR\":145,\"ExerciseAngina\":\"N\",\"Oldpeak\":0.6,\"ST_Slope\":\"Up\"}"
```

### Disclaimer
CardioPredict is an experimental machine learning decision-support tool. Model predictions, probabilities, and SHAP feature explanations are statistical estimates and **not** a medical diagnosis.
