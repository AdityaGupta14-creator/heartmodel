import StatusBadge from './StatusBadge';

const ICON_TONES = {
  blue: 'bg-blue-50 text-blue-600 border-blue-100',
  teal: 'bg-teal-50 text-teal-600 border-teal-100',
  rose: 'bg-rose-50 text-rose-600 border-rose-100',
  amber: 'bg-amber-50 text-amber-600 border-amber-100',
  slate: 'bg-slate-100 text-slate-600 border-slate-200',
};

export default function StatCard({
  title,
  value,
  subtitle,
  icon: Icon,
  tone = 'blue',
  badgeText,
  badgeVariant = 'neutral',
  isUnavailable = false,
  footer,
}) {
  const iconStyle = ICON_TONES[tone] || ICON_TONES.blue;

  return (
    <div className="card-surface card-surface-hover flex flex-col justify-between p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
            {title}
          </p>
          <div className="mt-2 flex items-baseline gap-2">
            <span
              className={`tabular-nums text-2xl font-bold tracking-tight ${
                isUnavailable ? 'text-slate-400' : 'text-[#0f2942]'
              }`}
            >
              {value}
            </span>
          </div>
        </div>
        {Icon && (
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${iconStyle}`}
          >
            <Icon className="h-5 w-5" />
          </div>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
        <p className="text-xs text-slate-500">{subtitle}</p>
        {badgeText && <StatusBadge variant={badgeVariant}>{badgeText}</StatusBadge>}
      </div>
      {footer && <div className="mt-2">{footer}</div>}
    </div>
  );
}
