/**
 * Exact feature schema and encoding verified against workspace ML artifacts:
 * - columns.pkl (15 ordered features)
 * - scaler.pkl (StandardScaler with n_features_in_ = 15)
 * - LR.pkl (LogisticRegression trained on 15 standardized features)
 * - heart.csv (918 clinical records, 11 input columns + HeartDisease target)
 */

export const FEATURE_COLUMNS = [
  'Age',
  'RestingBP',
  'Cholesterol',
  'FastingBS',
  'MaxHR',
  'Oldpeak',
  'Sex_M',
  'ChestPainType_ATA',
  'ChestPainType_NAP',
  'ChestPainType_TA',
  'RestingECG_Normal',
  'RestingECG_ST',
  'ExerciseAngina_Y',
  'ST_Slope_Flat',
  'ST_Slope_Up',
];

export const REFERENCE_CATEGORIES = {
  Sex: 'F',
  ChestPainType: 'ASY',
  RestingECG: 'LVH',
  ExerciseAngina: 'N',
  ST_Slope: 'Down',
};

export const SEX_OPTIONS = [
  { value: 'M', label: 'Male (M)', description: 'Encoded as Sex_M = 1' },
  { value: 'F', label: 'Female (F)', description: 'Reference category (Sex_M = 0)' },
];

export const CHEST_PAIN_OPTIONS = [
  {
    value: 'ASY',
    label: 'Asymptomatic (ASY)',
    shortLabel: 'Asymptomatic',
    description: 'No typical chest discomfort reported (model reference baseline)',
  },
  {
    value: 'ATA',
    label: 'Atypical Angina (ATA)',
    shortLabel: 'Atypical Angina',
    description: 'Chest discomfort meeting two of three classic angina criteria',
  },
  {
    value: 'NAP',
    label: 'Non-Anginal Pain (NAP)',
    shortLabel: 'Non-Anginal Pain',
    description: 'Chest pain not characteristic of myocardial ischemia',
  },
  {
    value: 'TA',
    label: 'Typical Angina (TA)',
    shortLabel: 'Typical Angina',
    description: 'Substernal pain triggered by exertion and relieved by rest/nitrates',
  },
];

export const FASTING_BS_OPTIONS = [
  { value: 0, label: 'Normal (<= 120 mg/dL)', description: 'FastingBS = 0' },
  { value: 1, label: 'Elevated (> 120 mg/dL)', description: 'FastingBS = 1' },
];

export const RESTING_ECG_OPTIONS = [
  {
    value: 'Normal',
    label: 'Normal',
    description: 'Normal resting 12-lead electrocardiogram',
  },
  {
    value: 'ST',
    label: 'ST-T Wave Abnormality (ST)',
    description: 'T-wave inversions and/or ST elevation or depression > 0.05 mV',
  },
  {
    value: 'LVH',
    label: 'Left Ventricular Hypertrophy (LVH)',
    description: 'Probable or definite LVH by Estes criteria (model reference baseline)',
  },
];

export const EXERCISE_ANGINA_OPTIONS = [
  { value: 'N', label: 'No (N)', description: 'No exercise-induced angina (reference)' },
  { value: 'Y', label: 'Yes (Y)', description: 'Angina induced during exercise testing' },
];

export const ST_SLOPE_OPTIONS = [
  {
    value: 'Up',
    label: 'Upsloping (Up)',
    shortLabel: 'Upsloping',
    description: 'ST segment slopes upward during peak exercise',
  },
  {
    value: 'Flat',
    label: 'Flat',
    shortLabel: 'Flat',
    description: 'Horizontal ST segment during peak exercise',
  },
  {
    value: 'Down',
    label: 'Downsloping (Down)',
    shortLabel: 'Downsloping',
    description: 'ST segment slopes downward (model reference baseline)',
  },
];

export const CLINICAL_RANGES = {
  Age: { min: 18, max: 110, datasetMin: 28, datasetMax: 77, step: 1, unit: 'years' },
  RestingBP: { min: 60, max: 240, datasetMin: 80, datasetMax: 200, step: 1, unit: 'mm Hg' },
  Cholesterol: { min: 50, max: 650, datasetMin: 85, datasetMax: 603, step: 1, unit: 'mg/dL' },
  MaxHR: { min: 50, max: 220, datasetMin: 60, datasetMax: 202, step: 1, unit: 'bpm' },
  Oldpeak: { min: -3.0, max: 7.0, datasetMin: -2.6, datasetMax: 6.2, step: 0.1, unit: 'mm' },
};

export const DEFAULT_PREDICTION_INPUT = {
  Age: 54,
  Sex: 'M',
  ChestPainType: 'NAP',
  RestingBP: 130,
  Cholesterol: 230,
  FastingBS: 0,
  RestingECG: 'Normal',
  MaxHR: 145,
  ExerciseAngina: 'N',
  Oldpeak: 0.6,
  ST_Slope: 'Up',
};

export const SAMPLE_PRESETS = {
  lowRisk: {
    name: 'Lower-Risk Profile',
    values: {
      Age: 41,
      Sex: 'F',
      ChestPainType: 'ATA',
      RestingBP: 118,
      Cholesterol: 196,
      FastingBS: 0,
      RestingECG: 'Normal',
      MaxHR: 168,
      ExerciseAngina: 'N',
      Oldpeak: 0.0,
      ST_Slope: 'Up',
    },
  },
  elevatedRisk: {
    name: 'Higher-Risk Profile',
    values: {
      Age: 61,
      Sex: 'M',
      ChestPainType: 'ASY',
      RestingBP: 152,
      Cholesterol: 284,
      FastingBS: 1,
      RestingECG: 'ST',
      MaxHR: 108,
      ExerciseAngina: 'Y',
      Oldpeak: 2.4,
      ST_Slope: 'Flat',
    },
  },
};

/**
 * Converts raw clinical inputs into the exact 15-feature one-hot encoded vector
 * matching columns.pkl (`pd.get_dummies(..., drop_first=True)` order).
 */
export function encodeFeaturesForModel(input) {
  const named = {
    Age: Number(input.Age),
    RestingBP: Number(input.RestingBP),
    Cholesterol: Number(input.Cholesterol),
    FastingBS: Number(input.FastingBS),
    MaxHR: Number(input.MaxHR),
    Oldpeak: Number(input.Oldpeak),
    Sex_M: input.Sex === 'M' ? 1 : 0,
    ChestPainType_ATA: input.ChestPainType === 'ATA' ? 1 : 0,
    ChestPainType_NAP: input.ChestPainType === 'NAP' ? 1 : 0,
    ChestPainType_TA: input.ChestPainType === 'TA' ? 1 : 0,
    RestingECG_Normal: input.RestingECG === 'Normal' ? 1 : 0,
    RestingECG_ST: input.RestingECG === 'ST' ? 1 : 0,
    ExerciseAngina_Y: input.ExerciseAngina === 'Y' ? 1 : 0,
    ST_Slope_Flat: input.ST_Slope === 'Flat' ? 1 : 0,
    ST_Slope_Up: input.ST_Slope === 'Up' ? 1 : 0,
  };

  return {
    namedFeatures: named,
    orderedVector: FEATURE_COLUMNS.map((col) => named[col]),
  };
}

/**
 * Builds the FastAPI POST /predict request body using exact heart.csv schema names.
 */
export function buildPredictRequestPayload(input) {
  return {
    Age: Number(input.Age),
    Sex: input.Sex,
    ChestPainType: input.ChestPainType,
    RestingBP: Number(input.RestingBP),
    Cholesterol: Number(input.Cholesterol),
    FastingBS: Number(input.FastingBS),
    RestingECG: input.RestingECG,
    MaxHR: Number(input.MaxHR),
    ExerciseAngina: input.ExerciseAngina,
    Oldpeak: Number(input.Oldpeak),
    ST_Slope: input.ST_Slope,
  };
}

export const FEATURE_DISPLAY_LABELS = {
  Age: 'Age (years)',
  RestingBP: 'Resting BP (mm Hg)',
  Cholesterol: 'Cholesterol (mg/dL)',
  FastingBS: 'Fasting Blood Sugar > 120',
  MaxHR: 'Max Heart Rate (bpm)',
  Oldpeak: 'ST Depression (Oldpeak)',
  Sex_M: 'Sex: Male',
  ChestPainType_ATA: 'Chest Pain: Atypical Angina',
  ChestPainType_NAP: 'Chest Pain: Non-Anginal',
  ChestPainType_TA: 'Chest Pain: Typical Angina',
  RestingECG_Normal: 'Resting ECG: Normal',
  RestingECG_ST: 'Resting ECG: ST-T Wave',
  ExerciseAngina_Y: 'Exercise-Induced Angina: Yes',
  ST_Slope_Flat: 'ST Slope: Flat',
  ST_Slope_Up: 'ST Slope: Upsloping',
};
