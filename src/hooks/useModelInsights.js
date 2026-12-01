import { useCallback, useEffect, useState } from 'react';
import { fetchModelInsights } from '../services/api';

export function useModelInsights() {
  const [insights, setInsights] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetchModelInsights();
      setInsights(response);
    } catch (err) {
      setError(err?.message || 'Unable to load model insights.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return {
    insights,
    loading,
    error,
    reload: load,
  };
}
