import { useMemo, useState } from 'react';
import {
  Activity,
  HeartPulse,
  HelpCircle,
  RotateCcw,
  Sparkles,
  User,
  Zap,
} from 'lucide-react';
import {
  buildPredictRequestPayload,
  CHEST_PAIN_OPTIONS,
  CLINICAL_RANGES,
  DEFAULT_PREDICTION_INPUT,
  encodeFeaturesForModel,
  EXERCISE_ANGINA_OPTIONS,
  FASTING_BS_OPTIONS,
  FEATURE_COLUMNS,
  RESTING_ECG_OPTIONS,
  SAMPLE_PRESETS,
  SEX_OPTIONS,
  ST_SLOPE_OPTIONS,
} from '../../utils/featureEncoding';
import { validatePredictionForm } from '../../utils/validation';
import ErrorMessage from '../common/ErrorMessage';
import StatusBadge from '../common/StatusBadge';

function FieldLabel({ htmlFor, label, unit, hint }) {
  return (
    <div className="mb-1.5 flex items-baseline justify-between gap-2">
      <label
        htmlFor={htmlFor}
        className="text-sm font-semibold text-[#0f2942]"
      >
        {label}
        {unit && <span className="ml-1 font-normal text-slate-400">({unit})</span>}
      </label>
      {hint && <span className="text-[11px] text-slate-400">{hint}</span>}
    </div>
  );
}

function NumericSliderField({
  id,
  name,
  label,
  unit,
  value,
  range,
  description,
  error,
  onChange,
}) {
  const numericVal = Number(value);
  const clampedSlider = Number.isFinite(numericVal)
    ? Math.min(range.max, Math.max(range.min, numericVal))
    : range.min;

  return (
    <div className="rounded-xl border border-slate-200/80 bg-slate-50/40 p-3.5 transition focus-within:border-blue-300 focus-within:bg-white">
      <FieldLabel
        htmlFor={id}
        label={label}
        unit={unit}
        hint={`Dataset: ${range.datasetMin}–${range.datasetMax}`}
      />
      <div className="flex items-center gap-3">
        <input
          id={id}
          name={name}
          type="number"
          min={range.min}
          max={range.max}
          step={range.step}
          value={value}
          onChange={(e) => onChange(name, e.target.value)}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : `${id}-desc`}
          className={`tabular-nums w-24 shrink-0 rounded-lg border bg-white px-2.5 py-1.5 text-sm font-semibold text-[#0f2942] transition focus:outline-none ${
            error
              ? 'border-rose-400 ring-2 ring-rose-100'
              : 'border-slate-200 focus:border-blue-500 focus:ring-2 focus:ring-blue-100'
          }`}
        />
        <input
          type="range"
          aria-label={`${label} slider`}
          min={range.min}
          max={range.max}
          step={range.step}
          value={clampedSlider}
          onChange={(e) => onChange(name, e.target.value)}
          className="h-1.5 w-full cursor-pointer accent-[#1d6fe8]"
        />
      </div>
      <p id={`${id}-desc`} className="mt-1.5 text-xs text-slate-500">
        {description}
      </p>
      {error && (
        <p id={`${id}-error`} role="alert" className="mt-1 text-xs font-medium text-rose-600">
          {error}
        </p>
      )}
    </div>
  );
}

export default function PredictionForm({
  onSubmit,
  loading = false,
  apiError = null,
  onClearApiError,
  initialValues = DEFAULT_PREDICTION_INPUT,
}) {
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState({});
  const [showEncodingPreview, setShowEncodingPreview] = useState(false);

  const handleFieldChange = (field, rawValue) => {
    setValues((prev) => ({
      ...prev,
      [field]: field === 'FastingBS' ? Number(rawValue) : rawValue,
    }));
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
    if (apiError && onClearApiError) {
      onClearApiError();
    }
  };

  const handleReset = () => {
    setValues(DEFAULT_PREDICTION_INPUT);
    setErrors({});
    if (onClearApiError) onClearApiError();
  };

  const applyPreset = (presetKey) => {
    const preset = SAMPLE_PRESETS[presetKey];
    if (!preset) return;
    setValues(preset.values);
    setErrors({});
    if (onClearApiError) onClearApiError();
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const validationErrors = validatePredictionForm(values);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }
    setErrors({});
    onSubmit(buildPredictRequestPayload(values));
  };

  const encodedPreview = useMemo(() => encodeFeaturesForModel(values), [values]);
  const errorCount = Object.keys(errors).length;

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
      <form
        onSubmit={handleSubmit}
        noValidate
        className="space-y-6 xl:col-span-8"
      >
        {apiError && (
          <ErrorMessage
            title="Prediction Request Error"
            message={apiError}
            onDismiss={onClearApiError}
          />
        )}

        {errorCount > 0 && (
          <ErrorMessage
            title={`Please review ${errorCount} input field${errorCount > 1 ? 's' : ''}`}
            message="One or more clinical values are outside acceptable physiological bounds or missing."
          />
        )}

        {/* Quick presets bar */}
        <div className="card-surface flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-600">
            <Sparkles className="h-4 w-4 text-blue-600" />
            <span>Quick Sample Profiles (for demonstration):</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => applyPreset('lowRisk')}
              className="rounded-lg border border-teal-200 bg-teal-50/70 px-3 py-1.5 text-xs font-semibold text-teal-800 transition hover:bg-teal-100/80"
            >
              Load Lower-Risk Sample
            </button>
            <button
              type="button"
              onClick={() => applyPreset('elevatedRisk')}
              className="rounded-lg border border-rose-200 bg-rose-50/70 px-3 py-1.5 text-xs font-semibold text-rose-800 transition hover:bg-rose-100/80"
            >
              Load Higher-Risk Sample
            </button>
          </div>
        </div>

        {/* Section 1: Personal Information */}
        <section className="card-surface p-5 sm:p-6">
          <div className="mb-5 flex items-center gap-3 border-b border-slate-100 pb-4">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <User className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#0f2942]">
                Personal Information
              </h2>
              <p className="text-xs text-slate-500">
                Patient demographic baseline parameters required by the model
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <NumericSliderField
              id="field-age"
              name="Age"
              label="Age"
              unit="years"
              value={values.Age}
              range={CLINICAL_RANGES.Age}
              description="Patient age in completed years (valid range: 18–110)."
              error={errors.Age}
              onChange={handleFieldChange}
            />

            <div className="rounded-xl border border-slate-200/80 bg-slate-50/40 p-3.5">
              <FieldLabel
                htmlFor="field-sex"
                label="Biological Sex"
                hint="Encoded as Sex_M"
              />
              <div
                role="radiogroup"
                aria-label="Biological Sex"
                className="grid grid-cols-2 gap-2.5 pt-1"
              >
                {SEX_OPTIONS.map((opt) => {
                  const selected = values.Sex === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => handleFieldChange('Sex', opt.value)}
                      className={`rounded-xl border px-3 py-2.5 text-left transition focus-visible:outline-2 focus-visible:outline-blue-600 ${
                        selected
                          ? 'border-blue-500 bg-blue-50/90 text-[#0f2942] ring-1 ring-blue-500/20'
                          : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                      }`}
                    >
                      <div className="text-sm font-semibold">{opt.label}</div>
                      <div className="mt-0.5 text-[11px] text-slate-500">
                        {opt.description}
                      </div>
                    </button>
                  );
                })}
              </div>
              {errors.Sex && (
                <p role="alert" className="mt-1.5 text-xs font-medium text-rose-600">
                  {errors.Sex}
                </p>
              )}
            </div>
          </div>
        </section>

        {/* Section 2: Medical Parameters */}
        <section className="card-surface p-5 sm:p-6">
          <div className="mb-5 flex items-center gap-3 border-b border-slate-100 pb-4">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-teal-600">
              <Activity className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#0f2942]">
                Medical Parameters
              </h2>
              <p className="text-xs text-slate-500">
                Clinical presentation, resting blood pressure, lipid profile, and glycemia
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {/* Chest Pain Type */}
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/40 p-3.5">
              <FieldLabel
                htmlFor="field-cp"
                label="Chest Pain Type"
                hint="4 categories"
              />
              <select
                id="field-cp"
                name="ChestPainType"
                value={values.ChestPainType}
                onChange={(e) => handleFieldChange('ChestPainType', e.target.value)}
                aria-invalid={Boolean(errors.ChestPainType)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-[#0f2942] transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 focus:outline-none"
              >
                {CHEST_PAIN_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <p className="mt-1.5 text-xs text-slate-500">
                {
                  CHEST_PAIN_OPTIONS.find((o) => o.value === values.ChestPainType)
                    ?.description
                }
              </p>
              {errors.ChestPainType && (
                <p role="alert" className="mt-1 text-xs font-medium text-rose-600">
                  {errors.ChestPainType}
                </p>
              )}
            </div>

            {/* Fasting Blood Sugar */}
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/40 p-3.5">
              <FieldLabel
                htmlFor="field-fbs"
                label="Fasting Blood Sugar"
                hint="Threshold: 120 mg/dL"
              />
              <div
                role="radiogroup"
                aria-label="Fasting Blood Sugar"
                className="grid grid-cols-2 gap-2.5"
              >
                {FASTING_BS_OPTIONS.map((opt) => {
                  const selected = Number(values.FastingBS) === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => handleFieldChange('FastingBS', opt.value)}
                      className={`rounded-xl border px-3 py-2 text-left transition focus-visible:outline-2 focus-visible:outline-blue-600 ${
                        selected
                          ? 'border-blue-500 bg-blue-50/90 text-[#0f2942] ring-1 ring-blue-500/20'
                          : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                      }`}
                    >
                      <div className="text-xs font-semibold">{opt.label}</div>
                      <div className="mt-0.5 font-mono text-[11px] text-slate-500">
                        {opt.description}
                      </div>
                    </button>
                  );
                })}
              </div>
              {errors.FastingBS && (
                <p role="alert" className="mt-1 text-xs font-medium text-rose-600">
                  {errors.FastingBS}
                </p>
              )}
            </div>

            <NumericSliderField
              id="field-bp"
              name="RestingBP"
              label="Resting Blood Pressure"
              unit="mm Hg"
              value={values.RestingBP}
              range={CLINICAL_RANGES.RestingBP}
              description="Resting systolic blood pressure at hospital admission."
              error={errors.RestingBP}
              onChange={handleFieldChange}
            />

            <NumericSliderField
              id="field-chol"
              name="Cholesterol"
              label="Serum Cholesterol"
              unit="mg/dL"
              value={values.Cholesterol}
              range={CLINICAL_RANGES.Cholesterol}
              description="Total serum cholesterol (non-zero heart.csv values: 85–603 mg/dL)."
              error={errors.Cholesterol}
              onChange={handleFieldChange}
            />
          </div>
        </section>

        {/* Section 3: ECG and Exercise Parameters */}
        <section className="card-surface p-5 sm:p-6">
          <div className="mb-5 flex items-center gap-3 border-b border-slate-100 pb-4">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <Zap className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#0f2942]">
                ECG and Exercise Parameters
              </h2>
              <p className="text-xs text-slate-500">
                Electrocardiogram findings and stress-test response indicators
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {/* Resting ECG */}
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/40 p-3.5">
              <FieldLabel
                htmlFor="field-ecg"
                label="Resting ECG"
                hint="3 categories"
              />
              <select
                id="field-ecg"
                name="RestingECG"
                value={values.RestingECG}
                onChange={(e) => handleFieldChange('RestingECG', e.target.value)}
                aria-invalid={Boolean(errors.RestingECG)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-[#0f2942] transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 focus:outline-none"
              >
                {RESTING_ECG_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <p className="mt-1.5 text-xs text-slate-500">
                {
                  RESTING_ECG_OPTIONS.find((o) => o.value === values.RestingECG)
                    ?.description
                }
              </p>
              {errors.RestingECG && (
                <p role="alert" className="mt-1 text-xs font-medium text-rose-600">
                  {errors.RestingECG}
                </p>
              )}
            </div>

            {/* Exercise-Induced Angina */}
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/40 p-3.5">
              <FieldLabel
                htmlFor="field-angina"
                label="Exercise-Induced Angina"
                hint="Encoded as ExerciseAngina_Y"
              />
              <div
                role="radiogroup"
                aria-label="Exercise-Induced Angina"
                className="grid grid-cols-2 gap-2.5"
              >
                {EXERCISE_ANGINA_OPTIONS.map((opt) => {
                  const selected = values.ExerciseAngina === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => handleFieldChange('ExerciseAngina', opt.value)}
                      className={`rounded-xl border px-3 py-2 text-left transition focus-visible:outline-2 focus-visible:outline-blue-600 ${
                        selected
                          ? 'border-blue-500 bg-blue-50/90 text-[#0f2942] ring-1 ring-blue-500/20'
                          : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                      }`}
                    >
                      <div className="text-xs font-semibold">{opt.label}</div>
                      <div className="mt-0.5 text-[11px] text-slate-500">
                        {opt.value === 'Y' ? 'Present during exercise' : 'Not observed'}
                      </div>
                    </button>
                  );
                })}
              </div>
              {errors.ExerciseAngina && (
                <p role="alert" className="mt-1 text-xs font-medium text-rose-600">
                  {errors.ExerciseAngina}
                </p>
              )}
            </div>

            <NumericSliderField
              id="field-maxhr"
              name="MaxHR"
              label="Maximum Heart Rate"
              unit="bpm"
              value={values.MaxHR}
              range={CLINICAL_RANGES.MaxHR}
              description="Peak heart rate achieved during exercise stress testing."
              error={errors.MaxHR}
              onChange={handleFieldChange}
            />

            <NumericSliderField
              id="field-oldpeak"
              name="Oldpeak"
              label="Oldpeak (ST Depression)"
              unit="mm"
              value={values.Oldpeak}
              range={CLINICAL_RANGES.Oldpeak}
              description="ST depression induced by exercise relative to rest (-2.6 to 6.2 in dataset)."
              error={errors.Oldpeak}
              onChange={handleFieldChange}
            />

            {/* ST Slope */}
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/40 p-3.5 md:col-span-2">
              <FieldLabel
                htmlFor="field-slope"
                label="ST Slope"
                hint="Peak exercise ST segment slope"
              />
              <div
                role="radiogroup"
                aria-label="ST Slope"
                className="grid grid-cols-1 gap-2.5 sm:grid-cols-3"
              >
                {ST_SLOPE_OPTIONS.map((opt) => {
                  const selected = values.ST_Slope === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => handleFieldChange('ST_Slope', opt.value)}
                      className={`rounded-xl border px-3.5 py-2.5 text-left transition focus-visible:outline-2 focus-visible:outline-blue-600 ${
                        selected
                          ? 'border-blue-500 bg-blue-50/90 text-[#0f2942] ring-1 ring-blue-500/20'
                          : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                      }`}
                    >
                      <div className="text-sm font-semibold">{opt.label}</div>
                      <div className="mt-0.5 text-[11px] text-slate-500">
                        {opt.description}
                      </div>
                    </button>
                  );
                })}
              </div>
              {errors.ST_Slope && (
                <p role="alert" className="mt-1 text-xs font-medium text-rose-600">
                  {errors.ST_Slope}
                </p>
              )}
            </div>
          </div>
        </section>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white px-5 py-4 shadow-xs">
          <button
            type="button"
            onClick={handleReset}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-blue-600"
          >
            <RotateCcw className="h-4 w-4" />
            Reset Form
          </button>

          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-2.5 rounded-xl bg-[#1d6fe8] px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
          >
            <HeartPulse className={`h-4 w-4 ${loading ? 'animate-pulse' : ''}`} />
            {loading ? 'Running Assessment...' : 'Predict Heart Disease'}
          </button>
        </div>
      </form>

      {/* Right Column: Live Schema & Clinical Reference Sidebar */}
      <aside className="space-y-5 xl:col-span-4">
        <div className="card-surface p-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-[#0f2942]">
              Model Schema Alignment
            </h3>
            <StatusBadge variant="teal">15 Features</StatusBadge>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-slate-600">
            Inputs map directly to the 11 columns in <code className="font-mono">heart.csv</code>{' '}
            and encode into the exact 15-feature schema expected by{' '}
            <code className="font-mono">columns.pkl</code>,{' '}
            <code className="font-mono">scaler.pkl</code>, and{' '}
            <code className="font-mono">LR.pkl</code>.
          </p>

          <div className="mt-4 space-y-2 rounded-xl border border-slate-100 bg-[#f8fbff] p-3 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-500">Sex reference:</span>
              <span className="font-mono font-medium text-[#0f2942]">F (Sex_M = 0)</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">ChestPain reference:</span>
              <span className="font-mono font-medium text-[#0f2942]">ASY</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">RestingECG reference:</span>
              <span className="font-mono font-medium text-[#0f2942]">LVH</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">ExerciseAngina ref:</span>
              <span className="font-mono font-medium text-[#0f2942]">N (Y = 0)</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">ST_Slope reference:</span>
              <span className="font-mono font-medium text-[#0f2942]">Down</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowEncodingPreview((prev) => !prev)}
            className="mt-4 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[#0f2942] transition hover:bg-slate-50"
          >
            {showEncodingPreview
              ? 'Hide Encoded 15-Feature Vector'
              : 'Inspect Encoded 15-Feature Vector'}
          </button>

          {showEncodingPreview && (
            <div className="mt-3 max-h-72 overflow-y-auto rounded-xl border border-slate-200 bg-slate-950 p-3 font-mono text-[11px] text-slate-100">
              {FEATURE_COLUMNS.map((col, idx) => (
                <div
                  key={col}
                  className="flex items-center justify-between border-b border-slate-800/80 py-1 last:border-b-0"
                >
                  <span className="text-slate-300">{col}</span>
                  <span className="font-semibold text-teal-300">
                    {encodedPreview.orderedVector[idx]}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card-surface border-blue-100 bg-blue-50/40 p-5">
          <div className="flex items-start gap-2.5">
            <HelpCircle className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
            <div>
              <h4 className="text-xs font-bold tracking-wide text-[#0f2942] uppercase">
                Clinical Decision-Support Notice
              </h4>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                CardioPredict provides experimental risk-pattern estimates for educational and
                analytics evaluation. Results are not a medical diagnosis and should never
                substitute for evaluation by a licensed cardiologist or clinician.
              </p>
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}
