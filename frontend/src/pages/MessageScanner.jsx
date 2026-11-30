import React, { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { api } from '../api';
import { RiskBadge } from '../components/RiskBadge';

const SAMPLES = {
  payroll:
    'URGENT ACTION REQUIRED: Your corporate payroll direct deposit has been suspended due to unverified banking details. Click https://secure-login-verify.net/auth within 2 hours to verify your account and avoid payment delay.',
  kyc:
    'Dear Customer, your SBI YONO account will be blocked today! Complete KYC immediately at http://sbi-netbanking-unlock.top/login or share OTP 482910 with support +919876543210.',
  safe:
    'Hi Alex, your monthly CyberShield AI workspace invoice #INV-4092 for November is ready in your billing portal. No action is needed.',
};

export default function MessageScanner({ offlineMode }) {
  const location = useLocation();
  const [msgInput, setMsgInput] = useState(location.state?.result?.target || SAMPLES.payroll);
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
      runScan(SAMPLES.payroll);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const score = report?.risk_score ?? 89;
  const level = report?.risk_level ?? 'Critical';
  const scoreColor =
    score >= 60 ? 'text-light-error' : score >= 25 ? 'text-warning' : 'text-success';

  const embedded = report?.embedded_links || { count: 0, malicious_count: 0, items: [] };
  const redaction = report?.privacy_redaction;

  return (
    <>
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
        <div>
          <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-light-on-surface">
            Phishing Message Scanner
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Analyze suspicious SMS, WhatsApp messages, and emails using on-device NLP social-engineering detection.
          </p>
        </div>
        {report && (
          <span className="inline-flex items-center gap-gutter-sm px-3 py-1.5 rounded-full bg-light-secondary-container text-light-on-secondary-container self-start sm:self-auto">
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              {report.offline_mode ? 'offline_bolt' : 'cloud_sync'}
            </span>
            <span className="font-label text-label-md">
              {report.engine_mode} · {report.inference_ms} ms
            </span>
          </span>
        )}
      </header>

      {/* Message Input Area */}
      <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            runScan(msgInput);
          }}
          className="flex flex-col gap-gutter-md"
        >
          <label htmlFor="message-input" className="font-label text-label-md text-light-on-surface">
            Message Content
          </label>
          <textarea
            id="message-input"
            rows={5}
            value={msgInput}
            onChange={(e) => setMsgInput(e.target.value)}
            placeholder="Paste a suspicious SMS, email or message..."
            className="w-full px-4 py-3 rounded border border-light-outline-variant bg-light-surface text-light-on-surface font-body text-body-md placeholder:text-light-outline focus:border-electric-blue focus:ring-1 focus:ring-electric-blue"
          />

          <div className="flex flex-wrap items-center justify-between gap-gutter-md">
            <div className="flex flex-wrap items-center gap-gutter-sm">
              <span className="font-label text-label-sm text-light-on-surface-variant">Sample presets:</span>
              <button
                type="button"
                onClick={() => {
                  setMsgInput(SAMPLES.payroll);
                  runScan(SAMPLES.payroll);
                }}
                className="px-2.5 py-1 rounded bg-light-surface-container-low text-light-on-surface hover:bg-light-surface-container font-label text-label-sm"
              >
                Payroll Phish
              </button>
              <button
                type="button"
                onClick={() => {
                  setMsgInput(SAMPLES.kyc);
                  runScan(SAMPLES.kyc);
                }}
                className="px-2.5 py-1 rounded bg-light-surface-container-low text-light-on-surface hover:bg-light-surface-container font-label text-label-sm"
              >
                Banking KYC + PII
              </button>
              <button
                type="button"
                onClick={() => {
                  setMsgInput(SAMPLES.safe);
                  runScan(SAMPLES.safe);
                }}
                className="px-2.5 py-1 rounded bg-light-surface-container-low text-light-on-surface hover:bg-light-surface-container font-label text-label-sm"
              >
                Legitimate Receipt
              </button>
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
          {error && <p className="font-body text-body-md text-light-error">{error}</p>}
        </form>
      </section>

      {report && (
        <>
          {/* Classification & Risk Score */}
          <section className="grid grid-cols-1 md:grid-cols-3 gap-gutter-lg items-stretch">
            <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-sm h-full">
              <span className="font-label text-label-md text-light-on-surface-variant">Message Classification</span>
              <div className="flex items-center gap-gutter-sm">
                <span
                  className={`material-symbols-outlined text-[24px] ${
                    score >= 60 ? 'text-light-error' : score >= 25 ? 'text-warning' : 'text-success'
                  }`}
                  aria-hidden="true"
                >
                  {score >= 60 ? 'phishing' : score >= 25 ? 'warning' : 'verified_user'}
                </span>
                <span className="font-headline text-headline-md text-light-on-surface">{report.classification}</span>
              </div>
              <span className="font-body text-body-md text-light-on-surface-variant">{report.classification_subtitle}</span>
            </article>

            <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-sm h-full">
              <span className="font-label text-label-md text-light-on-surface-variant">Risk Score</span>
              <div className="flex items-baseline gap-gutter-sm">
                <span className={`font-headline text-headline-lg-mobile lg:text-headline-lg tabular-nums ${scoreColor}`}>
                  {score} / 100
                </span>
                <RiskBadge level={level} />
              </div>
              <span className="font-body text-body-md text-light-on-surface-variant">
                Model confidence: {report.model_confidence}%
              </span>
            </article>

            <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-sm h-full">
              <span className="font-label text-label-md text-light-on-surface-variant">Embedded Links</span>
              <span className="font-headline text-headline-md text-light-on-surface tabular-nums">
                {embedded.count === 0
                  ? '0 Links Found'
                  : embedded.malicious_count > 0
                  ? `${embedded.malicious_count} Malicious URL`
                  : `${embedded.count} Clean URL`}
              </span>
              <span className="font-mono text-mono-sm text-light-on-surface-variant truncate">
                {embedded.items[0]?.domain || 'No external URLs embedded'}
              </span>
            </article>
          </section>

          {/* Highlighted Suspicious Keywords & Phishing Indicators */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-stretch">
            <article className="lg:col-span-7 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
              <div className="flex items-center justify-between">
                <h2 className="font-title text-title-lg text-light-on-surface">Suspicious Keywords Highlighted</h2>
                <span className={`font-label text-label-md ${report.trigger_count > 0 ? 'text-light-error' : 'text-success'}`}>
                  {report.trigger_count} trigger{report.trigger_count === 1 ? '' : 's'} found
                </span>
              </div>
              <div className="p-gutter-md rounded bg-light-surface-container-low border border-light-outline-variant font-body text-body-lg text-light-on-surface leading-relaxed">
                {(report.highlighted_segments || []).map((seg, idx) => {
                  if (seg.kind === 'url') {
                    return (
                      <mark
                        key={idx}
                        className="px-1.5 py-0.5 rounded bg-warning-container text-on-warning-container font-mono text-mono-md break-all"
                      >
                        {seg.text}
                      </mark>
                    );
                  }
                  if (seg.kind === 'keyword') {
                    return (
                      <mark
                        key={idx}
                        className="px-1.5 py-0.5 rounded bg-light-error-container text-light-on-error-container font-medium"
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
                <div className="p-3.5 rounded bg-light-surface border border-light-outline-variant flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="inline-flex items-center gap-1.5 font-label text-label-md text-light-on-surface">
                      <span className="material-symbols-outlined text-electric-blue text-[18px]" aria-hidden="true">
                        verified_user
                      </span>
                      On-Device PII Redaction Guard
                    </span>
                    <span className="font-label text-label-sm text-success">
                      {redaction.total_redacted} sensitive field{redaction.total_redacted === 1 ? '' : 's'} masked locally
                    </span>
                  </div>
                  <p className="font-mono text-mono-sm text-light-on-surface-variant break-words">
                    {redaction.sanitized_text}
                  </p>
                </div>
              )}
            </article>

            <article className="lg:col-span-5 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
              <h2 className="font-title text-title-lg text-light-on-surface">Detected Phishing Indicators</h2>
              <ul className="flex flex-col gap-gutter-sm">
                {(report.indicators || []).map((ind, i) => (
                  <li key={i} className="p-3 rounded bg-light-surface border border-light-outline-variant flex items-start gap-gutter-sm">
                    <span
                      className={`material-symbols-outlined text-[18px] mt-0.5 ${
                        ind.severity === 'error'
                          ? 'text-light-error'
                          : ind.severity === 'warning'
                          ? 'text-warning'
                          : 'text-success'
                      }`}
                      aria-hidden="true"
                    >
                      {ind.icon || 'warning'}
                    </span>
                    <div>
                      <p className="font-label text-label-md text-light-on-surface">{ind.title}</p>
                      <p className="font-body text-body-md text-light-on-surface-variant">{ind.description}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </article>
          </section>

          {/* AI Explanation & Recommended Safety Actions */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-stretch">
            <article className="lg:col-span-7 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
              <div className="flex items-center gap-gutter-sm">
                <span className="material-symbols-outlined text-electric-blue text-[22px]" aria-hidden="true">auto_awesome</span>
                <h2 className="font-title text-title-lg text-light-on-surface">AI-Generated Explanation</h2>
              </div>
              <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
                {report.explanation}
              </p>
              {report.agent_trace?.length > 0 && (
                <div className="pt-2 border-t border-light-outline-variant flex flex-col gap-1.5">
                  <span className="font-label text-label-sm text-light-on-surface-variant">Execution Pipeline</span>
                  {report.agent_trace.map((step, i) => (
                    <div key={i} className="flex items-center justify-between gap-2 text-body-md">
                      <span className="font-label text-label-md text-light-on-surface">{step.agent}</span>
                      <span className="font-body text-label-sm text-light-on-surface-variant text-right">{step.detail}</span>
                    </div>
                  ))}
                </div>
              )}
            </article>

            <article className="lg:col-span-5 bg-navy text-on-navy rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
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
            </article>
          </section>
        </>
      )}
    </>
  );
}
