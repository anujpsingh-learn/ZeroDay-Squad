import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, formatShortTime } from '../api';
import { RiskBadge } from '../components/RiskBadge';
import { GlowCard } from '@/components/ui/spotlight-card';

const BAR_COLORS = ['bg-electric-blue', 'bg-cyan-accent', 'bg-warning', 'bg-light-error'];

export default function DashboardOverview({ offlineMode }) {
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [quickUrl, setQuickUrl] = useState('');
  const [quickUrlState, setQuickUrlState] = useState({ status: 'idle', label: 'Ready to inspect', data: null });
  const [quickMsg, setQuickMsg] = useState('');
  const [quickMsgState, setQuickMsgState] = useState({ status: 'idle', label: 'NLP classifier ready', data: null });

  const loadOverview = async () => {
    try {
      const data = await api.overview(offlineMode);
      setStats(data);
    } catch {
      // keep existing state on transient error
    }
  };

  useEffect(() => {
    loadOverview();
  }, [offlineMode]);

  const handleQuickUrl = async (e) => {
    e.preventDefault();
    if (!quickUrl.trim()) {
      setQuickUrlState({ status: 'warn', label: 'Enter a URL to analyze', data: null });
      return;
    }
    setQuickUrlState({ status: 'loading', label: 'Scanning...', data: null });
    try {
      const res = await api.scanUrl(quickUrl.trim(), offlineMode);
      const isRisky = res.risk_score >= 60;
      setQuickUrlState({
        status: isRisky ? 'error' : res.risk_score >= 25 ? 'warn' : 'ok',
        label: `${res.risk_level} Risk (${res.risk_score}/100)`,
        data: res,
      });
      loadOverview();
    } catch (err) {
      setQuickUrlState({ status: 'error', label: err.message || 'Scan failed', data: null });
    }
  };

  const handleQuickMsg = async (e) => {
    e.preventDefault();
    if (!quickMsg.trim()) {
      setQuickMsgState({ status: 'warn', label: 'Paste a message to analyze', data: null });
      return;
    }
    setQuickMsgState({ status: 'loading', label: 'Running NLP model...', data: null });
    try {
      const res = await api.scanMessage(quickMsg.trim(), offlineMode);
      const isRisky = res.risk_score >= 60;
      setQuickMsgState({
        status: isRisky ? 'error' : res.risk_score >= 25 ? 'warn' : 'ok',
        label: `${res.classification} (${res.risk_score}/100)`,
        data: res,
      });
      loadOverview();
    } catch (err) {
      setQuickMsgState({ status: 'error', label: err.message || 'Scan failed', data: null });
    }
  };

  const labelColor = (status) => {
    if (status === 'error') return 'text-light-error dark:text-dark-error';
    if (status === 'warn') return 'text-warning dark:text-dark-tertiary';
    if (status === 'ok') return 'text-success dark:text-dark-secondary';
    if (status === 'loading') return 'text-electric-blue dark:text-dark-primary';
    return 'text-light-on-surface-variant dark:text-dark-on-surface-variant';
  };

  const totalScans = stats?.total_scans ?? 8;
  const threatsDetected = stats?.threats_detected ?? 6;
  const threatRate = stats?.threat_rate ?? 75;
  const safeUrls = stats?.safe_urls ?? 1;
  const safeRate = stats?.safe_rate ?? 12.5;
  const highRisk = stats?.high_risk_threats ?? 5;
  const meanMs = stats?.mean_scan_ms ?? 35.7;

  return (
    <>
      {/* Welcome Header */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
        <div>
          <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-light-on-surface dark:text-dark-on-surface">
            Welcome to CyberShield AI
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Your digital security command centre — Detect Before They Attack.
          </p>
        </div>
        <div
          className={`inline-flex items-center gap-gutter-sm px-3 py-1.5 rounded-full self-start sm:self-auto ${
            offlineMode
              ? 'bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container'
              : 'bg-success-container dark:bg-dark-secondary-container text-on-success-container dark:text-dark-on-secondary-container'
          }`}
        >
          <span className={`w-2 h-2 rounded-full ${offlineMode ? 'bg-cyan-accent dark:bg-cyan-bright' : 'bg-success'}`} />
          <span className="font-label text-label-md">
            {offlineMode ? 'On-Device Offline Protection Active' : 'Hybrid AI + Threat Intel Active'}
          </span>
        </div>
      </header>

      {/* 4 Statistics Cards */}
      <section aria-label="Security Metrics" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-gutter-lg items-stretch">
        <GlowCard customSize glowColor="blue" className="rounded-md p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-md h-full">
          <div className="flex items-center justify-between">
            <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">Total Scans</span>
            <span className="material-symbols-outlined text-electric-blue dark:text-dark-secondary text-[20px]" aria-hidden="true">radar</span>
          </div>
          <div className="flex items-baseline justify-between gap-gutter-sm">
            <span className="font-headline text-headline-lg-mobile lg:text-headline-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">
              {totalScans}
            </span>
            <span className="font-label text-label-md text-success dark:text-dark-secondary tabular-nums">SQLite Live</span>
          </div>
        </GlowCard>

        <GlowCard customSize glowColor="orange" className="rounded-md p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-md h-full">
          <div className="flex items-center justify-between">
            <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">Threats Detected</span>
            <span className="material-symbols-outlined text-warning dark:text-dark-tertiary text-[20px]" aria-hidden="true">gpp_maybe</span>
          </div>
          <div className="flex items-baseline justify-between gap-gutter-sm">
            <span className="font-headline text-headline-lg-mobile lg:text-headline-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">
              {threatsDetected}
            </span>
            <span className="font-label text-label-md text-warning dark:text-dark-tertiary tabular-nums">{threatRate}% rate</span>
          </div>
        </GlowCard>

        <GlowCard customSize glowColor="green" className="rounded-md p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-md h-full">
          <div className="flex items-center justify-between">
            <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">Safe URLs</span>
            <span className="material-symbols-outlined text-success dark:text-dark-secondary text-[20px]" aria-hidden="true">verified</span>
          </div>
          <div className="flex items-baseline justify-between gap-gutter-sm">
            <span className="font-headline text-headline-lg-mobile lg:text-headline-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">
              {safeUrls}
            </span>
            <span className="font-label text-label-md text-success dark:text-dark-secondary tabular-nums">{safeRate}%</span>
          </div>
        </GlowCard>

        <GlowCard customSize glowColor="red" className="rounded-md p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-md h-full">
          <div className="flex items-center justify-between">
            <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">High-Risk Threats</span>
            <span className="material-symbols-outlined text-light-error dark:text-dark-error text-[20px]" aria-hidden="true">report</span>
          </div>
          <div className="flex items-baseline justify-between gap-gutter-sm">
            <span className="font-headline text-headline-lg-mobile lg:text-headline-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">
              {highRisk}
            </span>
            <span className="font-label text-label-md text-light-error dark:text-dark-error tabular-nums">Blocked</span>
          </div>
        </GlowCard>
      </section>

      {/* Prominent Quick Scanning Section */}
      <section aria-label="Quick Threat Scanners" className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-lg items-stretch">
        <GlowCard customSize glowColor="blue" className="rounded-md p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-md h-full">
          <div className="flex flex-col gap-gutter-xs">
            <div className="flex items-center gap-gutter-sm">
              <span className="material-symbols-outlined text-electric-blue dark:text-dark-secondary text-[20px]" aria-hidden="true">link</span>
              <h2 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">URL Scanner</h2>
            </div>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Inspect links for phishing domains, brand lookalikes, and lexical anomalies.
            </p>
          </div>

          <form onSubmit={handleQuickUrl} className="flex flex-col gap-gutter-md">
            <input
              type="text"
              value={quickUrl}
              onChange={(e) => setQuickUrl(e.target.value)}
              placeholder="Paste a website URL to check its safety..."
              className="w-full px-3.5 py-2.5 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-mono text-mono-md placeholder:text-light-outline dark:placeholder:text-dark-outline focus:border-electric-blue focus:ring-1 focus:ring-electric-blue"
            />
            <div className="flex items-center justify-between gap-gutter-md flex-wrap">
              <div className="flex items-center gap-2">
                <span className={`font-label text-label-md ${labelColor(quickUrlState.status)}`}>
                  {quickUrlState.label}
                </span>
                {quickUrlState.data && (
                  <button
                    type="button"
                    onClick={() => navigate('/url-scanner', { state: { result: quickUrlState.data } })}
                    className="font-label text-label-md text-electric-blue dark:text-dark-secondary hover:underline"
                  >
                    Open Report
                  </button>
                )}
              </div>
              <button
                type="submit"
                disabled={quickUrlState.status === 'loading'}
                className="inline-flex items-center justify-center gap-gutter-sm px-5 py-2.5 rounded bg-electric-blue text-on-electric-blue hover:bg-light-primary transition-colors duration-state-change shrink-0 disabled:opacity-60"
              >
                <span className="font-label text-label-lg">Analyze URL</span>
              </button>
            </div>
          </form>
        </GlowCard>

        <GlowCard customSize glowColor="purple" className="rounded-md p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-md h-full">
          <div className="flex flex-col gap-gutter-xs">
            <div className="flex items-center gap-gutter-sm">
              <span className="material-symbols-outlined text-electric-blue dark:text-dark-secondary text-[20px]" aria-hidden="true">sms</span>
              <h2 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">Message Scanner</h2>
            </div>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Analyze SMS, WhatsApp, or emails for social engineering and PII-safe phishing detection.
            </p>
          </div>

          <form onSubmit={handleQuickMsg} className="flex flex-col gap-gutter-md">
            <textarea
              rows={3}
              value={quickMsg}
              onChange={(e) => setQuickMsg(e.target.value)}
              placeholder="Paste a suspicious SMS, email or message..."
              className="w-full px-3.5 py-2.5 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-body text-body-md placeholder:text-light-outline dark:placeholder:text-dark-outline focus:border-electric-blue focus:ring-1 focus:ring-electric-blue resize-none"
            />
            <div className="flex items-center justify-between gap-gutter-md flex-wrap">
              <div className="flex items-center gap-2">
                <span className={`font-label text-label-md ${labelColor(quickMsgState.status)}`}>
                  {quickMsgState.label}
                </span>
                {quickMsgState.data && (
                  <button
                    type="button"
                    onClick={() => navigate('/message-scanner', { state: { result: quickMsgState.data } })}
                    className="font-label text-label-md text-electric-blue dark:text-dark-secondary hover:underline"
                  >
                    Open Report
                  </button>
                )}
              </div>
              <button
                type="submit"
                disabled={quickMsgState.status === 'loading'}
                className="inline-flex items-center justify-center gap-gutter-sm px-5 py-2.5 rounded bg-electric-blue text-on-electric-blue hover:bg-light-primary transition-colors duration-state-change shrink-0 disabled:opacity-60"
              >
                <span className="font-label text-label-lg">Analyze Message</span>
              </button>
            </div>
          </form>
        </GlowCard>
      </section>

      {/* Analytics & Security Overview Row */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-stretch">
        <GlowCard customSize glowColor="blue" className="lg:col-span-7 rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-lg">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">Threat Distribution</h2>
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Detected threat categories across local &amp; hybrid scans
              </p>
            </div>
            <span className="font-label text-label-md text-electric-blue dark:text-dark-secondary tabular-nums">{threatsDetected} Threats</span>
          </div>

          <div className="flex flex-col gap-gutter-md">
            {(stats?.distribution || []).map((item, idx) => (
              <div key={item.label} className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">{item.label}</span>
                  <span className="font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
                    {item.percent}% ({item.count})
                  </span>
                </div>
                <div className="w-full h-2.5 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-highest overflow-hidden">
                  <div
                    className={`h-full ${BAR_COLORS[idx % BAR_COLORS.length]} rounded-full transition-all duration-surface-enter`}
                    style={{ width: `${Math.max(item.percent, 4)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </GlowCard>

        <GlowCard
          customSize
          glowColor="blue"
          style={{ '--card-bg': '#0B1326', '--card-border': '#222A3D' }}
          className="lg:col-span-5 text-on-navy rounded-md p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-lg"
        >
          <div>
            <h2 className="font-title text-title-lg text-on-navy">Security Overview</h2>
            <p className="font-body text-body-md text-on-navy-elevated">On-device engine &amp; model telemetry</p>
          </div>

          <div className="flex items-center gap-gutter-lg">
            <div className="relative w-24 h-24 shrink-0 flex items-center justify-center">
              <svg className="w-24 h-24 -rotate-90" viewBox="0 0 100 100" aria-hidden="true">
                <circle cx="50" cy="50" r="40" fill="none" stroke="#222A3D" strokeWidth="10" />
                <circle
                  cx="50"
                  cy="50"
                  r="40"
                  fill="none"
                  stroke="#4CD7F6"
                  strokeWidth="10"
                  strokeDasharray="251.2"
                  strokeDashoffset="15"
                  strokeLinecap="round"
                />
              </svg>
              <span className="font-title text-title-lg text-on-navy absolute tabular-nums">94%</span>
            </div>
            <div className="flex flex-col gap-gutter-xs">
              <p className="font-title text-title-md text-on-navy">Strong Posture</p>
              <p className="font-body text-body-md text-on-navy-elevated">
                RandomForest URL + TF-IDF NLP models loaded locally for zero-latency protection.
              </p>
            </div>
          </div>

          <div className="pt-gutter-md border-t border-navy-border grid grid-cols-2 gap-gutter-md">
            <div>
              <span className="font-label text-label-sm text-on-navy-elevated block">Mean Scan Time</span>
              <span className="font-title text-title-md text-cyan-bright tabular-nums">{meanMs} ms</span>
            </div>
            <div>
              <span className="font-label text-label-sm text-on-navy-elevated block">Offline Cache</span>
              <span className="font-title text-title-md text-on-navy tabular-nums">Synced</span>
            </div>
          </div>
        </GlowCard>
      </section>

      {/* Recent Activity & Detected Threats */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-stretch">
        <GlowCard customSize glowColor="blue" className="lg:col-span-6 rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between">
            <h2 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">Recent Scan Activity</h2>
            <Link to="/scan-history" className="font-label text-label-md text-electric-blue dark:text-dark-secondary hover:underline">
              View all
            </Link>
          </div>
          <div className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
            {(stats?.recent_scans || []).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={async () => {
                  try {
                    const detail = await api.historyDetail(item.id, offlineMode);
                    const route = item.scan_type === 'Message Scan' ? '/message-scanner' : '/url-scanner';
                    const hasRichFields =
                      detail?.report &&
                      (item.scan_type === 'Message Scan'
                        ? Boolean(detail.report.highlighted_segments)
                        : Boolean(detail.report.technical_cards));
                    if (hasRichFields) {
                      navigate(route, { state: { result: detail.report } });
                    } else {
                      const res =
                        item.scan_type === 'Message Scan'
                          ? await api.scanMessage(item.target, offlineMode)
                          : await api.scanUrl(item.target, offlineMode);
                      navigate(route, { state: { result: res } });
                    }
                  } catch {
                    navigate('/scan-history');
                  }
                }}
                className="w-full py-3 flex items-center justify-between gap-gutter-md text-left hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high px-2 -mx-2 rounded transition-colors duration-state-change"
              >
                <div className="min-w-0">
                  <p className="font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface truncate">{item.target}</p>
                  <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {item.scan_type} · {formatShortTime(item.created_at)}
                  </p>
                </div>
                <RiskBadge level={item.risk_level} />
              </button>
            ))}
          </div>
        </GlowCard>

        <GlowCard customSize glowColor="red" className="lg:col-span-6 rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between">
            <h2 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">Recent Detected Threats</h2>
            <Link to="/threat-intelligence" className="font-label text-label-md text-electric-blue dark:text-dark-secondary hover:underline">
              Threat Feed
            </Link>
          </div>
          <div className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
            {(stats?.recent_threats || []).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={async () => {
                  try {
                    const res =
                      item.scan_type === 'Message Scan'
                        ? await api.scanMessage(item.target, offlineMode)
                        : await api.scanUrl(item.target, offlineMode);
                    navigate(item.scan_type === 'Message Scan' ? '/message-scanner' : '/url-scanner', {
                      state: { result: res },
                    });
                  } catch {
                    navigate('/scan-history');
                  }
                }}
                className="w-full py-3 flex items-center justify-between gap-gutter-md text-left hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high px-2 -mx-2 rounded transition-colors duration-state-change"
              >
                <div className="min-w-0">
                  <p className="font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface truncate">{item.target}</p>
                  <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {item.category} · Score {item.risk_score}/100
                  </p>
                </div>
                <RiskBadge level={item.risk_level} />
              </button>
            ))}
          </div>
        </GlowCard>
      </section>
    </>
  );
}
