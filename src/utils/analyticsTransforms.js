export const DEFAULT_ANALYTICS_FILTERS = {
  sex: 'ALL',
  chestPain: 'ALL',
  fastingBS: 'ALL',
  exerciseAngina: 'ALL',
  outcome: 'ALL',
  excludeZeroChol: true,
  minAge: 28,
  maxAge: 77,
};

export function computePercentileFromSorted(sortedValues, patientValue) {
  if (!Array.isArray(sortedValues) || !sortedValues.length) return null;
  if (typeof patientValue !== 'number' || Number.isNaN(patientValue)) return null;
  let count = 0;
  for (const val of sortedValues) {
    if (val <= patientValue) count += 1;
    else break;
  }
  return Math.round((count / sortedValues.length) * 100);
}

export function findActiveBucket(distribution, value) {
  if (!Array.isArray(distribution) || typeof value !== 'number' || Number.isNaN(value)) {
    return null;
  }
  const match = distribution.find(
    (d) => typeof d.rangeMin === 'number' && value >= d.rangeMin && value <= d.rangeMax,
  );
  return match ? match.bucket : null;
}
