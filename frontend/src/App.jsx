import React, { useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import AppShell from './components/AppShell';
import DashboardOverview from './pages/DashboardOverview';
import LandingPage from './pages/LandingPage';
import MessageScanner from './pages/MessageScanner';
import ScanHistory from './pages/ScanHistory';
import SettingsPage from './pages/SettingsPage';
import ThreatIntelligence from './pages/ThreatIntelligence';
import UrlScanner from './pages/UrlScanner';

export default function App() {
  const [offlineMode, setOfflineMode] = useState(true);
  const toggleOffline = () => setOfflineMode((prev) => !prev);

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route
          path="/dashboard"
          element={
            <AppShell offlineMode={offlineMode} onToggleOffline={toggleOffline}>
              <DashboardOverview offlineMode={offlineMode} />
            </AppShell>
          }
        />
        <Route
          path="/url-scanner"
          element={
            <AppShell offlineMode={offlineMode} onToggleOffline={toggleOffline}>
              <UrlScanner offlineMode={offlineMode} />
            </AppShell>
          }
        />
        <Route
          path="/message-scanner"
          element={
            <AppShell offlineMode={offlineMode} onToggleOffline={toggleOffline}>
              <MessageScanner offlineMode={offlineMode} />
            </AppShell>
          }
        />
        <Route
          path="/threat-intelligence"
          element={
            <AppShell offlineMode={offlineMode} onToggleOffline={toggleOffline}>
              <ThreatIntelligence />
            </AppShell>
          }
        />
        <Route
          path="/scan-history"
          element={
            <AppShell offlineMode={offlineMode} onToggleOffline={toggleOffline}>
              <ScanHistory />
            </AppShell>
          }
        />
        <Route
          path="/settings"
          element={
            <AppShell offlineMode={offlineMode} onToggleOffline={toggleOffline}>
              <SettingsPage offlineMode={offlineMode} onToggleOffline={toggleOffline} />
            </AppShell>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
