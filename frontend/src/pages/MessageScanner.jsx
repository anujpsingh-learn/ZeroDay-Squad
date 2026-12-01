import React, { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { api } from '../api';
import { RiskBadge } from '../components/RiskBadge';
import { GlowCard } from '@/components/ui/spotlight-card';
import { downloadReportJson, printReport } from '../utils/exportReport';

const SAMPLES = [
  {
    label: 'Payroll Phish',
    text: 'URGENT ACTION REQUIRED: Your corporate payroll direct deposit has been suspended due to unverified banking details. Click https://secure-login-verify.net/auth within 2 hours to verify your account and avoid payment delay.',
  },
  {
    label: 'Banking KYC + PII',
    text: 'Dear Customer, your SBI YONO account will be blocked today! Complete KYC immediately at http://sbi-netbanking-unlock.top/login or share OTP 482910 with support +919876543210.',
  },
  {
    label: 'UPI Collect Scam',
    text: 'Congratulations! You received Rs 4,999 cashback on PhonePe. Enter your UPI PIN at https://phonepe-cashback-claim-now.ga/upi/verify within 15 minutes for user@okicici to claim.',
  },
  {
    label: 'Courier Smishing',
    text: 'FedEx Express: Parcel #FDX9281 cannot be delivered due to unpaid customs fee of Rs 49. Pay immediately via https://fedex-parcel-redelivery-fee.info/track/pay.',
  },
  {
    label: 'Legitimate Receipt',
    text: 'Hi Alex, your monthly CyberShield AI workspace invoice #INV-4092 for November is ready in your billing portal. No action is needed.',
  },
];

export default function MessageScanner({ offlineMode }) {
  const location = useLocation();
  const [msgInput, setMsgInput] = useState(location.state?.result?.target || SAMPLES[0].text);
  const [report, setReport] = useState(location.state?.result || null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const runScan = async (text) => {
    const clean = (text ?? msgInput).trim();
    if (!clean) return;
    setLoading(true);
    setError('');
    try {
      const data = await api.scanMessage(clean, offlineMode);
      setReport(data);
    } catch (err) {
      setError(err.message || 'Failed to analyze message');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!location.state?.result) {
      runScan(SAMPLES[0].text);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const score = report?.risk_score ?? 89;
  const level = report?.risk_level ?? 'Critical';
  const scoreColor =
    score >= 60 ? 'text-light-error dark:text-dark-error' : score >= 25 ? 'text-warning dark:text-dark-tertiary' : 'text-success dark:text-dark-secondary';
  const cardGlow = score >= 60 ? 'red' : score >= 25 ? 'orange' : 'green';

  const embedded = report?.embedded_links || { count: 0, malicious_count: 0, items: [] };
  const redaction = report?.privacy_redaction;
  const maxWeight = Math.max(...(report?.token_attributions || []).map((t) => t.weight), 0.1);

  return (
    <>
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
        <div>
          <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-light-on-surface dark:text-dark-on-surface">
            Phishing Message Scanner
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Analyze suspicious SMS, WhatsApp messages, and emails using on-device NLP social-engineering detection.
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
                  ? `0 B sent · ${report.inference_ms} ms · ${redaction?.total_redacted ?? 0} PII masked`
                  : `${report.engine_mode} · ${report.inference_ms} ms`}
              </span>
            </span>
            <button
              type="button"
              onClick={() => downloadReportJson(report, 'cybershield-message-report')}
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

      {/* Message Input Area */}
      <GlowCard customSize glowColor="purple" className="rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            runScan(msgInput);
          }}
          className="flex flex-col gap-gutter-md"
        >
          <label htmlFor="message-input" className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
            Message Content
          </label>
          <textarea
            id="message-input"
            rows={5}
            value={msgInput}
            onChange={(e) => setMsgInput(e.target.value)}
            placeholder="Paste a suspicious SMS, email or message..."
            className="w-full px-4 py-3 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-body text-body-md placeholder:text-light-outline dark:placeholder:text-dark-outline focus:border-electric-blue focus:ring-1 focus:ring-electric-blue"
          />

          <div className="flex flex-wrap items-center justify-between gap-gutter-md">
            <div className="flex flex-wrap items-center gap-gutter-sm">
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Attack presets:</span>
              {SAMPLES.map((s) => (
                <button
                  key={s.label}
                  type="button"
                  onClick={() => {
                    setMsgInput(s.text);
                    runScan(s.text);
                  }}
                  className="px-2.5 py-1 rounded bg-light-surface-container-low dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container-highest font-label text-label-sm"
                >
                  {s.label}
                </button>
              ))}
            </div>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center justify-center gap-gutter-sm px-6 py-2.5 rounded bg-electric-blue text-on-electric-blue hover:bg-light-primary transition-colors duration-state-change disabled:opacity-60"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">psychology</span>
              <span className="font-label text-label-lg">{loading ? 'Analyzing...' : 'Analyze Message'}</span>
            </button>
          </div>
          {error && <p className="font-body text-body-md text-light-error dark:text-dark-error">{error}</p>}
        </form>
      </GlowCard>

      {report && (
        <>
          {/* Classification & Risk Score */}
          <section className="grid grid-cols-1 md:grid-cols-3 gap-gutter-lg items-stretch">
            <GlowCard customSize glowColor={cardGlow} className="rounded-md p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-sm h-full">
              <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">Message Classification</span>
              <div className="flex items-center gap-gutter-sm">
                <span
                  className={`material-symbols-outlined text-[24px] ${
                    score >= 60 ? 'text-light-error dark:text-dark-error' : score >= 25 ? 'text-warning dark:text-dark-tertiary' : 'text-success dark:text-dark-secondary'
                  }`}
                  aria-hidden="true"
                >
                  {score >= 60 ? 'phishing' : score >= 25 ? 'warning' : 'verified_user'}
                </span>
                <span className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">{report.classification}</span>
              </div>
              <span className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">{report.classification_subtitle}</span>
            </GlowCard>

            <GlowCard customSize glowColor={cardGlow} className="rounded-md p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-sm h-full">
              <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">Risk Score</span>
              <div className="flex items-baseline gap-gutter-sm">
                <span className={`font-headline text-headline-lg-mobile lg:text-headline-lg tabular-nums ${scoreColor}`}>
                  {score} / 100
                </span>
                <RiskBadge level={level} />
              </div>
              <span className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Model confidence: {report.model_confidence}%
              </span>
            </GlowCard>

            <GlowCard customSize glowColor={embedded.malicious_count > 0 ? 'red' : 'blue'} className="rounded-md p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-sm h-full">
              <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">Embedded Links</span>
              <span className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
                {embedded.count === 0
                  ? '0 Links Found'
                  : embedded.malicious_count > 0
                  ? `${embedded.malicious_count} Malicious URL`
                  : `${embedded.count} Clean URL`}
              </span>
              <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                {embedded.items[0]?.domain || 'No external URLs embedded'}
              </span>
            </GlowCard>
          </section>

          {/* Highlighted Suspicious Keywords & Phishing Indicators */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-stretch">
            <GlowCard customSize glowColor="blue" className="lg:col-span-7 rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
              <div className="flex items-center justify-between">
                <h2 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">Suspicious Keywords Highlighted</h2>
                <span className={`font-label text-label-md ${report.trigger_count > 0 ? 'text-light-error dark:text-dark-error' : 'text-success dark:text-dark-secondary'}`}>
                  {report.trigger_count} trigger{report.trigger_count === 1 ? '' : 's'} found
                </span>
              </div>
              <div className="p-gutter-md rounded bg-light-surface-container-low dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant font-body text-body-lg text-light-on-surface dark:text-dark-on-surface leading-relaxed">
                {(report.highlighted_segments || []).map((seg, idx) => {
                  if (seg.kind === 'url') {
                    return (
                      <mark
                        key={idx}
                        className="px-1.5 py-0.5 rounded bg-warning-container dark:bg-dark-tertiary-container text-on-warning-container dark:text-dark-on-tertiary-container font-mono text-mono-md break-all"
                      >
                        {seg.text}
                      </mark>
                    );
                  }
                  if (seg.kind === 'keyword') {
                    return (
                      <mark
                        key={idx}
                        className="px-1.5 py-0.5 rounded bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container font-medium"
                      >
                        {seg.text}
                      </mark>
                    );
                  }
                  return <React.Fragment key={idx}>{seg.text}</React.Fragment>;
                })}
              </div>

              {/* On-Device PII Redaction Guard */}
              {redaction && (
                <div className="p-3.5 rounded bg-light-surface dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="inline-flex items-center gap-1.5 font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                      <span className="material-symbols-outlined text-electric-blue dark:text-dark-secondary text-[18px]" aria-hidden="true">
                        verified_user
                      </span>
                      On-Device PII Redaction Guard
                    </span>
                    <span className="font-label text-label-sm text-success dark:text-dark-secondary">
                      {redaction.total_redacted} sensitive field{redaction.total_redacted === 1 ? '' : 's'} masked locally
                    </span>
                  </div>
                  <p className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant break-words">
                    {redaction.sanitized_text}
                  </p>
                </div>
              )}
            </GlowCard>

            <GlowCard customSize glowColor={cardGlow} className="lg:col-span-5 rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
              <h2 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">Detected Phishing Indicators</h2>
              <ul className="flex flex-col gap-gutter-sm">
                {(report.indicators || []).map((ind, i) => (
                  <li key={i} className="p-3 rounded bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant flex items-start gap-gutter-sm">
                    <span
                      className={`material-symbols-outlined text-[18px] mt-0.5 ${
                        ind.severity === 'error'
                          ? 'text-light-error dark:text-dark-error'
                          : ind.severity === 'warning'
                          ? 'text-warning dark:text-dark-tertiary'
                          : 'text-success dark:text-dark-secondary'
                      }`}
                      aria-hidden="true"
                    >
                      {ind.icon || 'warning'}
                    </span>
                    <div>
                      <p className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">{ind.title}</p>
                      <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">{ind.description}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </GlowCard>
          </section>

          {/* AI Explanation + Visual XAI Word-Impact Bars & Safety Actions */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-stretch">
            <GlowCard customSize glowColor="blue" className="lg:col-span-7 rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
              <div className="flex items-center gap-gutter-sm">
                <span className="material-symbols-outlined text-electric-blue dark:text-dark-secondary text-[22px]" aria-hidden="true">auto_awesome</span>
                <h2 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">AI-Generated Explanation &amp; Word Weights</h2>
              </div>
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
                {report.explanation}
              </p>

              {report.token_attributions?.length > 0 && (
                <div className="pt-2 border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-2">
                  <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Explainable AI: Top TF-IDF Phishing Word Weights
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2">
                    {report.token_attributions.slice(0, 6).map((tok, i) => (
                      <div key={i} className="flex flex-col gap-1">
                        <div className="flex items-center justify-between text-label-sm">
                          <span className="font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface">"{tok.token}"</span>
                          <span className="font-mono text-mono-sm text-light-error dark:text-dark-error tabular-nums">+{tok.weight}</span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-highest overflow-hidden">
                          <div
                            className="h-full bg-light-error dark:bg-dark-error rounded-full"
                            style={{ width: `${Math.min(100, Math.round((tok.weight / maxWeight) * 100))}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {report.agent_trace?.length > 0 && (
                <div className="pt-2 border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-1.5">
                  <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Execution Pipeline</span>
                  {report.agent_trace.map((step, i) => (
                    <div key={i} className="flex items-center justify-between gap-2 text-body-md">
                      <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">{step.agent}</span>
                      <span className="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant text-right">{step.detail}</span>
                    </div>
                  ))}
                </div>
              )}
            </GlowCard>

            <GlowCard
              customSize
              glowColor="blue"
              style={{ '--card-bg': '#0B1326', '--card-border': '#222A3D' }}
              className="lg:col-span-5 text-on-navy rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-md"
            >
              <h2 className="font-title text-title-lg text-on-navy">Recommended Safety Actions</h2>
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
            </GlowCard>
          </section>
        </>
      )}
    </>
  );
}
