import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  API_BASE_URL,
  checkBackendHealth,
  clearBackendHistory,
  fetchPredictionHistory,
} from '../services/api.js';

const REAL_HISTORY_KEY = 'cardiopredict_live_predictions_v1';

function loadCachedPredictions() {
  try {
    const raw = localStorage.getItem(REAL_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item) => item && item.id && !item.isMock && !item.isDemoRecord);
  } catch {
    return [];
  }
}

const AppStateContext = createContext(null);

export function AppStateProvider({ children }) {
  const [predictions, setPredictions] = useState(loadCachedPredictions);
  const [activePrediction, setActivePrediction] = useState(() => {
    const cached = loadCachedPredictions();
    return cached[0] || null;
  });
  const [backendHealth, setBackendHealth] = useState({
    status: 'checking',
    data: null,
    error: null,
    baseUrl: API_BASE_URL,
  });

  const refreshBackendHealth = useCallback(async () => {
    setBackendHealth((prev) => ({ ...prev, status: 'checking', error: null }));
    const res = await checkBackendHealth();
    if (res.online) {
      setBackendHealth({
        status: 'online',
        data: res.data,
        error: null,
        baseUrl: API_BASE_URL,
      });
    } else {
      setBackendHealth({
        status: 'offline',
        data: null,
        error: res.error,
        baseUrl: API_BASE_URL,
      });
    }
    return res;
  }, []);

  useEffect(() => {
    refreshBackendHealth();
    // Sync any predictions stored in FastAPI session memory
    fetchPredictionHistory()
      .then((serverRecords) => {
        if (serverRecords.length > 0) {
          setPredictions((prev) => {
            const byId = new Map();
            for (const rec of [...serverRecords, ...prev]) {
              if (rec?.id && !byId.has(rec.id)) {
                byId.set(rec.id, rec);
              }
            }
            const merged = Array.from(byId.values()).slice(0, 50);
            try {
              localStorage.setItem(REAL_HISTORY_KEY, JSON.stringify(merged));
            } catch {
              // Ignore storage quota errors
            }
            return merged;
          });
        }
      })
      .catch(() => {
        // Backend offline; cached real predictions remain viewable
      });
  }, [refreshBackendHealth]);

  const addPredictionRecord = useCallback((record) => {
    setActivePrediction(record);
    setPredictions((prev) => {
      const updated = [record, ...prev.filter((item) => item.id !== record.id)].slice(0, 50);
      try {
        localStorage.setItem(REAL_HISTORY_KEY, JSON.stringify(updated));
      } catch {
        // Ignore storage quota errors
      }
      return updated;
    });
  }, []);

  const clearPredictions = useCallback(async () => {
    try {
      await clearBackendHistory();
    } catch {
      // Clear local session list even if server restarted
    }
    setPredictions([]);
    setActivePrediction(null);
    try {
      localStorage.removeItem(REAL_HISTORY_KEY);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const findPredictionById = useCallback(
    (id) => predictions.find((item) => item.id === id) || null,
    [predictions],
  );

  const value = useMemo(
    () => ({
      predictions,
      activePrediction,
      setActivePrediction,
      addPredictionRecord,
      clearPredictions,
      findPredictionById,
      backendHealth,
      refreshBackendHealth,
    }),
    [
      predictions,
      activePrediction,
      addPredictionRecord,
      clearPredictions,
      findPredictionById,
      backendHealth,
      refreshBackendHealth,
    ],
  );

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
}

export function useAppState() {
  const ctx = useContext(AppStateContext);
  if (!ctx) {
    throw new Error('useAppState must be used inside AppStateProvider');
  }
  return ctx;
}
