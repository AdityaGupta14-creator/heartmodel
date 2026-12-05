import { useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  Cpu,
  History,
  LayoutDashboard,
  PanelLeftClose,
  PanelLeftOpen,
  Stethoscope,
  X,
} from 'lucide-react';

const NAV_ITEMS = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/predict', label: 'Heart Disease Prediction', icon: Stethoscope },
  { to: '/analytics', label: 'Health Analytics', icon: BarChart3 },
  { to: '/model-insights', label: 'Model Insights', icon: Cpu },
  { to: '/history', label: 'Prediction History', icon: History },
];

function CardioLogo({ collapsed }) {
  return (
    <div className="flex items-center gap-3 overflow-hidden">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#ec531c] text-white shadow-[0_3px_0_#a3320a]">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className="h-5 w-5"
        >
          <path
            d="M12 20.5s-7-4.35-9.2-8.4C1.2 9.15 2.7 5.5 6.3 5.05c2.05-.25 3.9.8 5.7 2.85 1.8-2.05 3.65-3.1 5.7-2.85 3.6.45 5.1 4.1 3.5 7.05-2.2 4.05-9.2 8.4-9.2 8.4Z"
            stroke="#ffffff"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <path
            d="M4.5 12.2h3.2l1.6-2.8 2.4 5.2 2-3.6 1.3 1.2h4.5"
            stroke="#ffe4d6"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
      {!collapsed && (
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="font-display text-base font-bold tracking-tight text-[#12134a]">
              CardioPredict
            </span>
          </div>
          <p className="truncate text-[11px] font-medium text-[#555b7a]">
            Cardiac Risk Analytics
          </p>
        </div>
      )}
    </div>
  );
}

export default function Sidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}) {
  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onCloseMobile();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen, onCloseMobile]);

  const navContent = (isCollapsed, isMobile = false) => (
    <div className="flex h-full flex-col justify-between bg-white">
      <div>
        <div
          className={`flex h-16 items-center border-b border-slate-200/80 px-4 ${
            isCollapsed ? 'justify-center' : 'justify-between'
          }`}
        >
          <CardioLogo collapsed={isCollapsed} />
          {isMobile ? (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-[#0f2942]"
            >
              <X className="h-5 w-5" />
            </button>
          ) : (
            !isCollapsed && (
              <button
                type="button"
                onClick={onToggleCollapse}
                aria-label="Collapse sidebar"
                title="Collapse sidebar"
                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-[#0f2942] focus-visible:outline-2 focus-visible:outline-blue-600"
              >
                <PanelLeftClose className="h-4 w-4" />
              </button>
            )
          )}
        </div>

        {isCollapsed && !isMobile && (
          <div className="flex justify-center border-b border-slate-100 py-2.5">
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label="Expand sidebar"
              title="Expand sidebar"
              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-[#0f2942] focus-visible:outline-2 focus-visible:outline-blue-600"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </button>
          </div>
        )}

        <nav aria-label="Primary Navigation" className="space-y-1 p-3">
          {!isCollapsed && (
            <p className="px-3 pb-1.5 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
              Clinical Platform
            </p>
          )}
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={isMobile ? onCloseMobile : undefined}
              title={isCollapsed ? label : undefined}
              className={({ isActive }) =>
                `group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all focus-visible:outline-2 focus-visible:outline-[#ec531c] ${
                  isCollapsed ? 'justify-center px-2' : ''
                } ${
                  isActive
                    ? 'bg-[#fff2ec] text-[#c83e0e] shadow-[inset_0_0_0_1px_rgba(236,83,28,0.18)]'
                    : 'text-[#555b7a] hover:bg-[#eef2ff]/70 hover:text-[#12134a]'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && !isCollapsed && (
                    <span
                      aria-hidden="true"
                      className="absolute top-2 bottom-2 left-0 w-1 rounded-r-full bg-[#ec531c]"
                    />
                  )}
                  <Icon
                    className={`h-[18px] w-[18px] shrink-0 transition-colors ${
                      isActive
                        ? 'text-[#ec531c]'
                        : 'text-[#7c83a6] group-hover:text-[#12134a]'
                    }`}
                  />
                  {!isCollapsed && <span className="truncate">{label}</span>}
                </>
              )}
            </NavLink>
          ))}
        </nav>
      </div>

      <div className="border-t border-slate-100 p-3">
        {isCollapsed ? (
          <div
            title="Model Schema: cardio_pipeline.pkl (15 features)"
            className="flex justify-center py-1 text-teal-600"
          >
            <Activity className="h-4 w-4" />
          </div>
        ) : (
          <div className="rounded-xl border border-[#dce3f7] bg-[#eef2ff] p-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold tracking-wide text-[#555b7a] uppercase">
                Model Pipeline
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                Verified
              </span>
            </div>
            <p className="mt-1 font-mono text-xs font-semibold text-[#12134a]">
              cardio_pipeline.pkl
            </p>
            <p className="mt-0.5 text-[11px] text-[#555b7a]">
              ColumnTransformer + LR (15 features)
            </p>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside
        className={`hidden shrink-0 border-r border-slate-200/80 bg-white transition-all duration-200 lg:block ${
          collapsed ? 'w-[76px]' : 'w-64'
        }`}
      >
        <div className="sticky top-0 h-screen">{navContent(collapsed, false)}</div>
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-[#0f2942]/30 backdrop-blur-[1px]"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 h-full w-72 max-w-[85vw] border-r border-slate-200 bg-white shadow-xl">
            {navContent(false, true)}
          </aside>
        </div>
      )}
    </>
  );
}
