import { Activity } from 'lucide-react';

export default function LoadingState({
  title = 'Loading clinical analytics...',
  subtitle = 'Preparing verified metrics and interactive charts.',
  compact = false,
}) {
  if (compact) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex items-center gap-3 rounded-xl border border-blue-100 bg-blue-50/60 px-4 py-3 text-sm text-[#0f2942]"
      >
        <Activity className="h-4 w-4 animate-pulse text-blue-600" />
        <span className="font-medium">{title}</span>
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="card-surface flex flex-col items-center justify-center px-6 py-14 text-center"
    >
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
        <Activity className="h-6 w-6 animate-pulse" />
      </div>
      <h3 className="text-base font-semibold text-[#0f2942]">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-slate-500">{subtitle}</p>
      <div className="mt-6 grid w-full max-w-lg grid-cols-3 gap-3">
        <div className="h-2.5 animate-pulse rounded-full bg-slate-200/80" />
        <div className="h-2.5 animate-pulse rounded-full bg-blue-100" />
        <div className="h-2.5 animate-pulse rounded-full bg-slate-200/80" />
      </div>
    </div>
  );
}
