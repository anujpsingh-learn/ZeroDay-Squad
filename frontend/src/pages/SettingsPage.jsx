import React, { useEffect, useState } from 'react';
import { api } from '../api';
import { GlowCard } from '@/components/ui/spotlight-card';

export default function SettingsPage({ offlineMode, onToggleOffline, theme, onToggleTheme }) {
  const [health, setHealth] = useState(null);
  const [resetMsg, setResetMsg] = useState('');

  useEffect(() => {
    api.health().then(setHealth).catch(() => {});
  }, []);

  const handleReset = async () => {
    setResetMsg('Resetting...');
    try {
      await api.resetHistory(offlineMode);
      setResetMsg('Scan history restored to initial demo telemetry.');
    } catch {
      setResetMsg('Failed to reset history.');
    }
  };

  return (
    <>
      <header>
        <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-light-on-surface dark:text-dark-on-surface">
          Engine Settings &amp; Diagnostics
        </h1>
        <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
          Configure appearance, privacy-first on-device execution, and inspect loaded ML models.
        </p>
      </header>

      <section className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-lg">
        <GlowCard customSize glowColor="blue" className="rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between">
            <h2 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">Privacy &amp; Execution Mode</h2>
            <span className="px-2.5 py-0.5 rounded-full bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container font-label text-label-md">
              {offlineMode ? 'Offline Active' : 'Hybrid Active'}
            </span>
          </div>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            In <strong>On-Device Offline Mode</strong>, URL and message classification runs strictly on local Scikit-learn models with zero network calls. In <strong>Hybrid AI + Intel Mode</strong>, PII is redacted locally before optional Gemini synthesis and live RDAP/TLS/VirusTotal checks run.
          </p>
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <button
              type="button"
              onClick={onToggleOffline}
              className="inline-flex items-center gap-gutter-sm px-5 py-2.5 rounded bg-electric-blue text-on-electric-blue hover:bg-light-primary transition-colors duration-state-change"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                {offlineMode ? 'cloud_sync' : 'offline_bolt'}
              </span>
              <span className="font-label text-label-lg">
                Switch to {offlineMode ? 'Hybrid AI + Intel' : 'On-Device Offline'}
              </span>
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              className="inline-flex items-center gap-gutter-sm px-4 py-2.5 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high transition-colors duration-state-change"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                {theme === 'dark' ? 'light_mode' : 'dark_mode'}
              </span>
              <span className="font-label text-label-lg">
                {theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              </span>
            </button>
          </div>
        </GlowCard>

        <GlowCard customSize glowColor="purple" className="rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
          <h2 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">Loaded On-Device Models</h2>
          <div className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant font-body text-body-md">
            <div className="py-2 flex justify-between gap-2">
              <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">URL Classifier</span>
              <span className="font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface">
                {health?.models?.url_model?.algorithm || 'RandomForestClassifier'}
              </span>
            </div>
            <div className="py-2 flex justify-between gap-2">
              <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">Message NLP Classifier</span>
              <span className="font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface">
                {health?.models?.message_model?.algorithm || 'TfidfVectorizer + LogisticRegression'}
              </span>
            </div>
            <div className="py-2 flex justify-between gap-2">
              <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">Gemini Agent API</span>
              <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                {health?.gemini_configured ? 'Configured (.env)' : 'Not configured (Local Fallback)'}
              </span>
            </div>
            <div className="py-2 flex justify-between gap-2">
              <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">VirusTotal API</span>
              <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                {health?.virustotal_configured ? 'Configured (.env)' : 'Not configured (Local Cache)'}
              </span>
            </div>
          </div>
        </GlowCard>
      </section>

      <GlowCard customSize glowColor="orange" className="rounded-md p-gutter-lg shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-gutter-md">
        <div>
          <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">Demo Database Maintenance</h2>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {resetMsg || 'Reset local SQLite scan history back to baseline telemetry samples.'}
          </p>
        </div>
        <button
          type="button"
          onClick={handleReset}
          className="px-4 py-2 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high font-label text-label-md text-light-on-surface dark:text-dark-on-surface"
        >
          Reset Demo History
        </button>
      </GlowCard>
    </>
  );
}
