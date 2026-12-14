import React, {Suspense, lazy} from 'react';
import {BrowserRouter, Navigate, Route, Routes} from 'react-router-dom';
import {AppProvider} from './context/AppContext';
import {AgriculturalDataProvider} from './hooks/useAgriculturalData';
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
const ComparisonPage = lazy(() =>
  import('./pages/ComparisonPage').then((m) => ({default: m.ComparisonPage}))
);
const ReportsPage = lazy(() =>
  import('./pages/ReportsPage').then((m) => ({default: m.ReportsPage}))
);
const SettingsPage = lazy(() =>
  import('./pages/SettingsPage').then((m) => ({default: m.SettingsPage}))
);

const PageFallback: React.FC = () => (
  <div className="space-y-4 py-4" aria-busy="true">
    <div className="h-8 w-56 rounded-xl bg-[#F3EBD3]/80 dark:bg-[#1D2C26]" />
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <div className="h-28 rounded-2xl bg-[#F3EBD3]/65 dark:bg-[#16221D]" />
      <div className="h-28 rounded-2xl bg-[#F3EBD3]/65 dark:bg-[#16221D]" />
      <div className="h-28 rounded-2xl bg-[#F3EBD3]/65 dark:bg-[#16221D]" />
      <div className="h-28 rounded-2xl bg-[#F3EBD3]/65 dark:bg-[#16221D]" />
    </div>
  </div>
);

export default function App() {
  return (
    <AppProvider>
      <AgriculturalDataProvider>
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
                <Route path="/comparison" element={<ComparisonPage />} />
                <Route path="/reports" element={<ReportsPage />} />
                <Route path="/settings" element={<SettingsPage />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          </Layout>
        </BrowserRouter>
      </AgriculturalDataProvider>
    </AppProvider>
  );
}
