export function formatDateTime(isoString) {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatShortDate(isoString) {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

export function formatProbability(prob) {
  if (typeof prob !== 'number' || Number.isNaN(prob) || prob < 0 || prob > 1) {
    return null;
  }
  return `${(prob * 100).toFixed(1)}%`;
}

export function formatMetricPercent(value) {
  if (typeof value !== 'number' || Number.isNaN(value)) {
    return '—';
  }
  return `${(value * 100).toFixed(1)}%`;
}

export function getClassificationMeta(prediction) {
  const isPositive = Number(prediction) === 1;
  return isPositive
    ? {
        code: 1,
        title: 'Elevated Heart Disease Risk Pattern',
        shortLabel: 'Elevated Risk (Class 1)',
        badgeVariant: 'danger',
        summary:
          'The entered clinical profile aligns more closely with positive heart disease patterns in the reference model.',
      }
    : {
        code: 0,
        title: 'Lower Heart Disease Risk Pattern',
        shortLabel: 'Lower Risk (Class 0)',
        badgeVariant: 'success',
        summary:
          'The entered clinical profile aligns more closely with lower-risk patterns in the reference model.',
      };
}

export function describeInputValue(key, value) {
  const maps = {
    Sex: { M: 'Male (M)', F: 'Female (F)' },
    ChestPainType: {
      ASY: 'Asymptomatic (ASY)',
      ATA: 'Atypical Angina (ATA)',
      NAP: 'Non-Anginal Pain (NAP)',
      TA: 'Typical Angina (TA)',
    },
    FastingBS: {
      0: '<= 120 mg/dL (Normal)',
      1: '> 120 mg/dL (Elevated)',
    },
    RestingECG: {
      Normal: 'Normal',
      ST: 'ST-T Abnormality (ST)',
      LVH: 'Left Ventricular Hypertrophy (LVH)',
    },
    ExerciseAngina: { N: 'No (N)', Y: 'Yes (Y)' },
    ST_Slope: { Up: 'Upsloping (Up)', Flat: 'Flat', Down: 'Downsloping (Down)' },
  };
  if (maps[key] && maps[key][value] !== undefined) {
    return maps[key][value];
  }
  return String(value ?? '—');
}
