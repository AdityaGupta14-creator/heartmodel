export default function ChartCard({
  title,
  subtitle,
  badge,
  action,
  footer,
  heightClass = 'h-72',
  children,
  className = '',
}) {
  return (
    <section className={`card-surface card-surface-hover flex flex-col p-5 ${className}`}>
      <header className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-semibold text-[#0f2942]">{title}</h3>
            {badge}
          </div>
          {subtitle && (
            <p className="mt-0.5 text-xs leading-relaxed text-slate-500">{subtitle}</p>
          )}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </header>

      <div className={`w-full min-w-0 ${heightClass}`}>{children}</div>

      {footer && (
        <footer className="mt-3 border-t border-slate-100 pt-2.5 text-xs text-slate-500">
          {footer}
        </footer>
      )}
    </section>
  );
}
