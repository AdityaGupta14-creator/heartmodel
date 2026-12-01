import {
  CHEST_PAIN_OPTIONS,
  CLINICAL_RANGES,
  EXERCISE_ANGINA_OPTIONS,
  RESTING_ECG_OPTIONS,
  SEX_OPTIONS,
  ST_SLOPE_OPTIONS,
} from './featureEncoding.js';

const validSet = (options) => new Set(options.map((o) => o.value));

const SEX_SET = validSet(SEX_OPTIONS);
const CP_SET = validSet(CHEST_PAIN_OPTIONS);
const ECG_SET = validSet(RESTING_ECG_OPTIONS);
const ANGINA_SET = validSet(EXERCISE_ANGINA_OPTIONS);
const SLOPE_SET = validSet(ST_SLOPE_OPTIONS);

function validateNumeric(value, label, { min, max, integer = true }) {
  if (value === '' || value === null || value === undefined) {
    return `${label} is required.`;
  }
  const num = Number(value);
  if (Number.isNaN(num) || !Number.isFinite(num)) {
    return `${label} must be a valid number.`;
  }
  if (integer && !Number.isInteger(num)) {
    return `${label} must be a whole number.`;
  }
  if (num < min || num > max) {
    return `${label} must be between ${min} and ${max}.`;
  }
  return null;
}

export function validatePredictionForm(values) {
  const errors = {};

  const ageErr = validateNumeric(values.Age, 'Age', {
    ...CLINICAL_RANGES.Age,
    integer: true,
  });
  if (ageErr) errors.Age = ageErr;

  if (!SEX_SET.has(values.Sex)) {
    errors.Sex = 'Please select biological sex (M or F).';
  }

  if (!CP_SET.has(values.ChestPainType)) {
    errors.ChestPainType = 'Please select a valid chest pain classification.';
  }

  const bpErr = validateNumeric(values.RestingBP, 'Resting blood pressure', {
    ...CLINICAL_RANGES.RestingBP,
    integer: true,
  });
  if (bpErr) errors.RestingBP = bpErr;

  const cholErr = validateNumeric(values.Cholesterol, 'Serum cholesterol', {
    ...CLINICAL_RANGES.Cholesterol,
    integer: true,
  });
  if (cholErr) errors.Cholesterol = cholErr;

  if (values.FastingBS !== 0 && values.FastingBS !== 1 && values.FastingBS !== '0' && values.FastingBS !== '1') {
    errors.FastingBS = 'Please select fasting blood sugar category.';
  }

  if (!ECG_SET.has(values.RestingECG)) {
    errors.RestingECG = 'Please select a valid resting ECG result.';
  }

  const hrErr = validateNumeric(values.MaxHR, 'Maximum heart rate', {
    ...CLINICAL_RANGES.MaxHR,
    integer: true,
  });
  if (hrErr) errors.MaxHR = hrErr;

  if (!ANGINA_SET.has(values.ExerciseAngina)) {
    errors.ExerciseAngina = 'Please indicate exercise-induced angina status.';
  }

  const oldpeakErr = validateNumeric(values.Oldpeak, 'Oldpeak (ST depression)', {
    ...CLINICAL_RANGES.Oldpeak,
    integer: false,
  });
  if (oldpeakErr) errors.Oldpeak = oldpeakErr;

  if (!SLOPE_SET.has(values.ST_Slope)) {
    errors.ST_Slope = 'Please select an ST slope classification.';
  }

  return errors;
}
