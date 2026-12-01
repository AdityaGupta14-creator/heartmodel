import { useMemo } from 'react';
import { useAppState } from '../context/AppStateContext';

export function usePredictionHistory() {
  const {
    predictions,
    activePrediction,
    setActivePrediction,
    clearPredictions,
    findPredictionById,
  } = useAppState();

  const stats = useMemo(
    () => ({
      totalCount: predictions.length,
      latestPrediction: predictions[0] || null,
    }),
    [predictions],
  );

  return {
    predictions,
    activePrediction,
    setActivePrediction,
    clearPredictions,
    findPredictionById,
    stats,
  };
}
