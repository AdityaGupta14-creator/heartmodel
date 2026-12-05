import StatusBadge from './StatusBadge';

const ICON_TONES = {
  blue: 'bg-[#eef2ff] text-[#4f5bd5] border-[#d3dbf7]',
  orange: 'bg-[#fff2ec] text-[#ec531c] border-[#ffd6c4]',
  teal: 'bg-emerald-50 text-emerald-600 border-emerald-200',
  rose: 'bg-rose-50 text-rose-600 border-rose-200',
  amber: 'bg-amber-50 text-amber-600 border-amber-200',
  slate: 'bg-[#eef2ff] text-[#555b7a] border-[#d3dbf7]',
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
                isUnavailable ? 'text-[#8b92b2]' : 'text-[#12134a]'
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
