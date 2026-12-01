import { useCallback, useState } from 'react';
import { useAppState } from '../context/AppStateContext';
import { predictHeartDisease } from '../services/api';

export function usePrediction() {
  const { addPredictionRecord, activePrediction } = useAppState();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const submitPrediction = useCallback(
    async (formValues) => {
      setLoading(true);
      setError(null);
      try {
        const result = await predictHeartDisease(formValues);
        addPredictionRecord(result);
        return result;
      } catch (err) {
        const msg = err?.message || 'Prediction request failed.';
        setError(msg);
        return null;
      } finally {
        setLoading(false);
      }
    },
    [addPredictionRecord],
  );

  const clearError = useCallback(() => setError(null), []);

  return {
    submitPrediction,
    loading,
    error,
    clearError,
    latestPrediction: activePrediction,
  };
}
