import {BrowserRouter, Navigate, Route, Routes} from 'react-router-dom';
import {AppProvider} from './context/AppContext';
import {Layout} from './components/Layout';
import {HomePage} from './pages/HomePage';
import {DashboardPage} from './pages/DashboardPage';
import {AddRecordPage} from './pages/AddRecordPage';
import {RainfallPage} from './pages/RainfallPage';
import {CropPage} from './pages/CropPage';
import {SoilPage} from './pages/SoilPage';
import {AnalyticsPage} from './pages/AnalyticsPage';
import {ComparisonPage} from './pages/ComparisonPage';
import {ReportsPage} from './pages/ReportsPage';
import {SettingsPage} from './pages/SettingsPage';

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <Layout>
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
        </Layout>
      </BrowserRouter>
    </AppProvider>
  );
}
