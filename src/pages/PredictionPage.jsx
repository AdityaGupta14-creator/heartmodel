import { useNavigate } from 'react-router-dom';
import { AlertCircle, Server } from 'lucide-react';
import PredictionForm from '../components/prediction/PredictionForm';
import StatusBadge from '../components/common/StatusBadge';
import { useAppState } from '../context/AppStateContext';
import { usePrediction } from '../hooks/usePrediction';

export default function PredictionPage() {
  const navigate = useNavigate();
  const { backendHealth, refreshBackendHealth } = useAppState();
  const { submitPrediction, loading, error, clearError } = usePrediction();

  const isOnline = backendHealth.status === 'online';

  const handlePredict = async (formPayload) => {
    const result = await submitPrediction(formPayload);
    if (result) {
      navigate(`/results/${result.id}`);
    }
  };

  return (
    <div className="space-y-6">
      <div className="card-surface flex flex-wrap items-center justify-between gap-3 px-5 py-4">
        <div className="flex items-start gap-3">
          <div
            className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
              isOnline ? 'bg-teal-50 text-teal-600' : 'bg-rose-50 text-rose-600'
            }`}
          >
            {isOnline ? (
              <Server className="h-4 w-4" />
            ) : (
              <AlertCircle className="h-4 w-4" />
            )}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-bold text-[#0f2942]">
                {isOnline
                  ? 'Connected to FastAPI ML Prediction Endpoint'
                  : 'FastAPI Backend Not Reachable'}
              </h2>
              <StatusBadge variant={isOnline ? 'teal' : 'danger'}>
                {isOnline ? 'POST /predict • cardio_pipeline.pkl' : 'Offline'}
              </StatusBadge>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              {isOnline
                ? `Submitting this form sends validated clinical inputs to ${backendHealth.baseUrl}/predict and returns LogisticRegression predictions with SHAP explanations.`
                : `Start the FastAPI backend (${backendHealth.baseUrl}) before submitting predictions.`}
            </p>
          </div>
        </div>

        {!isOnline && (
          <button
            type="button"
            onClick={() => refreshBackendHealth()}
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#0f2942] transition hover:bg-slate-50"
          >
            Retry Health Check
          </button>
        )}
      </div>

      <PredictionForm
        onSubmit={handlePredict}
        loading={loading}
        apiError={error}
        onClearApiError={clearError}
      />
    </div>
  );
}
