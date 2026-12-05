import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Layers,
  ShieldCheck,
  Target,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import ChartCard from '../components/common/ChartCard';
import DataTable from '../components/common/DataTable';
import ErrorMessage from '../components/common/ErrorMessage';
import LoadingState from '../components/common/LoadingState';
import StatCard from '../components/common/StatCard';
import StatusBadge from '../components/common/StatusBadge';
import { useModelInsights } from '../hooks/useModelInsights';
import { formatMetricPercent } from '../utils/formatters';

function ImportanceTooltip({ active, payload, mode }) {
  if (!active || !payload?.length) return null;
  const item = payload[0].payload;
  const positive = item.coefficient >= 0;
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs shadow-md">
      <p className="font-bold text-[#0f2942]">{item.label}</p>
      <p className="mt-1 font-mono text-[11px] text-slate-500">Feature: {item.feature}</p>
      {mode === 'shap' && item.meanAbsShap !== null && item.meanAbsShap !== undefined && (
        <p className="mt-1 font-mono font-semibold text-blue-700">
          Mean |SHAP| impact: {item.meanAbsShap.toFixed(4)}
        </p>
      )}
      <p className={`mt-1 font-mono font-semibold ${positive ? 'text-rose-600' : 'text-teal-700'}`}>
        Standardized coef: {positive ? '+' : ''}
        {item.coefficient.toFixed(4)}
      </p>
      <p className="mt-0.5 text-[11px] text-slate-500">{item.direction}</p>
    </div>
  );
}

export default function ModelInsightsPage() {
  const { insights, loading, error, reload } = useModelInsights();
  const [importanceMode, setImportanceMode] = useState('shap');

  if (loading) {
    return <LoadingState title="Loading model architecture and SHAP global importance..." />;
  }

  if (error) {
    return (
      <ErrorMessage
        title="Unable to load model insights"
        message={error}
        onRetry={reload}
      />
    );
  }

  const isLiveEval = Boolean(insights?.isLiveEvaluation);
  const metrics = insights?.metrics || {};
  const confusionMatrix = insights?.confusionMatrix || null;
  const rocData = isLiveEval ? insights.rocCurve : insights.baselineRocCurve;
  const prData = isLiveEval ? insights.prCurve : insights.baselinePrCurve;

  const hasShapGlobal = insights?.featureImportance?.some(
    (f) => f.meanAbsShap !== null && f.meanAbsShap !== undefined,
  );
  const activeMode = importanceMode === 'shap' && hasShapGlobal ? 'shap' : 'coef';

  const chartImportanceData = [...(insights?.featureImportance || [])].sort((a, b) =>
    activeMode === 'shap'
      ? (b.meanAbsShap || 0) - (a.meanAbsShap || 0)
      : b.absImportance - a.absImportance,
  );

  const modelColumns = [
    {
      key: 'name',
      label: 'Model Artifact',
      render: (row) => (
        <div>
          <p className="font-semibold text-[#0f2942]">{row.name}</p>
          <p className="text-xs text-slate-500">{row.scaler}</p>
        </div>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => (
        <StatusBadge variant={row.accuracy ? 'teal' : 'blue'} dot>
          {row.status}
        </StatusBadge>
      ),
    },
    {
      key: 'accuracy',
      label: 'Accuracy',
      render: (row) => (
        <span className="tabular-nums font-mono">{formatMetricPercent(row.accuracy)}</span>
      ),
    },
    {
      key: 'precision',
      label: 'Precision',
      render: (row) => (
        <span className="tabular-nums font-mono">{formatMetricPercent(row.precision)}</span>
      ),
    },
    {
      key: 'recall',
      label: 'Recall',
      render: (row) => (
        <span className="tabular-nums font-mono">{formatMetricPercent(row.recall)}</span>
      ),
    },
    {
      key: 'f1Score',
      label: 'F1-Score',
      render: (row) => (
        <span className="tabular-nums font-mono">{formatMetricPercent(row.f1Score)}</span>
      ),
    },
  ];

  const evalBadgeText = isLiveEval ? 'Verified Test Evaluation' : 'No Held-Out Test Split';
  const evalBadgeVariant = isLiveEval ? 'teal' : 'warning';

  return (
    <div className="space-y-6">
      {/* Honesty / Evaluation Status Banner */}
      <div className="card-surface flex flex-wrap items-center justify-between gap-4 px-5 py-4">
        <div className="flex items-start gap-3">
          <div
            className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
              isLiveEval ? 'bg-teal-50 text-teal-600' : 'bg-amber-50 text-amber-600'
            }`}
          >
            {isLiveEval ? (
              <CheckCircle2 className="h-4 w-4" />
            ) : (
              <AlertTriangle className="h-4 w-4" />
            )}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-bold text-[#0f2942]">
                Model Evaluation &amp; Global Importance
              </h2>
              <StatusBadge variant={evalBadgeVariant}>{evalBadgeText}</StatusBadge>
            </div>
            <p className="mt-0.5 max-w-4xl text-xs leading-relaxed text-slate-600">
              {insights.evaluationNote}
            </p>
          </div>
        </div>
      </div>

      {/* KPI Metrics Row */}
      <section aria-label="Evaluation Metrics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Model Accuracy"
          value={
            metrics.accuracy !== null && metrics.accuracy !== undefined
              ? formatMetricPercent(metrics.accuracy)
              : '—'
          }
          subtitle={isLiveEval ? 'Held-out test accuracy' : 'Not evaluated on training data'}
          icon={Target}
          tone="blue"
          isUnavailable={!isLiveEval}
          badgeText={evalBadgeText}
          badgeVariant={evalBadgeVariant}
        />

        <StatCard
          title="Precision (Class 1)"
          value={
            metrics.precision !== null && metrics.precision !== undefined
              ? formatMetricPercent(metrics.precision)
              : '—'
          }
          subtitle={isLiveEval ? 'Positive predictive value' : 'Awaiting held-out test split'}
          icon={ShieldCheck}
          tone="teal"
          isUnavailable={!isLiveEval}
          badgeText={evalBadgeText}
          badgeVariant={evalBadgeVariant}
        />

        <StatCard
          title="Recall (Sensitivity)"
          value={
            metrics.recall !== null && metrics.recall !== undefined
              ? formatMetricPercent(metrics.recall)
              : '—'
          }
          subtitle={isLiveEval ? 'True positive rate' : 'Awaiting held-out test split'}
          icon={CheckCircle2}
          tone="blue"
          isUnavailable={!isLiveEval}
          badgeText={evalBadgeText}
          badgeVariant={evalBadgeVariant}
        />

        <StatCard
          title="F1-Score"
          value={
            metrics.f1Score !== null && metrics.f1Score !== undefined
              ? formatMetricPercent(metrics.f1Score)
              : '—'
          }
          subtitle={isLiveEval ? 'Harmonic mean of precision & recall' : 'Awaiting held-out test split'}
          icon={Layers}
          tone="slate"
          isUnavailable={!isLiveEval}
          badgeText={evalBadgeText}
          badgeVariant={evalBadgeVariant}
        />
      </section>

      {/* Confusion Matrix + ROC + PR Curve */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <section className="card-surface flex flex-col justify-between p-5">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-bold text-[#0f2942]">Confusion Matrix</h3>
              <StatusBadge variant={evalBadgeVariant}>
                {isLiveEval ? 'Verified' : 'Unavailable'}
              </StatusBadge>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              Predicted vs actual classification counts on a held-out test split
            </p>

            <div className="mt-5">
              <div className="mb-2 grid grid-cols-3 text-center text-[11px] font-semibold text-slate-500 uppercase">
                <div />
                <div>Pred: Negative (0)</div>
                <div>Pred: Positive (1)</div>
              </div>

              <div className="grid grid-cols-3 items-center gap-2.5 text-center">
                <div className="pr-2 text-right text-[11px] font-semibold text-slate-500 uppercase">
                  Actual 0
                </div>
                <div className="rounded-xl border border-teal-200 bg-teal-50/70 p-4">
                  <p className="text-[11px] font-semibold text-teal-800">True Negative</p>
                  <p className="tabular-nums mt-1 font-display text-2xl font-bold text-[#0f2942]">
                    {confusionMatrix ? confusionMatrix.tn : '—'}
                  </p>
                </div>
                <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4">
                  <p className="text-[11px] font-semibold text-amber-800">False Positive</p>
                  <p className="tabular-nums mt-1 font-display text-2xl font-bold text-[#0f2942]">
                    {confusionMatrix ? confusionMatrix.fp : '—'}
                  </p>
                </div>

                <div className="pr-2 text-right text-[11px] font-semibold text-slate-500 uppercase">
                  Actual 1
                </div>
                <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-4">
                  <p className="text-[11px] font-semibold text-rose-800">False Negative</p>
                  <p className="tabular-nums mt-1 font-display text-2xl font-bold text-[#0f2942]">
                    {confusionMatrix ? confusionMatrix.fn : '—'}
                  </p>
                </div>
                <div className="rounded-xl border border-blue-200 bg-blue-50/80 p-4">
                  <p className="text-[11px] font-semibold text-blue-800">True Positive</p>
                  <p className="tabular-nums mt-1 font-display text-2xl font-bold text-[#0f2942]">
                    {confusionMatrix ? confusionMatrix.tp : '—'}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <p className="mt-4 border-t border-slate-100 pt-2.5 text-xs text-slate-500">
            {confusionMatrix
              ? 'Counts from verified held-out test evaluation.'
              : 'Held-out test matrix is unavailable because no test dataset was saved.'}
          </p>
        </section>

        <ChartCard
          title="ROC Curve"
          subtitle="True Positive Rate vs False Positive Rate"
          badge={
            <StatusBadge variant={evalBadgeVariant}>
              {isLiveEval ? `AUC ${metrics.rocAuc}` : 'Reference Baseline Only'}
            </StatusBadge>
          }
          heightClass="h-72"
          footer={
            isLiveEval
              ? 'Diagonal dashed line indicates random classifier baseline (AUC = 0.50).'
              : 'Showing random baseline (AUC = 0.50). Held-out test ROC data is not present.'
          }
        >
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={rocData} margin={{ top: 10, right: 16, left: -10, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2ecf5" />
              <XAxis
                dataKey="fpr"
                type="number"
                domain={[0, 1]}
                tick={{ fontSize: 11, fill: '#475569' }}
              />
              <YAxis type="number" domain={[0, 1]} tick={{ fontSize: 11, fill: '#64748b' }} />
              <Tooltip
                contentStyle={{ borderRadius: '12px', borderColor: '#e2ecf5', fontSize: '12px' }}
              />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Line
                type="monotone"
                dataKey="baseline"
                name="Random Baseline (AUC 0.50)"
                stroke="#94a3b8"
                strokeDasharray="5 5"
                dot={false}
                strokeWidth={1.5}
              />
              {isLiveEval && (
                <Line
                  type="monotone"
                  dataKey="tpr"
                  name="Model ROC"
                  stroke="#ec531c"
                  strokeWidth={2.5}
                  dot={{ r: 3 }}
                />
              )}
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard
          title="Precision-Recall Curve"
          subtitle="Precision vs Recall trade-off for Heart Disease (Class 1)"
          badge={
            <StatusBadge variant={evalBadgeVariant}>
              {isLiveEval ? `AP ${metrics.prAuc}` : 'Prevalence Baseline'}
            </StatusBadge>
          }
          heightClass="h-72"
          footer="Dashed baseline reflects the 55.3% positive class prevalence in heart.csv."
        >
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={prData} margin={{ top: 10, right: 16, left: -10, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2ecf5" />
              <XAxis
                dataKey="recall"
                type="number"
                domain={[0, 1]}
                tick={{ fontSize: 11, fill: '#475569' }}
              />
              <YAxis type="number" domain={[0, 1]} tick={{ fontSize: 11, fill: '#64748b' }} />
              <Tooltip
                contentStyle={{ borderRadius: '12px', borderColor: '#e2ecf5', fontSize: '12px' }}
              />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Line
                type="monotone"
                dataKey="baseline"
                name="Dataset Prevalence (0.553)"
                stroke="#94a3b8"
                strokeDasharray="5 5"
                dot={false}
                strokeWidth={1.5}
              />
              {isLiveEval && (
                <Line
                  type="monotone"
                  dataKey="precision"
                  name="Model PR"
                  stroke="#4f5bd5"
                  strokeWidth={2.5}
                  dot={{ r: 3 }}
                />
              )}
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      {/* Global Feature Importance (SHAP + Pipeline Coefficients) + Specification */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <ChartCard
          className="xl:col-span-8"
          title={
            activeMode === 'shap'
              ? 'Global Feature Importance (Mean |SHAP| Impact)'
              : 'Model Feature Importance (Logistic Regression Coefficients)'
          }
          subtitle={
            activeMode === 'shap'
              ? 'Average magnitude of SHAP log-odds contributions across clean X_train background (734 rows)'
              : 'Learned log-odds weights from cardio_pipeline.pkl (continuous features standardized; binary features 0/1)'
          }
          badge={<StatusBadge variant="teal">Verified from cardio_pipeline.pkl + SHAP</StatusBadge>}
          action={
            hasShapGlobal && (
              <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setImportanceMode('shap')}
                  className={`rounded-lg px-2.5 py-1 font-semibold transition ${
                    activeMode === 'shap'
                      ? 'bg-white text-[#0f2942] shadow-xs'
                      : 'text-slate-500 hover:text-[#0f2942]'
                  }`}
                >
                  Mean |SHAP|
                </button>
                <button
                  type="button"
                  onClick={() => setImportanceMode('coef')}
                  className={`rounded-lg px-2.5 py-1 font-semibold transition ${
                    activeMode === 'coef'
                      ? 'bg-white text-[#0f2942] shadow-xs'
                      : 'text-slate-500 hover:text-[#0f2942]'
                  }`}
                >
                  Coefficients
                </button>
              </div>
            )
          }
          heightClass="h-[440px]"
          footer="Note: Global feature importance reflects statistical weight inside LogisticRegression (cardio_pipeline.pkl) and does not establish causal medical relationships."
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={chartImportanceData}
              layout="vertical"
              margin={{ top: 6, right: 24, left: 12, bottom: 6 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#e2ecf5" horizontal={false} />
              <XAxis type="number" tick={{ fontSize: 11, fill: '#64748b' }} />
              <YAxis
                dataKey="label"
                type="category"
                width={185}
                tick={{ fontSize: 11, fill: '#0f2942' }}
              />
              <Tooltip content={<ImportanceTooltip mode={activeMode} />} />
              <ReferenceLine x={0} stroke="#94a3b8" strokeDasharray="3 3" />
              <Bar
                dataKey={activeMode === 'shap' ? 'meanAbsShap' : 'coefficient'}
                radius={[4, 4, 4, 4]}
              >
                {chartImportanceData.map((entry) => (
                  <Cell
                    key={entry.feature}
                    fill={
                      activeMode === 'shap'
                        ? '#4f5bd5'
                        : entry.coefficient >= 0
                          ? '#ec531c'
                          : '#10b981'
                    }
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <section className="card-surface flex flex-col justify-between p-5 xl:col-span-4">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                <Cpu className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#0f2942]">
                  Model Artifact Specification
                </h3>
                <p className="text-xs text-slate-500">Inspected directly at FastAPI startup</p>
              </div>
            </div>

            <dl className="mt-5 space-y-3 text-xs">
              <div className="flex justify-between border-b border-slate-100 pb-2">
                <dt className="text-slate-500">Estimator</dt>
                <dd className="font-mono font-semibold text-[#0f2942]">
                  {insights.artifactMeta.estimator}
                </dd>
              </div>
              <div className="flex justify-between border-b border-slate-100 pb-2">
                <dt className="text-slate-500">Hyperparameters</dt>
                <dd className="font-mono font-semibold text-[#0f2942]">
                  C={insights.artifactMeta.params.C}, max_iter={insights.artifactMeta.params.max_iter}
                </dd>
              </div>
              <div className="flex justify-between border-b border-slate-100 pb-2">
                <dt className="text-slate-500">Solver</dt>
                <dd className="font-mono font-semibold text-[#0f2942]">
                  {insights.artifactMeta.params.solver}
                </dd>
              </div>
              <div className="flex justify-between border-b border-slate-100 pb-2">
                <dt className="text-slate-500">predict_proba</dt>
                <dd className="font-mono font-semibold text-teal-700">
                  {insights.artifactMeta.supportsProbability ? 'Supported' : 'Not supported'}
                </dd>
              </div>
              <div className="flex justify-between border-b border-slate-100 pb-2">
                <dt className="text-slate-500">SHAP Explainer</dt>
                <dd className="font-mono font-semibold text-teal-700">
                  {insights.explanationAvailable ? 'LinearExplainer Ready' : 'Unavailable'}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Intercept</dt>
                <dd className="font-mono font-semibold text-[#0f2942]">
                  {insights.artifactMeta.intercept}
                </dd>
              </div>
            </dl>
          </div>

          <div className="mt-5 rounded-xl border border-slate-200/80 bg-[#f8fbff] p-3.5 text-xs leading-relaxed text-slate-600">
            <strong className="text-[#0f2942]">Preprocessing Chain:</strong> Incoming inputs pass
            into <code className="font-mono">cardio_pipeline.pkl</code> (train-fitted{' '}
            <code className="font-mono">SimpleImputer</code>,{' '}
            <code className="font-mono">StandardScaler</code>, and{' '}
            <code className="font-mono">OneHotEncoder</code>) before{' '}
            <code className="font-mono">LogisticRegression</code>.
          </div>
        </section>
      </div>

      {/* Holdout Error Analysis, CV Stability & Probability Calibration */}
      {isLiveEval && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <section className="card-surface p-5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-bold text-[#0f2942]">
                Error Profile &amp; Training Cross-Validation
              </h3>
              <StatusBadge variant="teal">Untouched Split (seed=42)</StatusBadge>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              False negative rate, specificity, Brier calibration score, and 5-fold stratified CV inside X_train
            </p>

            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl border border-slate-200/80 bg-[#f8fbff] p-3">
                <p className="text-[11px] font-medium text-slate-500">False Negative Rate</p>
                <p className="tabular-nums mt-1 font-mono text-lg font-bold text-rose-600">
                  {formatMetricPercent(metrics.falseNegativeRate)}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200/80 bg-[#f8fbff] p-3">
                <p className="text-[11px] font-medium text-slate-500">Specificity</p>
                <p className="tabular-nums mt-1 font-mono text-lg font-bold text-teal-700">
                  {formatMetricPercent(metrics.specificity)}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200/80 bg-[#f8fbff] p-3">
                <p className="text-[11px] font-medium text-slate-500">Brier Score</p>
                <p className="tabular-nums mt-1 font-mono text-lg font-bold text-[#0f2942]">
                  {metrics.brierScore !== undefined && metrics.brierScore !== null
                    ? Number(metrics.brierScore).toFixed(4)
                    : '—'}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200/80 bg-[#f8fbff] p-3">
                <p className="text-[11px] font-medium text-slate-500">Train 5-Fold ROC-AUC</p>
                <p className="tabular-nums mt-1 font-mono text-lg font-bold text-blue-700">
                  {insights.trainCrossValidation5Fold?.roc_auc?.mean ?? '—'}
                </p>
              </div>
            </div>
          </section>

          <ChartCard
            title="Probability Calibration (5 Quantile Bins)"
            subtitle="Mean predicted probability vs observed positive fraction on X_test (n=184)"
            badge={<StatusBadge variant="blue">predict_proba</StatusBadge>}
            heightClass="h-56"
            footer="Points close to the diagonal indicate well-calibrated probability estimates."
          >
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={insights.calibrationBins || []}
                margin={{ top: 10, right: 16, left: -10, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2ecf5" />
                <XAxis
                  dataKey="meanPredicted"
                  type="number"
                  domain={[0, 1]}
                  tick={{ fontSize: 11, fill: '#475569' }}
                />
                <YAxis type="number" domain={[0, 1]} tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip
                  contentStyle={{ borderRadius: '12px', borderColor: '#e2ecf5', fontSize: '12px' }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Line
                  type="monotone"
                  dataKey="actualFraction"
                  name="Observed Positive Fraction"
                  stroke="#ec531c"
                  strokeWidth={2.5}
                  dot={{ r: 4 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </ChartCard>
        </div>
      )}

      {/* Model Comparison Section */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-bold text-[#0f2942]">
              Model Registry
            </h2>
            <p className="text-xs text-slate-500">
              Active estimator loaded by FastAPI from <code className="font-mono">cardio_pipeline.pkl</code>.
            </p>
          </div>
          <StatusBadge variant="neutral">1 Model Loaded</StatusBadge>
        </div>

        <DataTable columns={modelColumns} rows={insights.models} rowKey={(row) => row.id} />
      </section>
    </div>
  );
}
