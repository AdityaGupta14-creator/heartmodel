# CardioPredict — Model Recovery Report

> **Important Scope Statement:** This recovery builds and deploys a **new, corrected, reproducible scikit-learn training pipeline** (`cardio_pipeline.pkl`). It does **not** claim that the legacy `LR.pkl` / `scaler.pkl` files were patched in place, and it does **not** claim clinical reliability or medical diagnostic validity.

---

## 1. Original Forensic Findings

Forensic inspection of the legacy workspace files (`LR.pkl`, `scaler.pkl`, `columns.pkl`, `heart.csv`, and an empty `0`-byte `app.py`) identified the following defects:

1. **Test-Split Scaler Overwrite & Data Leakage (`scaler.pkl`)**:
   - `scaler.pkl` recorded `n_samples_seen_ = 184` with `mean_` and `scale_` matching `X_test` (`train_test_split(..., test_size=0.2, random_state=42)`) to `0.0` difference, while `LR.pkl` coefficients matched `LogisticRegression` fitted on `X_train` (`734` rows) to `5.55e-16`.
   - `scaler.fit_transform(X_test)` had overwritten the training scaler before serialization, causing train/inference distribution drift (`Sex_M` mean `0.8533` vs `0.7738`; `ST_Slope_Flat` `0.4402` vs `0.5163`; `Cholesterol` std `63.29` vs `50.45`).
2. **`Oldpeak` Integer Truncation Mismatch**:
   - Legacy training truncated `Oldpeak` using `.astype(int)` (for example `1.5 -> 1`, `0.8 -> 0`), whereas live inference sends continuous decimal values (`float`), causing probability shifts up to `0.1957` and `3/184` class flips against the model's training representation.
3. **Pre-Split Global Imputation Leakage**:
   - Zero-encoded values (`RestingBP = 0`, `Cholesterol = 0`) were replaced using full-dataset integer means (`132` and `244`) prior to splitting.
4. **Missing Training Lineage & Held-Out Metrics**:
   - No training notebook or script existed in the workspace, `app.py` was `0` bytes, and no saved held-out evaluation metrics existed.
5. **Cross-Version Pickle Warnings**:
   - Legacy artifacts were serialized in `scikit-learn 1.6.1` and loaded in `1.9.0`.

---

## 2. Corrections Made

1. **Preserved Original Artifacts**:
   - Copied `LR.pkl`, `scaler.pkl`, and `columns.pkl` untouched into `backups/original_artifacts/` and verified identical SHA-256 checksums (`76e8a156c210c366`, `08ceea8a50fbecfe`, `e495c4dccc1baefe`). Root legacy `.pkl` files were never overwritten.
2. **Created Reproducible Training Script (`train.py`)**:
   - Implemented a single `sklearn.pipeline.Pipeline` combining a `ColumnTransformer` and `LogisticRegression(C=1.0, solver='lbfgs', max_iter=1000, random_state=42)`:
     - `RestingBP`, `Cholesterol`: `SimpleImputer(missing_values=0, strategy='median')` → `StandardScaler()` (fitted strictly on `X_train`).
     - `Age`, `MaxHR`, `Oldpeak`: `StandardScaler()` with `Oldpeak` preserved as continuous `float64`.
     - `FastingBS`: binary passthrough (`0/1`).
     - `Sex`, `ChestPainType`, `RestingECG`, `ExerciseAngina`, `ST_Slope`: `OneHotEncoder(drop='first', handle_unknown='ignore', sparse_output=False)`.
3. **Exported New Versioned Artifacts**:
   - `cardio_pipeline.pkl`: complete unified preprocessing + estimator pipeline.
   - `cardio_metadata.json`: exact raw feature order (`11`), transformed feature order (`15`), target mapping, split summary, and hyperparameters.
   - `evaluation_metrics.json`: verified evaluation results from the untouched stratified held-out test split.
   - `backups/heldout_test_split.csv`: saved test split for reproducibility checks.
4. **Updated FastAPI & SHAP Integration (`backend/`)**:
   - `backend/services/model_loader.py` and `backend/services/predictor.py` execute inference directly through `cardio_pipeline.pkl` preserving exact raw feature order and continuous `float` `Oldpeak`.
   - `shap.LinearExplainer` uses only clean imputed/transformed `X_train` (`734` rows) as background, avoiding `X_test` leakage and raw `Cholesterol = 0` background distortion.
   - `backend/services/insights.py` exposes verified metrics from `evaluation_metrics.json`.

---

## 3. Dataset Details (`heart.csv`)

- **Total Records**: `918` rows × `12` columns (`11` predictors + `HeartDisease` target).
- **Missing Values (`NaN`) / Exact Duplicates**: `0` NaNs, `0` duplicate rows.
- **Zero-Encoded Physiological Anomalies**:
  - `Cholesterol == 0`: `172` rows (`18.7%` of dataset; non-zero range `85–603 mg/dL`).
  - `RestingBP == 0`: `1` row (non-zero range `80–200 mm Hg`).
- **Target Variable (`HeartDisease`)**:
  - Positive class (`1` = Heart Disease): `508` (`55.34%`)
  - Negative class (`0` = No Heart Disease): `410` (`44.66%`)

---

## 4. Training / Test Split & Cross-Validation

- **Split Method**: `train_test_split(test_size=0.2, stratify=y, random_state=42)`
- **Training Set (`X_train`)**: `734` rows (`406` positive / `328` negative, `55.31%` positive).
- **Untouched Held-Out Test Set (`X_test`)**: `184` rows (`102` positive / `82` negative, `55.43%` positive).
- **5-Fold Stratified Cross-Validation (inside `X_train` only)**:
  - Accuracy: `0.8515 ± 0.0322`
  - Precision: `0.8625 ± 0.0461`
  - Recall: `0.8745 ± 0.0234`
  - F1-Score: `0.8675 ± 0.0250`
  - ROC-AUC: `0.9219 ± 0.0328`

---

## 5. Independent Held-Out Evaluation Metrics (`X_test`, `n=184`)

- **Positive Class**: `1` (`Heart Disease`), **Negative Class**: `0` (`No Heart Disease`).
- **Accuracy**: `0.8859` (`88.59%`)
- **Precision (Class 1)**: `0.8857` (`88.57%`)
- **Recall / Sensitivity (Class 1)**: `0.9118` (`91.18%`)
- **F1-Score (Class 1)**: `0.8986` (`89.86%`)
- **ROC-AUC**: `0.9329`
- **PR-AUC (Average Precision)**: `0.9427`
- **Specificity**: `0.8537` (`85.37%`)
- **False Negative Rate (FNR)**: `0.0882` (`9 / 102` positive cases missed at `0.50` threshold)
- **False Positive Rate (FPR)**: `0.1463` (`12 / 82`)
- **Brier Score**: `0.0974`

### Confusion Matrix (`labels=[0, 1]`)

| | Predicted: `0` (Negative) | Predicted: `1` (Positive) |
| --- | --- | --- |
| **Actual: `0` (Negative)** | `70` (TN) | `12` (FP) |
| **Actual: `1` (Positive)** | `9` (FN) | `93` (TP) |

### Probability Calibration (5 Quantile Bins on `X_test`)

| Quantile Bin | Mean Predicted Prob | Observed Positive Fraction | Gap (`Pred - Obs`) |
| --- | --- | --- | --- |
| 1 | `0.0453` | `0.0541` | `-0.0087` |
| 2 | `0.1910` | `0.1351` | `+0.0559` |
| 3 | `0.6034` | `0.6944` | `-0.0910` |
| 4 | `0.8592` | `0.9189` | `-0.0597` |
| 5 | `0.9631` | `0.9730` | `-0.0099` |

---

## 6. Automated Testing & Build Verification

- **`python -m pytest -v backend/tests/test_api.py`**: **`9 passed in 9.34s`**:
  - Backup SHA-256 verification for untouched legacy `LR.pkl`, `scaler.pkl`, `columns.pkl`.
  - `cardio_pipeline.pkl` structure and `/health` verification.
  - Direct pipeline vs FastAPI `POST /predict` consistency across `15` held-out test rows (`< 1e-6` diff).
  - Feature ordering invariance (`canonical` vs reversed JSON keys).
  - Continuous `Oldpeak` decimal sensitivity (`0.2` vs `0.8` produce distinct transformed values and probabilities).
  - Rejection (`422`) of out-of-range, zero-BP/zero-chol, unknown category, boolean-as-int, extra-field, and missing-field requests.
  - SHAP log-odds additivity (`base_value + sum(shap) ≈ decision_function`) and global importance.
  - Real `heart.csv` `/analytics` counts and `/model-insights` verified held-out metrics.
  - `/history` & CORS checks.
- **Frontend Production Build (`npm run build`)**: Passed in `21.93s`.
- **Live HTTP End-to-End Check (`uvicorn` + Axios)**: Verified `GET /health`, `POST /predict` (`0.015479` low-risk sample, `0.988903` high-risk sample), and `GET /model-insights`.

---

## 7. Model Limitations & Remaining Risks

1. **Not Clinically Validated**: Trained on a retrospective 918-row tabular dataset (`heart.csv`); performance on prospective hospital populations is untested and this system must never be used for clinical diagnosis.
2. **Dataset Size & Demographic Skew**: `heart.csv` is heavily male-skewed (`725 M` / `193 F`, `79.0%` male), and `172` rows have missing `Cholesterol = 0` values concentrated in specific sub-cohorts (`88.37%` positive rate among `Cholesterol = 0` rows). Imputing `0` to the training median removes missingness bias for live users (`Cholesterol >= 50`) while assuming live clinical inputs have valid non-zero lipid measurements.
3. **False Negative Risk (`8.82%`)**: At the default `0.50` classification threshold, `9/102` positive test cases were misclassified as negative. Threshold tuning was deliberately avoided on `X_test` to keep `X_test` strictly untouched; threshold selection for screening workflows would require an additional validation fold.
4. **Mild Mid-Range Calibration Gap**: Bin 3 (`~0.60` predicted probability) underestimated actual positive frequency (`0.6944`, gap `-0.0910`).
5. **Linear Decision Boundary & Correlated SHAP Dummies**: `LogisticRegression` cannot capture non-linear feature interactions, and `shap.maskers.Independent` splits multi-category variables (`ChestPainType`, `ST_Slope`) across dummy indicators rather than grouping them per clinical attribute.
6. **Live Browser DOM Check**: Automated Chrome DevTools verification could not run earlier on this host because remote debugging (`DevToolsActivePort`) was unavailable; interactive UI confirmation in a local browser tab is recommended after starting FastAPI and Vite.
