import axios from 'axios';
import { buildPredictRequestPayload, encodeFeaturesForModel } from '../utils/featureEncoding.js';

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';

const API_TIMEOUT_MS = Number(import.meta.env.VITE_API_TIMEOUT_MS || 15000);

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: API_TIMEOUT_MS,
  headers: {
    'Content-Type': 'application/json',
  },
});

function parseValidProbability(value) {
  if (value === null || value === undefined || value === '') return null;
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0 || num > 1) return null;
  return num;
}

function normalizeFeatureContributions(rawContributions) {
  if (!Array.isArray(rawContributions)) return [];
  return rawContributions.map((item) => {
    const rawImpact = Number(item.shap_value ?? item.impact ?? item.contribution ?? 0);
    return {
      feature: item.feature || 'feature',
      label: item.label || item.feature || 'Feature',
      impact: rawImpact,
      shapValue:
        item.shap_value !== undefined && item.shap_value !== null
          ? Number(item.shap_value)
          : rawImpact,
      direction: item.direction || (rawImpact >= 0 ? 'risk' : 'protective'),
      encodedValue:
        item.encoded_value !== undefined ? Number(item.encoded_value) : undefined,
    };
  });
}

function normalizePredictionResponse(data, rawInput) {
  const payload = buildPredictRequestPayload(rawInput);
  const encoded = encodeFeaturesForModel(payload);

  const prediction = Number(data.prediction) === 1 ? 1 : 0;
  const probability = parseValidProbability(data.probability);

  return {
    id: data.prediction_id || data.id || `PRED-${Date.now().toString(36).toUpperCase()}`,
    createdAt: data.timestamp || data.createdAt || new Date().toISOString(),
    sourceLabel: 'FastAPI ML Backend (cardio_pipeline.pkl)',
    modelName: data.model_name || 'LogisticRegression Pipeline (cardio_pipeline.pkl)',
    prediction,
    predictionLabel: data.prediction_label,
    probability,
    supportsProbability: Boolean(data.supports_probability && probability !== null),
    input: data.input || payload,
    encodedVector: data.encoded_vector || encoded.orderedVector,
    encodedFeatures: data.encoded_features || encoded.namedFeatures,
    explanationAvailable: Boolean(data.explanation_available),
    explanationMethod: data.explanation_method || 'SHAP LinearExplainer',
    shapBaseValue:
      data.shap_base_value !== undefined && data.shap_base_value !== null
        ? Number(data.shap_base_value)
        : null,
    featureContributions: normalizeFeatureContributions(data.feature_contributions),
    disclaimer: data.disclaimer,
  };
}

export function extractApiErrorMessage(error, fallback = 'Request to backend failed.') {
  if (error?.response) {
    const detail = error.response.data?.detail;
    if (typeof detail === 'string') return detail;
    if (Array.isArray(detail) && detail.length > 0) {
      return detail
        .map((d) => {
          const loc = Array.isArray(d.loc) ? d.loc.slice(1).join('.') : '';
          return loc ? `${loc}: ${d.msg}` : d.msg || 'Invalid input';
        })
        .join('; ');
    }
    return `Backend error (${error.response.status}): ${error.response.statusText || fallback}`;
  }
  if (error?.request) {
    return `Cannot reach FastAPI backend at ${API_BASE_URL}. Confirm the Python server is running on port 8000.`;
  }
  return error?.message || fallback;
}

export async function checkBackendHealth() {
  try {
    const response = await apiClient.get('/health');
    return { online: true, data: response.data };
  } catch (error) {
    return {
      online: false,
      error: extractApiErrorMessage(error, 'Backend health check failed.'),
    };
  }
}

export async function predictHeartDisease(rawInput) {
  const payload = buildPredictRequestPayload(rawInput);
  try {
    const response = await apiClient.post('/predict', payload);
    return normalizePredictionResponse(response.data, payload);
  } catch (error) {
    throw new Error(extractApiErrorMessage(error, 'Prediction failed.'));
  }
}

export async function explainPrediction(rawInput) {
  const payload = buildPredictRequestPayload(rawInput);
  try {
    const response = await apiClient.post('/explain', payload);
    const data = response.data;
    return {
      ...data,
      probability: parseValidProbability(data.probability),
      positive_contributions: normalizeFeatureContributions(data.positive_contributions),
      negative_contributions: normalizeFeatureContributions(data.negative_contributions),
      all_contributions: normalizeFeatureContributions(data.all_contributions),
    };
  } catch (error) {
    throw new Error(extractApiErrorMessage(error, 'Explanation request failed.'));
  }
}

export async function fetchGlobalExplanations() {
  try {
    const response = await apiClient.get('/explain/global');
    return response.data;
  } catch (error) {
    throw new Error(extractApiErrorMessage(error, 'Unable to load global explanations.'));
  }
}

export async function fetchDatasetAnalytics(filters = {}) {
  const params = {};
  if (filters.sex && filters.sex !== 'ALL') params.sex = filters.sex;
  if (filters.chestPain && filters.chestPain !== 'ALL') params.chest_pain = filters.chestPain;
  if (filters.fastingBS !== undefined && filters.fastingBS !== 'ALL') {
    params.fasting_bs = String(filters.fastingBS);
  }
  if (filters.exerciseAngina && filters.exerciseAngina !== 'ALL') {
    params.exercise_angina = filters.exerciseAngina;
  }
  if (filters.outcome !== undefined && filters.outcome !== 'ALL') {
    params.outcome = String(filters.outcome);
  }
  if (filters.excludeZeroChol !== undefined) {
    params.exclude_zero_chol = Boolean(filters.excludeZeroChol);
  }
  if (filters.minAge !== undefined) params.min_age = filters.minAge;
  if (filters.maxAge !== undefined) params.max_age = filters.maxAge;

  try {
    const response = await apiClient.get('/analytics', { params });
    return response.data;
  } catch (error) {
    throw new Error(extractApiErrorMessage(error, 'Unable to load dataset analytics.'));
  }
}

export async function fetchModelInsights() {
  try {
    const response = await apiClient.get('/model-insights');
    return response.data;
  } catch (error) {
    throw new Error(extractApiErrorMessage(error, 'Unable to load model insights.'));
  }
}

export async function fetchPredictionHistory() {
  try {
    const response = await apiClient.get('/history');
    return Array.isArray(response.data?.records) ? response.data.records : [];
  } catch (error) {
    throw new Error(extractApiErrorMessage(error, 'Unable to load prediction history.'));
  }
}

export async function clearBackendHistory() {
  try {
    await apiClient.delete('/history');
  } catch (error) {
    throw new Error(extractApiErrorMessage(error, 'Unable to clear backend history.'));
  }
}
