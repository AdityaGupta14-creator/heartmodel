import { Link, useParams } from 'react-router-dom';
import { History, Stethoscope } from 'lucide-react';
import PredictionResult from '../components/prediction/PredictionResult';
import { usePredictionHistory } from '../hooks/usePredictionHistory';

export default function ResultsPage() {
  const { id } = useParams();
  const { activePrediction, predictions, findPredictionById } = usePredictionHistory();

  const record = id ? findPredictionById(id) : activePrediction;

  if (!record) {
    return (
      <div className="card-surface mx-auto max-w-2xl px-6 py-12 text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
          <Stethoscope className="h-6 w-6" />
        </div>
        <h2 className="font-display text-lg font-bold text-[#0f2942]">
          No Prediction Selected
        </h2>
        <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-500">
          Submit a clinical assessment on the Heart Disease Prediction form to view the trained{' '}
          <code className="font-mono">cardio_pipeline.pkl</code> classification, probability, and
          SHAP feature explanation.
        </p>

        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            to="/predict"
            className="inline-flex items-center gap-2 rounded-xl bg-[#1d6fe8] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700"
          >
            <Stethoscope className="h-4 w-4" />
            Run New Prediction
          </Link>
          {predictions.length > 0 && (
            <Link
              to="/history"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-[#0f2942] transition hover:bg-slate-50"
            >
              <History className="h-4 w-4" />
              Browse History
            </Link>
          )}
        </div>
      </div>
    );
  }

  return <PredictionResult result={record} />;
}
