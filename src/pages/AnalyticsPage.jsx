import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  Database,
  Filter,
  RotateCcw,
  Stethoscope,
  UserCheck,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import ChartCard from '../components/common/ChartCard';
import ErrorMessage from '../components/common/ErrorMessage';
import LoadingState from '../components/common/LoadingState';
import StatusBadge from '../components/common/StatusBadge';
import { useDatasetAnalytics } from '../hooks/useDatasetAnalytics';
import { usePredictionHistory } from '../hooks/usePredictionHistory';
import {
  computePercentileFromSorted,
  DEFAULT_ANALYTICS_FILTERS,
  findActiveBucket,
} from '../utils/analyticsTransforms';
import { CHEST_PAIN_OPTIONS } from '../utils/featureEncoding';

function CustomCohortTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  const row = payload[0]?.payload;
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs shadow-md">
      <p className="font-bold text-[#0f2942]">{label}</p>
      <div className="mt-1.5 space-y-1">
        {payload.map((entry) => (
          <div key={entry.dataKey} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-slate-600">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: entry.color }}
              />
              {entry.name}
            </span>
            <span className="tabular-nums font-semibold text-[#0f2942]">{entry.value}</span>
          </div>
        ))}
        {row && typeof row.positiveRate === 'number' && (
          <div className="mt-1 border-t border-slate-100 pt-1 text-[11px] text-slate-500">
            Positive share: <strong className="text-[#0f2942]">{row.positiveRate}%</strong>
          </div>
        )}
      </div>
    </div>
  );
}

export default function AnalyticsPage() {
  const [filters, setFilters] = useState(DEFAULT_ANALYTICS_FILTERS);
  const { data, loading, error, reload } = useDatasetAnalytics(filters);
  const { predictions, activePrediction } = usePredictionHistory();

  const [selectedPatientId, setSelectedPatientId] = useState(
    () => activePrediction?.id || '',
  );

  const selectedPatient = useMemo(() => {
    if (!selectedPatientId) return null;
    return predictions.find((r) => r.id === selectedPatientId) || null;
  }, [predictions, selectedPatientId]);

  const charts = data?.charts || null;
  const cohortStats = data?.cohortAverages || null;
  const percentilesRef = data?.percentilesReference || null;

  const patientBuckets = useMemo(() => {
    if (!selectedPatient?.input || !charts) return {};
    const inp = selectedPatient.input;
    return {
      ageBucket: findActiveBucket(charts.age_distribution, Number(inp.Age)),
      cholBucket: findActiveBucket(charts.cholesterol_distribution, Number(inp.Cholesterol)),
      bpBucket: findActiveBucket(charts.resting_bp_distribution, Number(inp.RestingBP)),
      hrBucket: findActiveBucket(charts.max_hr_distribution, Number(inp.MaxHR)),
      cpCode: inp.ChestPainType,
      slopeCode: inp.ST_Slope,
      percentiles: {
        age: computePercentileFromSorted(percentilesRef?.age, Number(inp.Age)),
        bp: computePercentileFromSorted(percentilesRef?.bp, Number(inp.RestingBP)),
        chol: computePercentileFromSorted(percentilesRef?.chol, Number(inp.Cholesterol)),
        hr: computePercentileFromSorted(percentilesRef?.hr, Number(inp.MaxHR)),
      },
    };
  }, [selectedPatient, charts, percentilesRef]);

  const updateFilter = (key, val) => {
    setFilters((prev) => ({ ...prev, [key]: val }));
  };

  if (loading && !data) {
    return <LoadingState title="Fetching dataset analytics from FastAPI..." />;
  }

  if (error) {
    return (
      <ErrorMessage
        title="Unable to load dataset analytics"
        message={error}
        onRetry={reload}
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Dataset vs Individual Distinction Header */}
      <section className="card-surface p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#0f2942]">
                <Database className="h-4 w-4 text-teal-600" />
                Dataset-Level Aggregate vs Individual Measurement
              </span>
              {data?.metadata && (
                <StatusBadge variant="teal">
                  Cohort: {data.metadata.filteredRecords} / {data.metadata.totalRecords} records
                </StatusBadge>
              )}
              {selectedPatient && (
                <StatusBadge variant="blue">
                  Individual Overlay: {selectedPatient.id}
                </StatusBadge>
              )}
            </div>
            <p className="text-xs text-slate-500">
              Aggregate distributions are computed live by FastAPI from{' '}
              <code className="font-mono">heart.csv</code>. Select a real patient prediction
              below to overlay individual measurements onto population histograms.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <label
              htmlFor="patient-overlay-select"
              className="text-xs font-semibold text-slate-600"
            >
              Individual Overlay:
            </label>
            <select
              id="patient-overlay-select"
              value={selectedPatientId}
              onChange={(e) => setSelectedPatientId(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-[#0f2942] focus:border-blue-500 focus:outline-none"
            >
              <option value="">None (Dataset Statistics Only)</option>
              {predictions.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.id} — Age {item.input.Age}, {item.input.Sex}, {item.input.ChestPainType}
                </option>
              ))}
            </select>
            <Link
              to="/predict"
              className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 transition hover:bg-blue-100"
            >
              <Stethoscope className="h-3.5 w-3.5" />
              New Measurement
            </Link>
          </div>
        </div>

        {/* Comparison strip when an individual measurement is selected */}
        {selectedPatient && cohortStats ? (
          <div className="mt-4 rounded-xl border border-blue-200/80 bg-[#f5f9ff] p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <UserCheck className="h-4 w-4 text-blue-600" />
                <span className="text-xs font-bold text-[#0f2942]">
                  Individual Measurement ({selectedPatient.id}) vs Filtered Dataset Mean
                </span>
                <StatusBadge variant="teal">Live Pipeline Prediction</StatusBadge>
              </div>
              <span className="text-[11px] text-slate-500">
                Blue dashed lines on charts mark the individual patient&apos;s distribution bucket.
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-lg border border-blue-100 bg-white p-3">
                <p className="text-[11px] font-medium text-slate-500">Age</p>
                <p className="tabular-nums mt-0.5 text-base font-bold text-blue-700">
                  {selectedPatient.input.Age} yrs
                </p>
                <p className="text-[11px] text-slate-500">
                  Cohort mean: {cohortStats.avgAge} yrs
                  {patientBuckets.percentiles?.age !== null &&
                  patientBuckets.percentiles?.age !== undefined
                    ? ` (${patientBuckets.percentiles.age}th pct)`
                    : ''}
                </p>
              </div>
              <div className="rounded-lg border border-blue-100 bg-white p-3">
                <p className="text-[11px] font-medium text-slate-500">Resting BP</p>
                <p className="tabular-nums mt-0.5 text-base font-bold text-blue-700">
                  {selectedPatient.input.RestingBP} mm Hg
                </p>
                <p className="text-[11px] text-slate-500">
                  Cohort mean: {cohortStats.avgBp} mm Hg
                  {patientBuckets.percentiles?.bp !== null &&
                  patientBuckets.percentiles?.bp !== undefined
                    ? ` (${patientBuckets.percentiles.bp}th pct)`
                    : ''}
                </p>
              </div>
              <div className="rounded-lg border border-blue-100 bg-white p-3">
                <p className="text-[11px] font-medium text-slate-500">Cholesterol</p>
                <p className="tabular-nums mt-0.5 text-base font-bold text-blue-700">
                  {selectedPatient.input.Cholesterol} mg/dL
                </p>
                <p className="text-[11px] text-slate-500">
                  Cohort mean: {cohortStats.avgChol} mg/dL
                  {patientBuckets.percentiles?.chol !== null &&
                  patientBuckets.percentiles?.chol !== undefined
                    ? ` (${patientBuckets.percentiles.chol}th pct)`
                    : ''}
                </p>
              </div>
              <div className="rounded-lg border border-blue-100 bg-white p-3">
                <p className="text-[11px] font-medium text-slate-500">Max Heart Rate</p>
                <p className="tabular-nums mt-0.5 text-base font-bold text-blue-700">
                  {selectedPatient.input.MaxHR} bpm
                </p>
                <p className="text-[11px] text-slate-500">
                  Cohort mean: {cohortStats.avgHr} bpm
                  {patientBuckets.percentiles?.hr !== null &&
                  patientBuckets.percentiles?.hr !== undefined
                    ? ` (${patientBuckets.percentiles.hr}th pct)`
                    : ''}
                </p>
              </div>
            </div>
          </div>
        ) : cohortStats ? (
          <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl border border-slate-100 bg-[#f8fbff] p-3.5 sm:grid-cols-5">
            <div>
              <p className="text-[11px] text-slate-500">Filtered Cohort</p>
              <p className="tabular-nums text-sm font-bold text-[#0f2942]">
                {cohortStats.count} patients
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-500">Positive Rate</p>
              <p className="tabular-nums text-sm font-bold text-rose-600">
                {cohortStats.positiveRate}%
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-500">Mean Age</p>
              <p className="tabular-nums text-sm font-bold text-[#0f2942]">
                {cohortStats.avgAge} yrs
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-500">Mean Resting BP</p>
              <p className="tabular-nums text-sm font-bold text-[#0f2942]">
                {cohortStats.avgBp} mm Hg
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-500">Mean Max HR</p>
              <p className="tabular-nums text-sm font-bold text-[#0f2942]">
                {cohortStats.avgHr} bpm
              </p>
            </div>
          </div>
        ) : null}
      </section>

      {/* Interactive Filters Bar */}
      <section aria-label="Dataset Cohort Filters" className="card-surface p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-blue-600" />
            <h2 className="text-sm font-bold text-[#0f2942]">Cohort Filters</h2>
            {loading && <span className="text-xs text-blue-600">Updating...</span>}
          </div>
          <button
            type="button"
            onClick={() => setFilters(DEFAULT_ANALYTICS_FILTERS)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Filters
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div>
            <label htmlFor="filter-sex" className="mb-1 block text-xs font-medium text-slate-600">
              Sex
            </label>
            <select
              id="filter-sex"
              value={filters.sex}
              onChange={(e) => updateFilter('sex', e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-[#0f2942]"
            >
              <option value="ALL">All Sexes</option>
              <option value="M">Male (M)</option>
              <option value="F">Female (F)</option>
            </select>
          </div>

          <div>
            <label htmlFor="filter-cp" className="mb-1 block text-xs font-medium text-slate-600">
              Chest Pain
            </label>
            <select
              id="filter-cp"
              value={filters.chestPain}
              onChange={(e) => updateFilter('chestPain', e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-[#0f2942]"
            >
              <option value="ALL">All Types</option>
              {CHEST_PAIN_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.shortLabel} ({opt.value})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="filter-fbs" className="mb-1 block text-xs font-medium text-slate-600">
              Fasting BS
            </label>
            <select
              id="filter-fbs"
              value={filters.fastingBS}
              onChange={(e) => updateFilter('fastingBS', e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-[#0f2942]"
            >
              <option value="ALL">All Levels</option>
              <option value="0">&lt;= 120 mg/dL (0)</option>
              <option value="1">&gt; 120 mg/dL (1)</option>
            </select>
          </div>

          <div>
            <label htmlFor="filter-angina" className="mb-1 block text-xs font-medium text-slate-600">
              Exercise Angina
            </label>
            <select
              id="filter-angina"
              value={filters.exerciseAngina}
              onChange={(e) => updateFilter('exerciseAngina', e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-[#0f2942]"
            >
              <option value="ALL">All</option>
              <option value="Y">Yes (Y)</option>
              <option value="N">No (N)</option>
            </select>
          </div>

          <div>
            <label htmlFor="filter-outcome" className="mb-1 block text-xs font-medium text-slate-600">
              Target Outcome
            </label>
            <select
              id="filter-outcome"
              value={filters.outcome}
              onChange={(e) => updateFilter('outcome', e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-[#0f2942]"
            >
              <option value="ALL">All Outcomes</option>
              <option value="1">Heart Disease (1)</option>
              <option value="0">No Heart Disease (0)</option>
            </select>
          </div>

          <div className="flex flex-col justify-end">
            <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-1.5 text-xs font-medium text-[#0f2942]">
              <input
                type="checkbox"
                checked={filters.excludeZeroChol}
                onChange={(e) => updateFilter('excludeZeroChol', e.target.checked)}
                className="h-3.5 w-3.5 rounded accent-blue-600"
              />
              <span>Exclude Chol = 0 ({data?.metadata?.zeroCholesterolCount ?? 172})</span>
            </label>
          </div>
        </div>
      </section>

      {cohortStats && cohortStats.count === 0 ? (
        <div className="card-surface px-6 py-12 text-center">
          <Activity className="mx-auto mb-3 h-8 w-8 text-slate-400" />
          <h3 className="text-sm font-bold text-[#0f2942]">
            No dataset records match the active filter combination
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            Try widening your filter selections or resetting to view all 918 records.
          </p>
        </div>
      ) : charts ? (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          <ChartCard
            title="Age vs Heart Disease Distribution"
            subtitle="Cohort split by age decade comparing Class 0 vs Class 1 outcomes"
            badge={
              patientBuckets.ageBucket && (
                <StatusBadge variant="blue">Patient: {patientBuckets.ageBucket}</StatusBadge>
              )
            }
            heightClass="h-80"
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={charts.age_distribution}
                margin={{ top: 10, right: 16, left: -10, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2ecf5" vertical={false} />
                <XAxis dataKey="bucket" tick={{ fontSize: 11, fill: '#0f2942' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip content={<CustomCohortTooltip />} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                {patientBuckets.ageBucket && (
                  <ReferenceLine
                    x={patientBuckets.ageBucket}
                    stroke="#1d6fe8"
                    strokeWidth={2}
                    strokeDasharray="4 4"
                    label={{ value: 'Patient', position: 'top', fill: '#1d6fe8', fontSize: 11 }}
                  />
                )}
                <Bar dataKey="negative" name="No Heart Disease (0)" fill="#0d9488" radius={[4, 4, 0, 0]} />
                <Bar dataKey="positive" name="Heart Disease (1)" fill="#e11d48" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>

          <ChartCard
            title="Cholesterol vs Heart Disease"
            subtitle="Serum cholesterol tiers (mg/dL) split by outcome status"
            badge={
              patientBuckets.cholBucket && (
                <StatusBadge variant="blue">Patient: {patientBuckets.cholBucket}</StatusBadge>
              )
            }
            heightClass="h-80"
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={charts.cholesterol_distribution}
                margin={{ top: 10, right: 16, left: -10, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2ecf5" vertical={false} />
                <XAxis dataKey="bucket" tick={{ fontSize: 11, fill: '#0f2942' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip content={<CustomCohortTooltip />} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                {patientBuckets.cholBucket && (
                  <ReferenceLine
                    x={patientBuckets.cholBucket}
                    stroke="#1d6fe8"
                    strokeWidth={2}
                    strokeDasharray="4 4"
                    label={{ value: 'Patient', position: 'top', fill: '#1d6fe8', fontSize: 11 }}
                  />
                )}
                <Bar dataKey="negative" name="No Heart Disease (0)" fill="#0d9488" radius={[4, 4, 0, 0]} />
                <Bar dataKey="positive" name="Heart Disease (1)" fill="#e11d48" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>

          <ChartCard
            title="Resting Blood Pressure Distribution"
            subtitle="Systolic BP intervals vs heart disease outcome"
            badge={
              patientBuckets.bpBucket && (
                <StatusBadge variant="blue">Patient: {patientBuckets.bpBucket}</StatusBadge>
              )
            }
            heightClass="h-80"
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={charts.resting_bp_distribution}
                margin={{ top: 10, right: 16, left: -10, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2ecf5" vertical={false} />
                <XAxis dataKey="bucket" tick={{ fontSize: 11, fill: '#0f2942' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip content={<CustomCohortTooltip />} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                {patientBuckets.bpBucket && (
                  <ReferenceLine
                    x={patientBuckets.bpBucket}
                    stroke="#1d6fe8"
                    strokeWidth={2}
                    strokeDasharray="4 4"
                    label={{ value: 'Patient', position: 'top', fill: '#1d6fe8', fontSize: 11 }}
                  />
                )}
                <Bar dataKey="negative" name="No Heart Disease (0)" stackId="bp" fill="#0d9488" />
                <Bar
                  dataKey="positive"
                  name="Heart Disease (1)"
                  stackId="bp"
                  fill="#e11d48"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>

          <ChartCard
            title="Maximum Heart Rate Analysis"
            subtitle="Exercise stress peak heart rate trend across positive and negative cases"
            badge={
              patientBuckets.hrBucket && (
                <StatusBadge variant="blue">Patient: {patientBuckets.hrBucket}</StatusBadge>
              )
            }
            heightClass="h-80"
          >
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={charts.max_hr_distribution}
                margin={{ top: 10, right: 16, left: -10, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2ecf5" vertical={false} />
                <XAxis dataKey="bucket" tick={{ fontSize: 11, fill: '#0f2942' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip content={<CustomCohortTooltip />} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                {patientBuckets.hrBucket && (
                  <ReferenceLine
                    x={patientBuckets.hrBucket}
                    stroke="#1d6fe8"
                    strokeWidth={2}
                    strokeDasharray="4 4"
                    label={{ value: 'Patient', position: 'top', fill: '#1d6fe8', fontSize: 11 }}
                  />
                )}
                <Area
                  type="monotone"
                  dataKey="negative"
                  name="No Heart Disease (0)"
                  stroke="#0d9488"
                  fill="#ccfbf1"
                  strokeWidth={2}
                />
                <Area
                  type="monotone"
                  dataKey="positive"
                  name="Heart Disease (1)"
                  stroke="#e11d48"
                  fill="#ffe4e6"
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </ChartCard>

          <ChartCard
            title="Chest Pain Type Comparison"
            subtitle="Outcome distribution across ASY, ATA, NAP, and TA categories"
            badge={
              patientBuckets.cpCode && (
                <StatusBadge variant="blue">Patient: {patientBuckets.cpCode}</StatusBadge>
              )
            }
            heightClass="h-80"
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={charts.chest_pain_analysis}
                margin={{ top: 10, right: 16, left: -10, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2ecf5" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#0f2942' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip content={<CustomCohortTooltip />} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="negative" name="No Heart Disease (0)" stackId="cp" fill="#0d9488" />
                <Bar
                  dataKey="positive"
                  name="Heart Disease (1)"
                  stackId="cp"
                  fill="#e11d48"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>

          <ChartCard
            title="ST Slope Analysis"
            subtitle="Peak exercise ST segment slope (Up, Flat, Down) vs heart disease"
            badge={
              patientBuckets.slopeCode && (
                <StatusBadge variant="blue">Patient: {patientBuckets.slopeCode}</StatusBadge>
              )
            }
            heightClass="h-80"
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={charts.st_slope_analysis}
                margin={{ top: 10, right: 16, left: -10, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2ecf5" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#0f2942' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip content={<CustomCohortTooltip />} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="negative" name="No Heart Disease (0)" fill="#0d9488" radius={[4, 4, 0, 0]} />
                <Bar dataKey="positive" name="Heart Disease (1)" fill="#e11d48" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>
        </div>
      ) : null}
    </div>
  );
}
