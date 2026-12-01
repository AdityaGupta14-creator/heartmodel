import { useCallback, useEffect, useMemo, useState } from 'react';
import { fetchDatasetAnalytics } from '../services/api.js';

export function useDatasetAnalytics(filters = {}) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const filterKey = useMemo(() => JSON.stringify(filters), [filters]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const parsedFilters = JSON.parse(filterKey);
      const response = await fetchDatasetAnalytics(parsedFilters);
      setData(response);
    } catch (err) {
      setError(err?.message || 'Unable to load dataset analytics from FastAPI.');
    } finally {
      setLoading(false);
    }
  }, [filterKey]);

  useEffect(() => {
    load();
  }, [load]);

  return {
    data,
    loading,
    error,
    reload: load,
  };
}
