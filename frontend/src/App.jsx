import React, { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Sidebar from './components/Sidebar';
import Dashboard from './pages/Dashboard';
import FileUpload from './pages/FileUpload';
import Analytics from './pages/Analytics';
import AIInsights from './pages/AIInsights';
import Reports from './pages/Reports';
import AIUsageLog from './pages/AIUsageLog';
import { analyticsAPI } from './api/client';

export default function App() {
  const [alertCount, setAlertCount] = useState(0);

  useEffect(() => {
    const fetchAlerts = async () => {
      try {
        const alerts = await analyticsAPI.getAlerts();
        setAlertCount((alerts || []).filter(a => !a.is_read).length);
      } catch {}
    };
    fetchAlerts();
    const interval = setInterval(fetchAlerts, 30000);
    return () => clearInterval(interval);
  }, []);

  return (
    <BrowserRouter>
      <div className="flex min-h-screen bg-surface">
        <Sidebar alertCount={alertCount} />
        <div className="flex-1 ml-64 flex flex-col min-h-screen">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/upload" element={<FileUpload />} />
            <Route path="/analytics" element={<Analytics />} />
            <Route path="/insights" element={<AIInsights />} />
            <Route path="/reports" element={<Reports />} />
            <Route path="/ai-log" element={<AIUsageLog />} />
          </Routes>
        </div>
      </div>
    </BrowserRouter>
  );
}
