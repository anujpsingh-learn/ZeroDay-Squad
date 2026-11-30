import React, { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import ThemeToggle from './ThemeToggle';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Overview', icon: 'dashboard' },
  { to: '/url-scanner', label: 'URL Scanner', icon: 'link' },
  { to: '/message-scanner', label: 'Message Scanner', icon: 'sms' },
  { to: '/threat-intelligence', label: 'Threat Intelligence', icon: 'insights' },
  { to: '/scan-history', label: 'Scan History', icon: 'history' },
  { to: '/settings', label: 'Settings', icon: 'settings' },
];

export default function AppShell({
  offlineMode,
  onToggleOffline,
  theme,
  onToggleTheme,
  children,
}) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-body antialiased min-h-screen flex flex-col lg:flex-row transition-colors duration-state-change">
      {/* Mobile Top Header */}
      <header className="lg:hidden bg-navy text-on-navy border-b border-navy-border px-gutter-md h-16 flex items-center justify-between sticky top-0 z-30">
        <Link to="/" className="flex items-center gap-gutter-sm">
          <span className="w-8 h-8 rounded bg-electric-blue flex items-center justify-center text-on-electric-blue">
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">shield_lock</span>
          </span>
          <span className="font-title text-title-md text-on-navy">CyberShield AI</span>
        </Link>
        <div className="flex items-center gap-gutter-sm">
          <ThemeToggle theme={theme} onToggle={onToggleTheme} variant="navy-header" />
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            className="inline-flex items-center justify-center w-9 h-9 rounded text-on-navy hover:bg-navy-elevated"
          >
            <span className="material-symbols-outlined text-[22px]" aria-hidden="true">menu</span>
          </button>
        </div>
      </header>

      {/* Persistent Sidebar Navigation */}
      <aside
        className={`${
          mobileOpen ? 'flex' : 'hidden'
        } lg:flex lg:flex-col w-full lg:w-64 shrink-0 bg-navy dark:bg-dark-surface-dim text-on-navy border-r border-navy-border dark:border-dark-outline-variant lg:min-h-screen justify-between`}
      >
        <div className="p-gutter-lg flex flex-col gap-gutter-xl">
          <Link to="/" className="hidden lg:flex items-center gap-gutter-sm">
            <span className="w-9 h-9 rounded bg-electric-blue flex items-center justify-center text-on-electric-blue">
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">shield_lock</span>
            </span>
            <div>
              <span className="font-title text-title-md text-on-navy block">CyberShield AI</span>
              <span className="font-label text-label-sm text-cyan-bright block">Command Centre</span>
            </div>
          </Link>

          <nav className="flex flex-col gap-gutter-xs" aria-label="Dashboard Navigation">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-gutter-md px-3 py-2.5 rounded transition-colors duration-state-change ${
                    isActive
                      ? 'bg-electric-blue text-on-electric-blue'
                      : 'text-on-navy-elevated hover:bg-navy-elevated hover:text-on-navy'
                  }`
                }
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  {item.icon}
                </span>
                <span className="font-label text-label-lg">{item.label}</span>
              </NavLink>
            ))}
          </nav>
        </div>

        {/* Theme Switch + Engine Mode Switch + Analyst Footer */}
        <div className="flex flex-col">
          <div className="px-gutter-lg pb-gutter-md flex flex-col gap-gutter-sm">
            <div className="p-3 rounded bg-navy-elevated border border-navy-border flex flex-col gap-2">
              <span className="font-label text-label-sm text-on-navy-elevated">Appearance</span>
              <ThemeToggle theme={theme} onToggle={onToggleTheme} variant="sidebar" />
            </div>

            <div className="p-3 rounded bg-navy-elevated border border-navy-border flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="font-label text-label-sm text-on-navy-elevated">Execution Mode</span>
                <span
                  className={`w-2 h-2 rounded-full ${
                    offlineMode ? 'bg-cyan-bright' : 'bg-emerald-400'
                  }`}
                />
              </div>
              <button
                type="button"
                onClick={onToggleOffline}
                className="w-full flex items-center justify-between px-2.5 py-1.5 rounded bg-navy border border-navy-border hover:border-cyan-bright transition-colors duration-state-change text-left"
              >
                <span className="font-label text-label-md text-on-navy">
                  {offlineMode ? 'On-Device Offline' : 'Hybrid AI + Intel'}
                </span>
                <span className="material-symbols-outlined text-cyan-bright text-[18px]" aria-hidden="true">
                  {offlineMode ? 'offline_bolt' : 'cloud_sync'}
                </span>
              </button>
              <p className="font-body text-[11px] leading-4 text-on-navy-elevated">
                {offlineMode
                  ? '100% local Scikit-learn inference. Zero outbound requests.'
                  : 'Local ML + PII redaction + live RDAP/TLS & Gemini agent.'}
              </p>
            </div>
          </div>

          <div className="p-gutter-lg border-t border-navy-border flex items-center gap-gutter-md">
            <div className="w-9 h-9 rounded-full bg-navy-elevated border border-navy-border flex items-center justify-center text-cyan-bright shrink-0">
              <span className="font-label text-label-md">ZD</span>
            </div>
            <div className="min-w-0">
              <p className="font-label text-label-md text-on-navy">ZeroDay Squad</p>
              <p className="font-label text-label-sm text-on-navy-elevated">Engine v4.2 Active</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0 p-gutter-lg lg:p-gutter-xl max-w-7xl mx-auto w-full flex flex-col gap-gutter-xl">
        {children}
      </main>
    </div>
  );
}
