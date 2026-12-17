import React, {Suspense, lazy, useEffect, useState} from 'react';
import {BrowserRouter, Navigate, Route, Routes} from 'react-router-dom';
import {AppProvider} from './context/AppContext';
import {AuthProvider} from './context/AuthContext';
import {AgriculturalDataProvider} from './hooks/useAgriculturalData';
import {ErrorBoundary} from './components/ErrorBoundary';
import {AuthModal} from './components/AuthModal';
import {Layout} from './components/Layout';
import {HomePage} from './pages/HomePage';

const DashboardPage = lazy(() =>
  import('./pages/DashboardPage').then((m) => ({default: m.DashboardPage}))
);
const AddRecordPage = lazy(() =>
  import('./pages/AddRecordPage').then((m) => ({default: m.AddRecordPage}))
);
const RainfallPage = lazy(() =>
  import('./pages/RainfallPage').then((m) => ({default: m.RainfallPage}))
);
const CropPage = lazy(() => import('./pages/CropPage').then((m) => ({default: m.CropPage})));
const SoilPage = lazy(() => import('./pages/SoilPage').then((m) => ({default: m.SoilPage})));
const AnalyticsPage = lazy(() =>
  import('./pages/AnalyticsPage').then((m) => ({default: m.AnalyticsPage}))
);
const FieldIntelligencePage = lazy(() =>
  import('./pages/FieldIntelligencePage').then((m) => ({default: m.FieldIntelligencePage}))
);
const ComparisonPage = lazy(() =>
  import('./pages/ComparisonPage').then((m) => ({default: m.ComparisonPage}))
);
const ReportsPage = lazy(() =>
  import('./pages/ReportsPage').then((m) => ({default: m.ReportsPage}))
);
const InventorPage = lazy(() =>
  import('./pages/InventorPage').then((m) => ({default: m.InventorPage}))
);
const SettingsPage = lazy(() =>
  import('./pages/SettingsPage').then((m) => ({default: m.SettingsPage}))
);

const PageFallback: React.FC = () => (
  <div className="space-y-4 py-4" aria-busy="true">
    <div className="h-8 w-56 rounded-xl bg-[#E3F0E5] dark:bg-[#1D2C26]" />
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <div className="h-28 rounded-2xl bg-[#EBF5EC] dark:bg-[#16221D]" />
      <div className="h-28 rounded-2xl bg-[#EBF5EC] dark:bg-[#16221D]" />
      <div className="h-28 rounded-2xl bg-[#EBF5EC] dark:bg-[#16221D]" />
      <div className="h-28 rounded-2xl bg-[#EBF5EC] dark:bg-[#16221D]" />
    </div>
  </div>
);

export default function App() {
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  useEffect(() => {
    const onQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  return (
    <ErrorBoundary>
      <AppProvider>
        <AuthProvider>
          <AgriculturalDataProvider>
            {mapsQuotaExceeded && (
              <div
                role="alert"
                className="sticky top-0 z-50 bg-[#FEF3C7] border-b border-[#F59E0B] text-[#78350F] px-4 py-2.5 text-xs sm:text-sm font-medium flex flex-wrap items-center justify-center gap-2 text-center"
              >
                <span>
                  The free Google Maps demo key has reached its daily quota. To continue using
                  interactive maps without interruption, connect your own Google Cloud project key.
                </span>
                <a
                  href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline font-bold hover:text-[#451A03] whitespace-nowrap"
                >
                  Learn how to upgrade
                </a>
              </div>
            )}
            <BrowserRouter>
              <Layout>
                <Suspense fallback={<PageFallback />}>
                  <Routes>
                    <Route path="/" element={<HomePage />} />
                    <Route path="/dashboard" element={<DashboardPage />} />
                    <Route path="/add" element={<AddRecordPage />} />
                    <Route path="/rainfall" element={<RainfallPage />} />
                    <Route path="/crops" element={<CropPage />} />
                    <Route path="/soil" element={<SoilPage />} />
                    <Route path="/analytics" element={<AnalyticsPage />} />
                    <Route path="/intelligence" element={<FieldIntelligencePage />} />
                    <Route path="/comparison" element={<ComparisonPage />} />
                    <Route path="/reports" element={<ReportsPage />} />
                    <Route path="/inventor" element={<InventorPage />} />
                    <Route path="/settings" element={<SettingsPage />} />
                    <Route path="*" element={<Navigate to="/" replace />} />
                  </Routes>
                </Suspense>
              </Layout>
              <AuthModal />
            </BrowserRouter>
          </AgriculturalDataProvider>
        </AuthProvider>
      </AppProvider>
    </ErrorBoundary>
  );
}
