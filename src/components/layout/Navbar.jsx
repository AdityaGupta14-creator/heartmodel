import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bell,
  ChevronDown,
  Database,
  Menu,
  Radio,
  RefreshCw,
  Server,
  ShieldCheck,
  UserCircle2,
} from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import StatusBadge from '../common/StatusBadge';

export default function Navbar({ title, subtitle, onOpenMobileMenu }) {
  const { backendHealth, refreshBackendHealth, predictions } = useAppState();
  const [openMenu, setOpenMenu] = useState(null); // 'api' | 'notifications' | 'profile' | null
  const containerRef = useRef(null);

  useEffect(() => {
    const onDocClick = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpenMenu(null);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setOpenMenu(null);
    };
    document.addEventListener('mousedown', onDocClick);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const toggleMenu = (name) => {
    setOpenMenu((prev) => (prev === name ? null : name));
  };

  const isOnline = backendHealth.status === 'online';
  const isChecking = backendHealth.status === 'checking';

  return (
    <header
      ref={containerRef}
      className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-sm"
    >
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 hover:text-[#0f2942] lg:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>

          <div className="min-w-0">
            <h1 className="truncate font-display text-lg font-bold text-[#0f2942] sm:text-xl">
              {title}
            </h1>
            {subtitle && (
              <p className="hidden truncate text-xs text-slate-500 sm:block">
                {subtitle}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          {/* FastAPI Backend Health Indicator */}
          <div className="relative">
            <button
              type="button"
              onClick={() => toggleMenu('api')}
              aria-expanded={openMenu === 'api'}
              className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-blue-600 ${
                isOnline
                  ? 'border-teal-200 bg-teal-50/90 text-teal-800 hover:bg-teal-100/80'
                  : isChecking
                    ? 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    : 'border-rose-200 bg-rose-50/90 text-rose-800 hover:bg-rose-100/80'
              }`}
            >
              <Radio className={`h-3.5 w-3.5 ${isChecking ? 'animate-pulse' : ''}`} />
              <span className="hidden sm:inline">
                {isOnline
                  ? 'FastAPI Connected'
                  : isChecking
                    ? 'Checking API...'
                    : 'Backend Offline'}
              </span>
              <span className="sm:hidden">
                {isOnline ? 'Online' : isChecking ? '...' : 'Offline'}
              </span>
              <ChevronDown className="h-3.5 w-3.5 opacity-70" />
            </button>

            {openMenu === 'api' && (
              <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-slate-200 bg-white p-4 shadow-lg">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                    FastAPI ML Backend
                  </span>
                  <StatusBadge
                    variant={isOnline ? 'teal' : isChecking ? 'neutral' : 'danger'}
                    dot
                  >
                    {isOnline ? 'Online' : isChecking ? 'Checking' : 'Offline'}
                  </StatusBadge>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">
                  Endpoint:{' '}
                  <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-[#0f2942]">
                    {backendHealth.baseUrl}/predict
                  </code>
                </p>

                {isOnline && backendHealth.data && (
                  <div className="mt-3 space-y-1.5 rounded-xl border border-slate-100 bg-[#f8fbff] p-3 text-[11px]">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Estimator:</span>
                      <span className="font-mono font-semibold text-[#0f2942]">
                        {backendHealth.data.estimator}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Features:</span>
                      <span className="font-mono font-semibold text-[#0f2942]">
                        {backendHealth.data.feature_count} encoded
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">SHAP Explainer:</span>
                      <span className="font-semibold text-teal-700">
                        {backendHealth.data.explanation_available ? 'Ready' : 'Unavailable'}
                      </span>
                    </div>
                  </div>
                )}

                {!isOnline && !isChecking && (
                  <p className="mt-2 rounded-lg bg-rose-50 px-2.5 py-2 text-[11px] text-rose-800">
                    {backendHealth.error || 'Start uvicorn backend.main:app --port 8000'}
                  </p>
                )}

                <button
                  type="button"
                  onClick={() => refreshBackendHealth()}
                  className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[#0f2942] transition hover:bg-slate-50"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${isChecking ? 'animate-spin' : ''}`} />
                  Recheck Connection
                </button>
              </div>
            )}
          </div>

          {/* Notifications */}
          <div className="relative">
            <button
              type="button"
              onClick={() => toggleMenu('notifications')}
              aria-label="Notifications"
              aria-expanded={openMenu === 'notifications'}
              className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 hover:text-[#0f2942] focus-visible:outline-2 focus-visible:outline-blue-600"
            >
              <Bell className="h-4 w-4" />
              <span
                className={`absolute top-2 right-2 h-2 w-2 rounded-full ring-2 ring-white ${
                  isOnline ? 'bg-teal-500' : 'bg-rose-500'
                }`}
              />
            </button>

            {openMenu === 'notifications' && (
              <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-slate-200 bg-white p-4 shadow-lg">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                  <span className="text-sm font-semibold text-[#0f2942]">
                    Platform Status
                  </span>
                  <span className="text-xs text-slate-400">Live Telemetry</span>
                </div>
                <ul className="mt-3 space-y-3 text-xs">
                  <li className="flex items-start gap-2.5">
                    <Server
                      className={`mt-0.5 h-4 w-4 shrink-0 ${
                        isOnline ? 'text-teal-600' : 'text-rose-600'
                      }`}
                    />
                    <div>
                      <p className="font-medium text-[#0f2942]">
                        {isOnline
                          ? 'cardio_pipeline.pkl active on FastAPI'
                          : 'FastAPI backend disconnected'}
                      </p>
                      <p className="text-slate-500">
                        {isOnline
                          ? 'Predictions and SHAP explanations route to /predict and /explain.'
                          : `Unable to reach ${backendHealth.baseUrl}.`}
                      </p>
                    </div>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Database className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                    <div>
                      <p className="font-medium text-[#0f2942]">
                        Session predictions: {predictions.length}
                      </p>
                      <p className="text-slate-500">
                        Only verified predictions from the ML backend are recorded.
                      </p>
                    </div>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-teal-600" />
                    <div>
                      <p className="font-medium text-[#0f2942]">
                        Experimental decision support
                      </p>
                      <p className="text-slate-500">
                        Outputs are statistical model estimates, not a clinical diagnosis.
                      </p>
                    </div>
                  </li>
                </ul>
              </div>
            )}
          </div>

          {/* Profile */}
          <div className="relative">
            <button
              type="button"
              onClick={() => toggleMenu('profile')}
              aria-expanded={openMenu === 'profile'}
              className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white py-1.5 pr-2.5 pl-1.5 text-left transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-blue-600"
            >
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#0f2942] text-xs font-bold text-white">
                CP
              </div>
              <div className="hidden md:block">
                <p className="text-xs font-semibold text-[#0f2942]">Clinical Analyst</p>
                <p className="text-[10px] text-slate-500">Cardiology Workspace</p>
              </div>
              <ChevronDown className="hidden h-3.5 w-3.5 text-slate-400 md:block" />
            </button>

            {openMenu === 'profile' && (
              <div className="absolute right-0 mt-2 w-56 rounded-2xl border border-slate-200 bg-white p-2 shadow-lg">
                <div className="flex items-center gap-2.5 border-b border-slate-100 px-3 py-2.5">
                  <UserCircle2 className="h-5 w-5 text-blue-600" />
                  <div>
                    <p className="text-xs font-semibold text-[#0f2942]">
                      Cardiology Analyst
                    </p>
                    <p className="text-[11px] text-slate-500">Research &amp; Screening</p>
                  </div>
                </div>
                <div className="mt-1 space-y-0.5">
                  <Link
                    to="/predict"
                    onClick={() => setOpenMenu(null)}
                    className="block rounded-lg px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-blue-50 hover:text-blue-700"
                  >
                    New Risk Prediction
                  </Link>
                  <Link
                    to="/history"
                    onClick={() => setOpenMenu(null)}
                    className="block rounded-lg px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-blue-50 hover:text-blue-700"
                  >
                    Prediction History
                  </Link>
                  <Link
                    to="/model-insights"
                    onClick={() => setOpenMenu(null)}
                    className="block rounded-lg px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-blue-50 hover:text-blue-700"
                  >
                    Inspect ML Schema
                  </Link>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
