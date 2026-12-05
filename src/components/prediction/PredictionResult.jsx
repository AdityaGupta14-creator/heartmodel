import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  Code2,
  Info,
  ShieldAlert,
  Sparkles,
  Stethoscope,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useDatasetAnalytics } from '../../hooks/useDatasetAnalytics';
import { explainPrediction } from '../../services/api.js';
import { encodeFeaturesForModel } from '../../utils/featureEncoding';
import {
  describeInputValue,
  formatDateTime,
  formatProbability,
  getClassificationMeta,
} from '../../utils/formatters';
import ChartCard from '../common/ChartCard';
import StatusBadge from '../common/StatusBadge';

function FeatureImpactTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const item = payload[0].payload;
  const isRisk = item.impact >= 0;
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs shadow-md">
      <p className="font-semibold text-[#0f2942]">{item.label}</p>
      <p className={`mt-1 font-mono font-semibold ${isRisk ? 'text-rose-600' : 'text-teal-700'}`}>
        SHAP log-odds: {isRisk ? '+' : ''}
        {item.impact.toFixed(4)}
      </p>
      <p className="mt-0.5 text-[11px] text-slate-500">
        {isRisk
          ? 'Pushes model prediction toward Class 1'
          : 'Pushes model prediction toward Class 0'}
      </p>
    </div>
  );
}

export default function PredictionResult({ result }) {
  const [showPayload, setShowPayload] = useState(false);
  const [shapDetails, setShapDetails] = useState(null);
  const { data: analyticsData } = useDatasetAnalytics();

  useEffect(() => {
    if (!result?.input) return;
    let cancelled = false;
    explainPrediction(result.input)
      .then((res) => {
        if (!cancelled) setShapDetails(res);
      })
      .catch(() => {
        if (!cancelled) setShapDetails(null);
      });
    return () => {
      cancelled = true;
    };
  }, [result]);

  if (!result) return null;

  const meta = getClassificationMeta(result.prediction);
  const formattedProb = formatProbability(result.probability);
  const isPositive = meta.code === 1;
  const cohortAvg = analyticsData?.cohortAverages || null;
  const encoded = result.encodedVector
    ? { orderedVector: result.encodedVector, namedFeatures: result.encodedFeatures }
    : encodeFeaturesForModel(result.input);

  const contributions =
    shapDetails?.all_contributions?.length > 0
      ? shapDetails.all_contributions
      : result.featureContributions || [];

  const topContributions = contributions.slice(0, 10);
  const positiveDrivers = contributions.filter((c) => c.impact > 0).slice(0, 4);
  const negativeDrivers = contributions.filter((c) => c.impact < 0).slice(0, 4);

  const summaryItems = [
    { label: 'Age', value: `${result.input.Age} yrs`, key: 'Age' },
    { label: 'Biological Sex', value: describeInputValue('Sex', result.input.Sex), key: 'Sex' },
    {
      label: 'Chest Pain Type',
      value: describeInputValue('ChestPainType', result.input.ChestPainType),
      key: 'ChestPainType',
    },
    { label: 'Resting BP', value: `${result.input.RestingBP} mm Hg`, key: 'RestingBP' },
    { label: 'Cholesterol', value: `${result.input.Cholesterol} mg/dL`, key: 'Cholesterol' },
    {
      label: 'Fasting Blood Sugar',
      value: describeInputValue('FastingBS', result.input.FastingBS),
      key: 'FastingBS',
    },
    {
      label: 'Resting ECG',
      value: describeInputValue('RestingECG', result.input.RestingECG),
      key: 'RestingECG',
    },
    { label: 'Maximum Heart Rate', value: `${result.input.MaxHR} bpm`, key: 'MaxHR' },
    {
      label: 'Exercise Angina',
      value: describeInputValue('ExerciseAngina', result.input.ExerciseAngina),
      key: 'ExerciseAngina',
    },
    { label: 'Oldpeak (ST Depression)', value: `${result.input.Oldpeak} mm`, key: 'Oldpeak' },
    {
      label: 'ST Slope',
      value: describeInputValue('ST_Slope', result.input.ST_Slope),
      key: 'ST_Slope',
    },
  ];

  const comparisonData = cohortAvg
    ? [
        { metric: 'Age (yrs)', patient: Number(result.input.Age), datasetAvg: cohortAvg.avgAge },
        {
          metric: 'Resting BP',
          patient: Number(result.input.RestingBP),
          datasetAvg: cohortAvg.avgBp,
        },
        {
          metric: 'Cholesterol',
          patient: Number(result.input.Cholesterol),
          datasetAvg: cohortAvg.avgChol,
        },
        { metric: 'Max HR', patient: Number(result.input.MaxHR), datasetAvg: cohortAvg.avgHr },
      ]
    : [];

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/predict"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#0f2942] transition hover:bg-slate-50"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            New Prediction
          </Link>
          <Link
            to="/analytics"
            className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50/80 px-3.5 py-2 text-xs font-semibold text-blue-700 transition hover:bg-blue-100/80"
          >
            <BarChart3 className="h-3.5 w-3.5" />
            Compare on Health Analytics
          </Link>
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-500">
          <span className="font-mono font-semibold text-[#0f2942]">{result.id}</span>
          <span>•</span>
          <span>{formatDateTime(result.createdAt)}</span>
        </div>
      </div>

      {/* Primary Result Summary */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div
          className={`card-surface p-6 lg:col-span-7 ${
            isPositive ? 'border-rose-200/90' : 'border-teal-200/90'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <StatusBadge variant={meta.badgeVariant} dot>
              {meta.shortLabel}
            </StatusBadge>
            <StatusBadge variant="teal">Live FastAPI • cardio_pipeline.pkl</StatusBadge>
          </div>

          <div className="mt-4 flex items-start gap-4">
            <div
              className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${
                isPositive ? 'bg-rose-50 text-rose-600' : 'bg-teal-50 text-teal-600'
              }`}
            >
              {isPositive ? (
                <ShieldAlert className="h-6 w-6" />
              ) : (
                <CheckCircle2 className="h-6 w-6" />
              )}
            </div>
            <div>
              <h2 className="font-display text-xl font-bold text-[#0f2942] sm:text-2xl">
                {result.predictionLabel || meta.title}
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{meta.summary}</p>
            </div>
          </div>

          <div className="mt-6 rounded-xl border border-slate-200/80 bg-[#f8fbff] p-4">
            <div className="flex items-start gap-2.5 text-xs leading-relaxed text-slate-600">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
              <p>
                <strong className="text-[#0f2942]">Experimental ML Disclaimer:</strong>{' '}
                {result.disclaimer ||
                  'This output reflects statistical pattern matching by LogisticRegression (cardio_pipeline.pkl) and is not a medical diagnosis. It cannot confirm the presence or absence of heart disease. Always consult a qualified healthcare professional.'}
              </p>
            </div>
          </div>
        </div>

        {/* Model-Estimated Probability Card */}
        <div className="card-surface flex flex-col justify-between p-6 lg:col-span-5">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                Model-Estimated Probability
              </span>
              <Stethoscope className="h-4 w-4 text-blue-600" />
            </div>

            {formattedProb ? (
              <div className="mt-4">
                <div className="flex items-baseline gap-2">
                  <span
                    className={`tabular-nums font-display text-4xl font-extrabold ${
                      isPositive ? 'text-rose-600' : 'text-teal-700'
                    }`}
                  >
                    {formattedProb}
                  </span>
                  <span className="text-xs font-medium text-slate-500">
                    positive-class probability (Class 1)
                  </span>
                </div>

                <div className="mt-4">
                  <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        isPositive ? 'bg-rose-500' : 'bg-teal-600'
                      }`}
                      style={{ width: `${Math.round(result.probability * 100)}%` }}
                    />
                  </div>
                  <div className="mt-1.5 flex justify-between text-[11px] font-medium text-slate-400">
                    <span>0% (Class 0)</span>
                    <span>50% Threshold</span>
                    <span>100% (Class 1)</span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4 text-center">
                <p className="text-sm font-semibold text-slate-600">
                  Probability Not Provided
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  The trained model did not expose a calibrated probability estimate for this prediction.
                </p>
              </div>
            )}
          </div>

          <div className="mt-5 space-y-1.5 border-t border-slate-100 pt-3 text-xs text-slate-500">
            <div className="flex justify-between">
              <span>Model:</span>
              <span className="font-mono font-medium text-[#0f2942]">{result.modelName}</span>
            </div>
            {(shapDetails?.base_value !== undefined || result.shapBaseValue !== null) && (
              <div className="flex justify-between">
                <span>SHAP Base Log-Odds:</span>
                <span className="font-mono font-medium text-[#0f2942]">
                  {(shapDetails?.base_value ?? result.shapBaseValue)?.toFixed(4)}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* SHAP Explanations + Cohort Comparison Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <ChartCard
          title="SHAP Feature Contributions (Individual Explanation)"
          subtitle={
            shapDetails?.interpretation_note ||
            'SHAP LinearExplainer contributions in log-odds space relative to dataset baseline'
          }
          badge={
            <StatusBadge variant={contributions.length ? 'blue' : 'neutral'}>
              {result.explanationMethod || 'SHAP LinearExplainer'}
            </StatusBadge>
          }
          heightClass="h-96"
          footer="Positive SHAP values (rose) shift the model's log-odds toward Class 1; negative values (teal) shift toward Class 0. Feature contributions reflect statistical model behavior, not causal medical effects."
        >
          {topContributions.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={topContributions}
                layout="vertical"
                margin={{ top: 8, right: 20, left: 10, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2ecf5" horizontal={false} />
                <XAxis
                  type="number"
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  domain={['auto', 'auto']}
                />
                <YAxis
                  dataKey="label"
                  type="category"
                  width={175}
                  tick={{ fontSize: 11, fill: '#0f2942' }}
                />
                <Tooltip content={<FeatureImpactTooltip />} />
                <ReferenceLine x={0} stroke="#94a3b8" strokeDasharray="3 3" />
                <Bar dataKey="impact" radius={[4, 4, 4, 4]}>
                  {topContributions.map((entry, idx) => (
                    <Cell
                      key={`contrib-${idx}`}
                      fill={entry.impact >= 0 ? '#e11d48' : '#0d9488'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex h-full items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center text-xs text-slate-500">
              SHAP feature explanations were unavailable for this prediction.
            </div>
          )}
        </ChartCard>

        <ChartCard
          title="Individual Patient vs Dataset Cohort Average"
          subtitle="Distinguishing entered individual measurements from aggregate heart.csv averages"
          badge={<StatusBadge variant="teal">Individual vs Dataset</StatusBadge>}
          heightClass="h-96"
          footer="Blue bars reflect the individual patient's entered values; slate bars show heart.csv cohort means from FastAPI /analytics."
        >
          {comparisonData.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={comparisonData}
                margin={{ top: 10, right: 16, left: 0, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2ecf5" vertical={false} />
                <XAxis dataKey="metric" tick={{ fontSize: 11, fill: '#0f2942' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '12px',
                    borderColor: '#e2ecf5',
                    fontSize: '12px',
                  }}
                />
                <Bar
                  dataKey="patient"
                  name="Individual Measurement"
                  fill="#ec531c"
                  radius={[6, 6, 0, 0]}
                />
                <Bar
                  dataKey="datasetAvg"
                  name="Dataset Cohort Mean"
                  fill="#4f5bd5"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex h-full items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center text-xs text-slate-500">
              Dataset cohort averages will display when FastAPI /analytics is reachable.
            </div>
          )}
        </ChartCard>
      </div>

      {/* Positive vs Negative SHAP Breakdown */}
      {contributions.length > 0 && (
        <section className="card-surface p-5 sm:p-6">
          <div className="mb-4 flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-blue-600" />
            <h3 className="text-base font-bold text-[#0f2942]">
              Directional SHAP Breakdown (Log-Odds)
            </h3>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-rose-100 bg-rose-50/40 p-4">
              <p className="text-xs font-bold tracking-wide text-rose-800 uppercase">
                Top Positive Contributions (Toward Class 1)
              </p>
              <ul className="mt-3 space-y-2 text-xs">
                {positiveDrivers.length > 0 ? (
                  positiveDrivers.map((item) => (
                    <li key={item.feature} className="flex items-center justify-between">
                      <span className="text-[#0f2942]">{item.label}</span>
                      <span className="tabular-nums font-mono font-semibold text-rose-700">
                        +{item.impact.toFixed(4)}
                      </span>
                    </li>
                  ))
                ) : (
                  <li className="text-slate-500">No features shifted positively.</li>
                )}
              </ul>
            </div>

            <div className="rounded-xl border border-teal-100 bg-teal-50/40 p-4">
              <p className="text-xs font-bold tracking-wide text-teal-800 uppercase">
                Top Negative Contributions (Toward Class 0)
              </p>
              <ul className="mt-3 space-y-2 text-xs">
                {negativeDrivers.length > 0 ? (
                  negativeDrivers.map((item) => (
                    <li key={item.feature} className="flex items-center justify-between">
                      <span className="text-[#0f2942]">{item.label}</span>
                      <span className="tabular-nums font-mono font-semibold text-teal-700">
                        {item.impact.toFixed(4)}
                      </span>
                    </li>
                  ))
                ) : (
                  <li className="text-slate-500">No features shifted negatively.</li>
                )}
              </ul>
            </div>
          </div>
        </section>
      )}

      {/* Input Parameter Summary */}
      <section className="card-surface p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-[#0f2942]">
              Input Parameter Summary
            </h3>
            <p className="text-xs text-slate-500">
              Submitted clinical measurements and categorical values
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowPayload((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#0f2942] transition hover:bg-slate-50"
          >
            <Code2 className="h-3.5 w-3.5 text-blue-600" />
            {showPayload ? 'Hide API Payload' : 'Inspect API & Model Payload'}
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {summaryItems.map((item) => (
            <div
              key={item.key}
              className="rounded-xl border border-slate-200/80 bg-[#f8fbff] px-3.5 py-3"
            >
              <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                {item.label}
              </p>
              <p className="mt-1 text-sm font-semibold text-[#0f2942]">{item.value}</p>
            </div>
          ))}
        </div>

        {showPayload && (
          <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div>
              <p className="mb-1.5 text-xs font-semibold text-slate-600">
                FastAPI Request JSON (<code className="font-mono">POST /predict</code>)
              </p>
              <pre className="overflow-x-auto rounded-xl bg-slate-950 p-3.5 font-mono text-xs text-slate-100">
                {JSON.stringify(result.input, null, 2)}
              </pre>
            </div>
            <div>
              <p className="mb-1.5 text-xs font-semibold text-slate-600">
                Transformed 15-Feature Vector (<code className="font-mono">cardio_pipeline.pkl</code>)
              </p>
              <pre className="overflow-x-auto rounded-xl bg-slate-950 p-3.5 font-mono text-xs text-teal-300">
                {JSON.stringify(encoded.namedFeatures, null, 2)}
              </pre>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
