import React, { useEffect, useState } from 'react';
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
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem('cybershield-theme') || 'light';
    } catch {
      return 'light';
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('cybershield-theme', theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  const toggleOffline = () => setOfflineMode((prev) => !prev);
  const toggleTheme = () => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage theme={theme} onToggleTheme={toggleTheme} />} />
        <Route
          path="/dashboard"
          element={
            <AppShell
              offlineMode={offlineMode}
              onToggleOffline={toggleOffline}
              theme={theme}
              onToggleTheme={toggleTheme}
            >
              <DashboardOverview offlineMode={offlineMode} />
            </AppShell>
          }
        />
        <Route
          path="/url-scanner"
          element={
            <AppShell
              offlineMode={offlineMode}
              onToggleOffline={toggleOffline}
              theme={theme}
              onToggleTheme={toggleTheme}
            >
              <UrlScanner offlineMode={offlineMode} />
            </AppShell>
          }
        />
        <Route
          path="/message-scanner"
          element={
            <AppShell
              offlineMode={offlineMode}
              onToggleOffline={toggleOffline}
              theme={theme}
              onToggleTheme={toggleTheme}
            >
              <MessageScanner offlineMode={offlineMode} />
            </AppShell>
          }
        />
        <Route
          path="/threat-intelligence"
          element={
            <AppShell
              offlineMode={offlineMode}
              onToggleOffline={toggleOffline}
              theme={theme}
              onToggleTheme={toggleTheme}
            >
              <ThreatIntelligence offlineMode={offlineMode} />
            </AppShell>
          }
        />
        <Route
          path="/scan-history"
          element={
            <AppShell
              offlineMode={offlineMode}
              onToggleOffline={toggleOffline}
              theme={theme}
              onToggleTheme={toggleTheme}
            >
              <ScanHistory offlineMode={offlineMode} />
            </AppShell>
          }
        />
        <Route
          path="/settings"
          element={
            <AppShell
              offlineMode={offlineMode}
              onToggleOffline={toggleOffline}
              theme={theme}
              onToggleTheme={toggleTheme}
            >
              <SettingsPage
                offlineMode={offlineMode}
                onToggleOffline={toggleOffline}
                theme={theme}
                onToggleTheme={toggleTheme}
              />
            </AppShell>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
