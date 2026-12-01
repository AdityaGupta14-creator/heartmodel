import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import AppLayout from './components/layout/AppLayout';
import { AppStateProvider } from './context/AppStateContext';
import AnalyticsPage from './pages/AnalyticsPage';
import HistoryPage from './pages/HistoryPage';
import ModelInsightsPage from './pages/ModelInsightsPage';
import OverviewPage from './pages/OverviewPage';
import PredictionPage from './pages/PredictionPage';
import ResultsPage from './pages/ResultsPage';

const ROUTE_META = [
  {
    match: (path) => path === '/',
    title: 'Overview Dashboard',
    subtitle: 'Cohort distributions, recent assessments, and clinical workspace summary',
  },
  {
    match: (path) => path.startsWith('/predict'),
    title: 'Heart Disease Prediction',
    subtitle: 'Enter patient clinical, lipid, and exercise stress parameters',
  },
  {
    match: (path) => path.startsWith('/results'),
    title: 'Prediction Results',
    subtitle: 'Model risk classification, probability estimate, and feature breakdown',
  },
  {
    match: (path) => path.startsWith('/analytics'),
    title: 'Health Analytics',
    subtitle: 'Interactive population cohorts with individual measurement overlays',
  },
  {
    match: (path) => path.startsWith('/model-insights'),
    title: 'Model Insights',
    subtitle: 'Model coefficients, feature schema, and evaluation placeholders',
  },
  {
    match: (path) => path.startsWith('/history'),
    title: 'Prediction History',
    subtitle: 'Session predictions and clearly marked demonstration case records',
  },
];

function AppShell() {
  const { pathname } = useLocation();
  const meta =
    ROUTE_META.find((item) => item.match(pathname)) || {
      title: 'CardioPredict',
      subtitle: 'Heart Disease Prediction & Clinical Analytics',
    };

  return (
    <AppLayout title={meta.title} subtitle={meta.subtitle}>
      <Routes>
        <Route path="/" element={<OverviewPage />} />
        <Route path="/predict" element={<PredictionPage />} />
        <Route path="/results" element={<ResultsPage />} />
        <Route path="/results/:id" element={<ResultsPage />} />
        <Route path="/analytics" element={<AnalyticsPage />} />
        <Route path="/model-insights" element={<ModelInsightsPage />} />
        <Route path="/history" element={<HistoryPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AppLayout>
  );
}

export default function App() {
  return (
    <AppStateProvider>
      <BrowserRouter>
        <AppShell />
      </BrowserRouter>
    </AppStateProvider>
  );
}
