import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { api } from '../api';
import { StatusPill } from '../components/RiskBadge';
import { GlowCard } from '@/components/ui/spotlight-card';
import { downloadReportJson, printReport } from '../utils/exportReport';

const PRESET_URLS = [
  { label: 'Payroll Phish', url: 'https://secure-login-verify.net/auth/session?redirect=billing' },
  { label: 'Subdomain Spoof', url: 'https://accounts.google.com.security-check-verify.info/signin' },
  { label: 'Typosquatting (paypa1)', url: 'https://paypa1-account-resolution.club/signin?next=confirm' },
  { label: 'Punycode (xn--)', url: 'https://xn--pypal-4ve.com/signin/verify' },
  { label: 'Banking KYC (.xyz)', url: 'https://hdfc-kyc-update-urgent.xyz/verify/pan' },
  { label: 'Verified Safe', url: 'https://accounts.google.com/signin' },
];

export default function UrlScanner({ offlineMode }) {
  const location = useLocation();
  const initialUrl =
    new URLSearchParams(location.search).get('url') ||
    'https://secure-login-verify.net/auth/session?redirect=billing';

  const [urlInput, setUrlInput] = useState(location.state?.result?.target || initialUrl);
  const [report, setReport] = useState(location.state?.result || null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const runScan = async (targetUrl) => {
    const clean = (targetUrl ?? urlInput).trim();
    if (!clean) return;
    setLoading(true);
    setError('');
    try {
      const data = await api.scanUrl(clean, offlineMode);
      setReport(data);
    } catch (err) {
      setError(err.message || 'Failed to analyze URL');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!location.state?.result) {
      runScan(initialUrl);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const score = report?.risk_score ?? 92;
  const level = report?.risk_level ?? 'Critical';
  const circumference = 314.16;
  const dashOffset = Math.max(0, circumference - (score / 100) * circumference);

  const ringColor = score >= 60 ? '#BA1A1A' : score >= 25 ? '#B45309' : '#047857';
  const cardGlow = score >= 60 ? 'red' : score >= 25 ? 'orange' : 'green';

  const pillClass =
    score >= 60
      ? 'bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container'
      : score >= 25
      ? 'bg-warning-container dark:bg-dark-tertiary-container text-on-warning-container dark:text-dark-on-tertiary-container'
      : 'bg-success-container dark:bg-dark-secondary-container text-on-success-container dark:text-dark-on-secondary-container';

  const cards = report?.technical_cards;
  const anatomy = report?.url_anatomy;
  const xai = report?.xai_breakdown;

  return (
    <>
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
        <div>
          <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-light-on-surface dark:text-dark-on-surface">
            URL Threat Scanner
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Inspect domain anatomy, Random Forest tree votes, TLS status, and lexical phishing patterns.
          </p>
        </div>
        {report && (
          <div className="flex flex-wrap items-center gap-gutter-sm self-start sm:self-auto">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container">
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                {report.offline_mode ? 'offline_bolt' : 'cloud_sync'}
              </span>
              <span className="font-label text-label-md">
                {report.offline_mode
                  ? `0 B sent to cloud · ${report.inference_ms} ms on-device`
                  : `${report.engine_mode} · ${report.inference_ms} ms`}
              </span>
            </span>
            <button
              type="button"
              onClick={() => downloadReportJson(report, 'cybershield-url-report')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high font-label text-label-md"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">download</span>
              <span>JSON</span>
            </button>
            <button
              type="button"
              onClick={printReport}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high font-label text-label-md print:hidden"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">print</span>
              <span>PDF</span>
            </button>
          </div>
        )}
      </header>

      {/* Large URL Input Bar */}
      <GlowCard customSize glowColor="blue" className="rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            runScan(urlInput);
          }}
          className="flex flex-col md:flex-row gap-gutter-md"
        >
          <div className="relative flex-1 flex items-center">
            <span
              className="material-symbols-outlined text-light-outline dark:text-dark-outline text-[20px] absolute left-3.5 pointer-events-none"
              aria-hidden="true"
            >
              language
            </span>
            <input
              type="text"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="Paste a website URL to check its safety..."
              className="w-full pl-11 pr-4 py-3 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-mono text-mono-md placeholder:text-light-outline dark:placeholder:text-dark-outline focus:border-electric-blue focus:ring-1 focus:ring-electric-blue"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-gutter-sm px-6 py-3 rounded bg-electric-blue text-on-electric-blue hover:bg-light-primary transition-colors duration-state-change shrink-0 disabled:opacity-60"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">radar</span>
            <span className="font-label text-label-lg">{loading ? 'Analyzing...' : 'Analyze URL'}</span>
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-gutter-sm">
          <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Attack presets:
          </span>
          {PRESET_URLS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => {
                setUrlInput(p.url);
                runScan(p.url);
              }}
              className="px-2.5 py-1 rounded bg-light-surface-container-low dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container-highest font-label text-label-sm"
            >
              {p.label}
            </button>
          ))}
        </div>

        {loading && (
          <div className="flex items-center gap-gutter-md p-3 rounded bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
            <span className="material-symbols-outlined text-electric-blue dark:text-dark-secondary text-[20px] animate-spin" aria-hidden="true">
              progress_activity
            </span>
            <div className="flex-1">
              <p className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                {offlineMode
                  ? 'Running in-browser 140-tree RandomForest inspection...'
                  : 'Running hybrid inspection (On-Device ML, RDAP, TLS, Redirects, Gemini Agent)...'}
              </p>
              <div className="w-full h-1.5 rounded-full bg-light-surface-container dark:bg-dark-surface-container-highest mt-1.5 overflow-hidden">
                <div className="h-full bg-electric-blue rounded-full w-3/4" />
              </div>
            </div>
          </div>
        )}

        {error && <p className="font-body text-body-md text-light-error dark:text-dark-error">{error}</p>}
      </GlowCard>

      {report && (
        <>
          {/* Risk Score + Risk Level Spectrum */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-stretch">
            <GlowCard customSize glowColor={cardGlow} className="lg:col-span-5 rounded-md p-gutter-lg shadow-sm flex items-center gap-gutter-lg">
              <div className="relative w-32 h-32 shrink-0 flex items-center justify-center">
                <svg className="w-32 h-32 -rotate-90" viewBox="0 0 120 120" aria-hidden="true">
                  <circle cx="60" cy="60" r="50" fill="none" stroke="currentColor" className="text-light-surface-dim dark:text-dark-surface-container-highest" strokeWidth="10" />
                  <circle
                    cx="60"
                    cy="60"
                    r="50"
                    fill="none"
                    stroke={ringColor}
                    strokeWidth="10"
                    strokeDasharray={circumference}
                    strokeDashoffset={dashOffset}
                    strokeLinecap="round"
                  />
                </svg>
                <div className="absolute flex flex-col items-center">
                  <span className="font-headline text-headline-lg-mobile lg:text-headline-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">
                    {score}
                  </span>
                  <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">/ 100</span>
                </div>
              </div>
              <div className="flex flex-col gap-gutter-sm">
                <span className={`self-start px-3 py-1 rounded-full font-label text-label-md ${pillClass}`}>
                  {level} Risk
                </span>
                <h2 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">{report.verdict_title}</h2>
                <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">{report.verdict_subtitle}</p>
              </div>
            </GlowCard>

            <GlowCard customSize glowColor="blue" className="lg:col-span-7 rounded-md p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-md">
              <div>
                <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">Risk Classification Scale</h2>
                <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Evaluated across 20 lexical features, brand lookalike checks, and threat-intelligence signals (Confidence: {report.model_confidence}%)
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-gutter-sm">
                {[
                  { name: 'Low', range: '0 - 24', textCls: 'text-success dark:text-dark-secondary', activeCls: 'border-2 border-success bg-success-container dark:bg-dark-secondary-container text-on-success-container dark:text-dark-on-secondary-container' },
                  { name: 'Medium', range: '25 - 59', textCls: 'text-warning dark:text-dark-tertiary', activeCls: 'border-2 border-warning bg-warning-container dark:bg-dark-tertiary-container text-on-warning-container dark:text-dark-on-tertiary-container' },
                  { name: 'High', range: '60 - 79', textCls: 'text-light-error dark:text-dark-error', activeCls: 'border-2 border-light-error bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container' },
                  { name: 'Critical', range: '80 - 100', textCls: 'text-light-error dark:text-dark-error', activeCls: 'border-2 border-light-error bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container' },
                ].map((tier) => {
                  const active = level === tier.name;
                  return (
                    <div
                      key={tier.name}
                      className={`p-3 rounded text-center ${
                        active ? tier.activeCls : 'border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface'
                      }`}
                    >
                      <span className={`font-label text-label-md block ${active ? '' : tier.textCls}`}>
                        {tier.name}
                      </span>
                      <span className="font-label text-label-sm tabular-nums opacity-80">{tier.range}</span>
                    </div>
                  );
                })}
              </div>
            </GlowCard>
          </section>

          {/* Visual URL Anatomy + XAI Tree Vote Breakdown */}
          {(anatomy || xai) && (
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-stretch">
              {anatomy && (
                <GlowCard customSize glowColor="blue" className="lg:col-span-6 rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                      URL Anatomy Breakdown
                    </h2>
                    {anatomy.deceptive_subdomain && (
                      <span className="px-2.5 py-0.5 rounded-full bg-warning-container dark:bg-dark-tertiary-container text-on-warning-container dark:text-dark-on-tertiary-container font-label text-label-sm">
                        Deceptive Subdomain Detected
                      </span>
                    )}
                  </div>
                  <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Separates misleading subdomains from the actual registered domain owner.
                  </p>
                  <div className="flex flex-wrap items-stretch gap-gutter-sm">
                    <div className="px-3 py-2 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface">
                      <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant block">Scheme</span>
                      <span className={`font-mono text-mono-md ${anatomy.scheme === 'https' ? 'text-success dark:text-dark-secondary' : 'text-warning dark:text-dark-tertiary'}`}>
                        {anatomy.scheme}://
                      </span>
                    </div>
                    {anatomy.subdomain && (
                      <div
                        className={`px-3 py-2 rounded border ${
                          anatomy.deceptive_subdomain
                            ? 'border-warning bg-warning-container/60 dark:bg-dark-tertiary-container/60'
                            : 'border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface'
                        }`}
                      >
                        <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant block">
                          {anatomy.deceptive_subdomain ? 'Subdomain (Spoof Lure)' : 'Subdomain'}
                        </span>
                        <span className="font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface break-all">
                          {anatomy.subdomain}
                        </span>
                      </div>
                    )}
                    <div
                      className={`px-3 py-2 rounded border ${
                        score >= 60
                          ? 'border-light-error bg-light-error-container/60 dark:bg-dark-error-container/60'
                          : 'border-success bg-success-container/60 dark:bg-dark-secondary-container/60'
                      }`}
                    >
                      <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant block">
                        Actual Registered Domain
                      </span>
                      <span className="font-mono text-mono-md font-semibold text-light-on-surface dark:text-dark-on-surface break-all">
                        {anatomy.registered_domain}{anatomy.tld ? `.${anatomy.tld}` : ''}
                      </span>
                    </div>
                    {anatomy.path_query && (
                      <div className="px-3 py-2 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface max-w-full">
                        <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant block">Path &amp; Query</span>
                        <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant break-all">
                          {anatomy.path_query}
                        </span>
                      </div>
                    )}
                  </div>
                </GlowCard>
              )}

              {xai && (
                <GlowCard customSize glowColor={cardGlow} className="lg:col-span-6 rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                      Explainable AI (Random Forest Jury)
                    </h2>
                    <span className="font-mono text-mono-md text-electric-blue dark:text-dark-secondary tabular-nums">
                      {xai.trees_voted_phish} / {xai.trees_total} trees voted Phishing
                    </span>
                  </div>
                  <div className="flex flex-col gap-2.5">
                    {(xai.signal_contributions || []).map((sig, i) => (
                      <div key={i} className="flex flex-col gap-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface truncate">
                            {sig.label}
                          </span>
                          <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                            {sig.kind === 'safe' ? 'Safe Signal' : `+${sig.impact}% impact`}
                          </span>
                        </div>
                        <div className="w-full h-2 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-highest overflow-hidden">
                          <div
                            className={`h-full rounded-full ${sig.kind === 'safe' ? 'bg-success' : 'bg-light-error dark:bg-dark-error'}`}
                            style={{ width: `${Math.min(100, Math.max(10, sig.impact))}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </GlowCard>
              )}
            </section>
          )}

          {/* 6 Technical Analysis Cards */}
          <section aria-label="Technical Analysis" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-lg items-stretch">
            <GlowCard customSize glowColor="blue" className="rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-sm h-full">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">Domain Information</h3>
                <StatusPill status={cards.domain_info.status} />
              </div>
              <p className="font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface">{cards.domain_info.headline}</p>
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">{cards.domain_info.details}</p>
            </GlowCard>

            <GlowCard customSize glowColor="blue" className="rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-sm h-full">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">HTTPS Status</h3>
                <StatusPill status={cards.https_status.status} />
              </div>
              <p className="font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface">{cards.https_status.headline}</p>
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">{cards.https_status.details}</p>
            </GlowCard>

            <GlowCard customSize glowColor="blue" className="rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-sm h-full">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">URL Structure</h3>
                <StatusPill status={cards.url_structure.status} />
              </div>
              <p className="font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface">{cards.url_structure.headline}</p>
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">{cards.url_structure.details}</p>
            </GlowCard>

            <GlowCard customSize glowColor={cardGlow} className="rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-sm h-full">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">Suspicious Keywords</h3>
                <StatusPill status={cards.suspicious_keywords.status} />
              </div>
              {cards.suspicious_keywords.keywords?.length > 0 ? (
                <div className="flex flex-wrap gap-gutter-xs">
                  {cards.suspicious_keywords.keywords.map((kw) => (
                    <span
                      key={kw}
                      className="px-2 py-0.5 rounded bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container font-mono text-mono-sm"
                    >
                      {kw}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="font-mono text-mono-md text-success dark:text-dark-secondary">0 triggers</p>
              )}
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">{cards.suspicious_keywords.details}</p>
            </GlowCard>

            <GlowCard customSize glowColor="orange" className="rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-sm h-full">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">Redirect Information</h3>
                <StatusPill status={cards.redirect_info.status} />
              </div>
              <p className="font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface truncate">{cards.redirect_info.headline}</p>
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">{cards.redirect_info.details}</p>
            </GlowCard>

            <GlowCard customSize glowColor={cardGlow} className="rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-sm h-full">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">Threat Intel Results</h3>
                <StatusPill status={cards.threat_intel.status} />
              </div>
              <p className="font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface">{cards.threat_intel.headline}</p>
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">{cards.threat_intel.details}</p>
            </GlowCard>
          </section>

          {/* Explanation & Recommendations */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-stretch">
            <GlowCard customSize glowColor="blue" className="lg:col-span-7 rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
              <div className="flex items-center gap-gutter-sm">
                <span className="material-symbols-outlined text-electric-blue dark:text-dark-secondary text-[22px]" aria-hidden="true">psychology</span>
                <h2 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">Why was this URL flagged?</h2>
              </div>
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
                {report.explanation}
              </p>
              <div className="flex flex-col gap-gutter-sm pt-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">Detected Indicators</span>
                <ul className="flex flex-col gap-gutter-xs text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {(report.indicators || []).map((ind, i) => (
                    <li key={i} className="flex items-center gap-gutter-sm">
                      <span
                        className={`material-symbols-outlined text-[18px] ${
                          ind.severity === 'error'
                            ? 'text-light-error dark:text-dark-error'
                            : ind.severity === 'warning'
                            ? 'text-warning dark:text-dark-tertiary'
                            : 'text-success dark:text-dark-secondary'
                        }`}
                        aria-hidden="true"
                      >
                        {ind.severity === 'error' ? 'cancel' : ind.severity === 'warning' ? 'warning' : 'check_circle'}
                      </span>
                      <span>{ind.text}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </GlowCard>

            <GlowCard
              customSize
              glowColor="blue"
              style={{ '--card-bg': '#0B1326', '--card-border': '#222A3D' }}
              className="lg:col-span-5 text-on-navy rounded-md p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-md"
            >
              <div className="flex flex-col gap-gutter-md">
                <h2 className="font-title text-title-lg text-on-navy">Security Recommendations</h2>
                <ul className="flex flex-col gap-gutter-sm text-body-md text-on-navy-elevated">
                  {(report.recommendations || []).map((rec, i) => (
                    <li key={i} className="flex items-start gap-gutter-sm">
                      <span className="material-symbols-outlined text-cyan-bright text-[18px] mt-0.5" aria-hidden="true">
                        check_circle
                      </span>
                      <span>{rec}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <Link
                to="/scan-history"
                className="inline-flex items-center justify-center gap-gutter-sm px-4 py-2.5 rounded bg-electric-blue text-on-electric-blue hover:bg-light-primary transition-colors duration-state-change"
              >
                <span className="font-label text-label-lg">View in Scan History</span>
              </Link>
            </GlowCard>
          </section>
        </>
      )}
    </>
  );
}
