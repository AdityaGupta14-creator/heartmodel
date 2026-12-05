import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  Cpu,
  Database,
  History,
  Info,
  Stethoscope,
  Target,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import ChartCard from '../components/common/ChartCard';
import ErrorMessage from '../components/common/ErrorMessage';
import LoadingState from '../components/common/LoadingState';
import StatCard from '../components/common/StatCard';
import StatusBadge from '../components/common/StatusBadge';
import { useDatasetAnalytics } from '../hooks/useDatasetAnalytics';
import { useModelInsights } from '../hooks/useModelInsights';
import { usePredictionHistory } from '../hooks/usePredictionHistory';
import {
  formatMetricPercent,
  formatProbability,
  getClassificationMeta,
} from '../utils/formatters';

export default function OverviewPage() {
  const { data, loading, error, reload } = useDatasetAnalytics({ excludeZeroChol: true });
  const { insights } = useModelInsights();
  const { stats } = usePredictionHistory();

  const charts = data?.charts || null;
  const latest = stats.latestPrediction;
  const latestMeta = latest ? getClassificationMeta(latest.prediction) : null;
  const latestProb = latest ? formatProbability(latest.probability) : null;
  const liveAccuracy = insights?.isLiveEvaluation ? insights.metrics?.accuracy : null;

  return (
    <div className="space-y-6">
      {/* Context Banner */}
      <div className="card-surface flex flex-wrap items-center justify-between gap-4 bg-white px-5 py-4">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <Info className="h-4 w-4" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-bold text-[#0f2942]">
                CardioPredict Clinical Overview
              </h2>
              <StatusBadge variant={data ? 'teal' : 'neutral'}>
                {data?.sourceLabel || 'FastAPI /analytics'}
              </StatusBadge>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              Dataset distributions are served directly from FastAPI using{' '}
              <code className="font-mono">heart.csv</code>. Predictions execute against{' '}
              <code className="font-mono">cardio_pipeline.pkl</code> via{' '}
              <code className="font-mono">POST /predict</code>.
            </p>
          </div>
        </div>

        <Link
          to="/predict"
          className="inline-flex items-center gap-2 rounded-full bg-[#ec531c] px-5 py-2.5 text-xs font-semibold text-white shadow-[0_3px_0_#a3320a] transition hover:bg-[#d64310]"
        >
          <Stethoscope className="h-3.5 w-3.5" />
          Start New Prediction
        </Link>
      </div>

      {/* Summary KPI Cards */}
      <section aria-label="Summary Metrics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Total Predictions"
          value={stats.totalCount}
          subtitle={
            stats.totalCount > 0
              ? 'Real cardio_pipeline.pkl inferences recorded'
              : 'No predictions run in this session yet'
          }
          icon={Activity}
          tone="blue"
          badgeText={stats.totalCount > 0 ? 'Live Backend' : 'Ready'}
          badgeVariant={stats.totalCount > 0 ? 'teal' : 'neutral'}
        />

        <StatCard
          title="Latest Prediction"
          value={
            latestMeta
              ? latest.prediction === 1
                ? 'Elevated Risk'
                : 'Lower Risk'
              : 'Not available'
          }
          subtitle={
            latest
              ? `${latestProb ? `Prob: ${latestProb} • ` : ''}Age ${latest.input.Age}, ${latest.input.ChestPainType}`
              : 'Run a prediction to display actual model output'
          }
          icon={Stethoscope}
          tone={latestMeta ? (latest.prediction === 1 ? 'rose' : 'teal') : 'slate'}
          isUnavailable={!latest}
          badgeText={latest ? 'cardio_pipeline.pkl' : 'No runs yet'}
          badgeVariant={latest ? 'teal' : 'neutral'}
        />

        <StatCard
          title="Dataset Size"
          value={data?.metadata?.totalRecords ?? '—'}
          subtitle="heart.csv • 11 clinical features + target"
          icon={Database}
          tone="teal"
          isUnavailable={!data?.metadata?.totalRecords}
          badgeText={data ? 'Backend CSV' : 'Pending'}
          badgeVariant={data ? 'teal' : 'neutral'}
        />

        <StatCard
          title="Model Accuracy"
          value={
            liveAccuracy !== null && liveAccuracy !== undefined
              ? formatMetricPercent(liveAccuracy)
              : 'Awaiting Eval'
          }
          subtitle={
            liveAccuracy !== null && liveAccuracy !== undefined
              ? 'Verified held-out test accuracy (n=184)'
              : 'Held-out test accuracy unavailable'
          }
          icon={Target}
          tone="amber"
          isUnavailable={liveAccuracy === null || liveAccuracy === undefined}
          badgeText={liveAccuracy !== null && liveAccuracy !== undefined ? 'Verified' : 'Not fabricated'}
          badgeVariant={liveAccuracy !== null && liveAccuracy !== undefined ? 'teal' : 'warning'}
        />
      </section>

      {/* Quick Actions */}
      <section aria-label="Quick Actions" className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Link
          to="/predict"
          className="card-surface card-surface-hover group flex items-center justify-between p-4"
        >
          <div className="flex items-center gap-3.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <Stethoscope className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#0f2942] group-hover:text-blue-700">
                Start New Prediction
              </h3>
              <p className="text-xs text-slate-500">
                Run live pipeline inference &amp; SHAP explanation
              </p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-blue-600" />
        </Link>

        <Link
          to="/model-insights"
          className="card-surface card-surface-hover group flex items-center justify-between p-4"
        >
          <div className="flex items-center gap-3.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-600">
              <Cpu className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#0f2942] group-hover:text-teal-700">
                View Model Insights
              </h3>
              <p className="text-xs text-slate-500">
                Inspect coefficients, test metrics &amp; SHAP importance
              </p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-teal-600" />
        </Link>

        <Link
          to="/history"
          className="card-surface card-surface-hover group flex items-center justify-between p-4"
        >
          <div className="flex items-center gap-3.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-[#0f2942]">
              <History className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#0f2942] group-hover:text-blue-700">
                View Prediction History
              </h3>
              <p className="text-xs text-slate-500">
                Review recorded backend predictions &amp; details
              </p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-blue-600" />
        </Link>
      </section>

      {/* Analytics Section */}
      {loading && <LoadingState title="Loading dataset visualizations from FastAPI..." />}
      {error && (
        <ErrorMessage
          title="Could not load dataset analytics"
          message={error}
          onRetry={reload}
        />
      )}

      {!loading && !error && charts && (
        <section aria-label="Dataset Distributions" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold text-[#0f2942]">
                Clinical Dataset Analytics
              </h2>
              <p className="text-xs text-slate-500">
                Dataset-level statistics computed by FastAPI from heart.csv ({data.metadata.totalRecords} total records)
              </p>
            </div>
            <Link
              to="/analytics"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-700"
            >
              Open Full Interactive Analytics
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <ChartCard
              title="Cholesterol Distribution"
              subtitle="Patient count across serum cholesterol intervals (mg/dL)"
              badge={<StatusBadge variant="neutral">n = {data.metadata.filteredRecords} non-zero</StatusBadge>}
              footer={`Excludes ${data.metadata.zeroCholesterolCount} records encoded as 0 mg/dL in heart.csv; toggleable in Health Analytics.`}
            >
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={charts.cholesterol_distribution}
                  margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2ecf5" vertical={false} />
                  <XAxis dataKey="bucket" tick={{ fontSize: 11, fill: '#475569' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip
                    contentStyle={{ borderRadius: '12px', borderColor: '#e2ecf5', fontSize: '12px' }}
                  />
                  <Bar dataKey="total" name="Patients" fill="#4f5bd5" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>

            <ChartCard
              title="Age Distribution"
              subtitle="Histogram of cohort ages across clinical brackets"
              badge={<StatusBadge variant="neutral">28–77 years</StatusBadge>}
              footer="Computed from non-zero cholesterol cohort; adjust filters on Health Analytics."
            >
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={charts.age_distribution}
                  barCategoryGap={4}
                  margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2ecf5" vertical={false} />
                  <XAxis dataKey="bucket" tick={{ fontSize: 11, fill: '#475569' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip
                    contentStyle={{ borderRadius: '12px', borderColor: '#e2ecf5', fontSize: '12px' }}
                  />
                  <Bar dataKey="total" name="Patients" fill="#ec531c" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>

            <ChartCard
              title="Resting Blood Pressure Distribution"
              subtitle="Systolic blood pressure brackets at rest (mm Hg)"
              badge={<StatusBadge variant="neutral">80–200 mm Hg</StatusBadge>}
              footer={`Excludes ${data.metadata.zeroRestingBpCount} anomalous 0 mm Hg entry in heart.csv.`}
            >
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={charts.resting_bp_distribution}
                  margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2ecf5" vertical={false} />
                  <XAxis dataKey="bucket" tick={{ fontSize: 11, fill: '#475569' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip
                    contentStyle={{ borderRadius: '12px', borderColor: '#e2ecf5', fontSize: '12px' }}
                  />
                  <Bar dataKey="total" name="Patients" fill="#0ea5e9" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>

            <ChartCard
              title="Maximum Heart Rate Distribution"
              subtitle="Peak achieved exercise heart rate brackets (bpm)"
              badge={<StatusBadge variant="neutral">60–202 bpm</StatusBadge>}
              footer="Lower maximum heart rates frequently co-occur with positive heart disease status."
            >
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={charts.max_hr_distribution}
                  margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2ecf5" vertical={false} />
                  <XAxis dataKey="bucket" tick={{ fontSize: 11, fill: '#475569' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip
                    contentStyle={{ borderRadius: '12px', borderColor: '#e2ecf5', fontSize: '12px' }}
                  />
                  <Bar dataKey="total" name="Patients" fill="#12134a" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>

            <ChartCard
              title="Heart Disease Target Distribution"
              subtitle="Class balance within the active dataset slice"
              badge={<StatusBadge variant="blue">{data.cohortAverages.positiveRate}% Positive</StatusBadge>}
              footer={`Overall heart.csv balance: ${data.metadata.positiveCount} positive (55.3%) vs ${data.metadata.negativeCount} negative (44.7%).`}
            >
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={charts.heart_disease_distribution}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={58}
                    outerRadius={92}
                    paddingAngle={3}
                  >
                    {charts.heart_disease_distribution.map((entry) => (
                      <Cell key={entry.key} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(val, name) => [`${val} patients`, name]}
                    contentStyle={{ borderRadius: '12px', borderColor: '#e2ecf5', fontSize: '12px' }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                </PieChart>
              </ResponsiveContainer>
            </ChartCard>

            <ChartCard
              title="Chest Pain Type vs Heart Disease"
              subtitle="Outcome breakdown across ASY, NAP, ATA, and TA categories"
              badge={<StatusBadge variant="rose">Cohort Breakdown</StatusBadge>}
              footer="Stacked count of Class 0 vs Class 1 across clinical chest pain presentation types."
            >
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={charts.chest_pain_analysis}
                  margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2ecf5" vertical={false} />
                  <XAxis dataKey="code" tick={{ fontSize: 11, fill: '#0f2942' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip
                    contentStyle={{ borderRadius: '12px', borderColor: '#e2ecf5', fontSize: '12px' }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar
                    dataKey="negative"
                    stackId="a"
                    name="No Heart Disease (0)"
                    fill="#10b981"
                    radius={[0, 0, 0, 0]}
                  />
                  <Bar
                    dataKey="positive"
                    stackId="a"
                    name="Heart Disease (1)"
                    fill="#ec531c"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>
          </div>
        </section>
      )}
    </div>
  );
}
