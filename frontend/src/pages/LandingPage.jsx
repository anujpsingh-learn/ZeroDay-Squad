import React, { useState } from 'react';
import { Link } from 'react-router-dom';

const HERO_IMG =
  'https://lh3.googleusercontent.com/aida/ALJJyrDj-qvaxXVD2-P6HDbuxCdnYI2xfs9RT8GolTgPgszxjpo2vD2o2BdxQ8Bz31G_De7o3Mze9pB5Dx4dvugTi0kBq6ZL49j1MHXIf0pYcCrQpKdZqmapBaWCznD4gmfOjdNRpf1yXzsALjXOwj7wbyLNauwlVx0pS-DRb75EyKw1-kBrXftdwg1-jYsGhd6h-X1ySwbw0Sfzltg9lBKY6YS-UWcaX3k1qa9BtxfFBwt3prktQn25wjpJEA';

export default function LandingPage() {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className="bg-light-surface text-light-on-surface font-body antialiased min-h-screen flex flex-col">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-30 bg-navy border-b border-navy-border">
        <div className="max-w-7xl mx-auto px-gutter-lg h-16 flex items-center justify-between gap-gutter-md">
          <a href="#home" className="flex items-center gap-gutter-sm text-on-navy">
            <span className="w-9 h-9 rounded bg-electric-blue flex items-center justify-center text-on-electric-blue">
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">shield_lock</span>
            </span>
            <span className="font-title text-title-md text-on-navy tracking-tight">CyberShield AI</span>
          </a>

          <nav className="hidden md:flex items-center gap-gutter-xl" aria-label="Primary Navigation">
            <a href="#home" className="font-label text-label-lg text-on-navy hover:text-cyan-bright transition-colors duration-state-change">
              Home
            </a>
            <a href="#features" className="font-label text-label-lg text-on-navy-elevated hover:text-on-navy transition-colors duration-state-change">
              Features
            </a>
            <a href="#how-it-works" className="font-label text-label-lg text-on-navy-elevated hover:text-on-navy transition-colors duration-state-change">
              How It Works
            </a>
            <a href="#about" className="font-label text-label-lg text-on-navy-elevated hover:text-on-navy transition-colors duration-state-change">
              About
            </a>
          </nav>

          <div className="flex items-center gap-gutter-sm">
            <Link
              to="/dashboard"
              className="inline-flex items-center justify-center gap-gutter-sm px-4 py-2 rounded bg-electric-blue text-on-electric-blue hover:bg-light-primary transition-colors duration-state-change"
            >
              <span className="font-label text-label-lg">Launch Command Centre</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section id="home" className="bg-navy text-on-navy border-b border-navy-border">
          <div className="max-w-7xl mx-auto px-gutter-lg py-section lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-center">
            <div className="lg:col-span-7 flex flex-col gap-gutter-lg">
              <div className="inline-flex items-center gap-gutter-sm self-start px-3 py-1 rounded-full bg-navy-elevated border border-navy-border">
                <span className="w-2 h-2 rounded-full bg-cyan-bright" />
                <span className="font-label text-label-md text-cyan-bright">Detect Before They Attack.</span>
              </div>

              <h1 className="font-display text-display-lg-mobile lg:text-display-lg text-on-navy text-balance">
                Your Digital Safety, Powered by Intelligence.
              </h1>

              <p className="font-body text-body-lg text-on-navy-elevated max-w-prose text-pretty">
                Detect phishing attacks, suspicious URLs, and fraudulent messages locally on-device before they compromise your security.
              </p>

              <div className="flex flex-wrap items-center gap-gutter-md pt-gutter-xs">
                <Link
                  to="/url-scanner"
                  className="inline-flex items-center justify-center gap-gutter-sm px-6 py-3 rounded bg-electric-blue text-on-electric-blue hover:bg-light-primary transition-colors duration-state-change"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">radar</span>
                  <span className="font-label text-label-lg">Scan a Threat</span>
                </Link>

                <Link
                  to="/message-scanner"
                  className="inline-flex items-center justify-center gap-gutter-sm px-6 py-3 rounded bg-navy-elevated text-on-navy border border-navy-border hover:border-cyan-bright transition-colors duration-state-change"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">sms</span>
                  <span className="font-label text-label-lg">Scan a Message</span>
                </Link>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="rounded-lg overflow-hidden border border-navy-border bg-navy-elevated shadow-sm">
                {!imgFailed ? (
                  <img
                    src={HERO_IMG}
                    alt="Digital cybersecurity shield with subtle AI circuit patterns"
                    onError={() => setImgFailed(true)}
                    className="w-full aspect-[4/3] object-cover"
                  />
                ) : (
                  <div className="w-full aspect-[4/3] bg-gradient-to-br from-navy via-navy-elevated to-[#0F244D] flex flex-col items-center justify-center p-8 text-center gap-4">
                    <span className="w-20 h-20 rounded-2xl bg-electric-blue/20 border border-cyan-bright/40 flex items-center justify-center text-cyan-bright">
                      <span className="material-symbols-outlined text-[44px]" aria-hidden="true">shield_lock</span>
                    </span>
                    <div>
                      <p className="font-title text-title-lg text-on-navy">On-Device AI Defense</p>
                      <p className="font-body text-body-md text-on-navy-elevated">Offline ML + Local PII Redaction Active</p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Three Trust Indicators */}
          <div className="border-t border-navy-border bg-navy-elevated">
            <div className="max-w-7xl mx-auto px-gutter-lg py-gutter-lg grid grid-cols-1 md:grid-cols-3 gap-gutter-lg">
              <div className="flex items-center gap-gutter-md">
                <span className="w-10 h-10 rounded bg-navy border border-navy-border flex items-center justify-center text-cyan-bright shrink-0">
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">psychology</span>
                </span>
                <div>
                  <p className="font-title text-title-md text-on-navy">AI-Powered Detection</p>
                  <p className="font-body text-body-md text-on-navy-elevated">Real-time ML classification across URLs and messages</p>
                </div>
              </div>

              <div className="flex items-center gap-gutter-md">
                <span className="w-10 h-10 rounded bg-navy border border-navy-border flex items-center justify-center text-cyan-bright shrink-0">
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">verified_user</span>
                </span>
                <div>
                  <p className="font-title text-title-md text-on-navy">Privacy-First Analysis</p>
                  <p className="font-body text-body-md text-on-navy-elevated">Local PII redaction masks OTPs, phones &amp; UPI IDs</p>
                </div>
              </div>

              <div className="flex items-center gap-gutter-md">
                <span className="w-10 h-10 rounded bg-navy border border-navy-border flex items-center justify-center text-cyan-bright shrink-0">
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">offline_bolt</span>
                </span>
                <div>
                  <p className="font-title text-title-md text-on-navy">Offline Protection</p>
                  <p className="font-body text-body-md text-on-navy-elevated">On-device Scikit-learn models work without internet</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Features Section */}
        <section id="features" className="max-w-7xl mx-auto px-gutter-lg py-section">
          <div className="max-w-2xl mb-gutter-xl flex flex-col gap-gutter-sm">
            <h2 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-light-on-surface text-balance">
              Enterprise Threat Inspection, Simplified
            </h2>
            <p className="font-body text-body-lg text-light-on-surface-variant text-pretty">
              Purpose-built modules that inspect links, messages, and global threat feeds with transparent risk scoring.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-lg items-stretch">
            <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-md h-full">
              <span className="w-10 h-10 rounded bg-light-surface-container flex items-center justify-center text-electric-blue">
                <span className="material-symbols-outlined text-[22px]" aria-hidden="true">link</span>
              </span>
              <h3 className="font-title text-title-lg text-light-on-surface">Deep URL Forensics</h3>
              <p className="font-body text-body-md text-light-on-surface-variant">
                Inspects lexical anomalies, brand impersonation, TLS certificates, RDAP domain age, and redirect chains before a click happens.
              </p>
            </article>

            <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-md h-full">
              <span className="w-10 h-10 rounded bg-light-surface-container flex items-center justify-center text-electric-blue">
                <span className="material-symbols-outlined text-[22px]" aria-hidden="true">mark_email_read</span>
              </span>
              <h3 className="font-title text-title-lg text-light-on-surface">Phishing Message NLP</h3>
              <p className="font-body text-body-md text-light-on-surface-variant">
                Highlights urgency triggers, KYC/UPI scam lures, and credential-harvesting intent in SMS, WhatsApp, and email text.
              </p>
            </article>

            <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-md h-full">
              <span className="w-10 h-10 rounded bg-light-surface-container flex items-center justify-center text-electric-blue">
                <span className="material-symbols-outlined text-[22px]" aria-hidden="true">hub</span>
              </span>
              <h3 className="font-title text-title-lg text-light-on-surface">Hybrid AI &amp; Threat Intel</h3>
              <p className="font-body text-body-md text-light-on-surface-variant">
                Runs offline on-device ML by default, with optional PII-redacted Gemini threat explanation and VirusTotal checks when online.
              </p>
            </article>
          </div>
        </section>

        {/* How It Works Section */}
        <section id="how-it-works" className="bg-light-surface-container-low border-y border-light-outline-variant">
          <div className="max-w-7xl mx-auto px-gutter-lg py-section grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-center">
            <div className="lg:col-span-5 flex flex-col gap-gutter-md">
              <h2 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-light-on-surface">
                From Suspicious Input to Clear Verdict in Milliseconds
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant">
                Every scan runs through deterministic checks, local ML inference, and explainable scoring from 0 to 100.
              </p>
              <div className="pt-gutter-sm">
                <Link
                  to="/dashboard"
                  className="inline-flex items-center gap-gutter-sm px-5 py-2.5 rounded bg-electric-blue text-on-electric-blue hover:bg-light-primary transition-colors duration-state-change"
                >
                  <span className="font-label text-label-lg">Open Security Command Centre</span>
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_forward</span>
                </Link>
              </div>
            </div>

            <div className="lg:col-span-7 flex flex-col gap-gutter-md">
              <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex items-start gap-gutter-md">
                <span className="material-symbols-outlined text-electric-blue text-[22px] mt-0.5" aria-hidden="true">input</span>
                <div>
                  <h3 className="font-title text-title-md text-light-on-surface">Submit URL or Message</h3>
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    Paste a link, SMS, WhatsApp message, or email body directly into the scanner.
                  </p>
                </div>
              </div>

              <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex items-start gap-gutter-md">
                <span className="material-symbols-outlined text-electric-blue text-[22px] mt-0.5" aria-hidden="true">model_training</span>
                <div>
                  <h3 className="font-title text-title-md text-light-on-surface">On-Device ML &amp; PII Protection</h3>
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    Random Forest and TF-IDF Logistic Regression classify threats locally while redacting sensitive identifiers.
                  </p>
                </div>
              </div>

              <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex items-start gap-gutter-md">
                <span className="material-symbols-outlined text-electric-blue text-[22px] mt-0.5" aria-hidden="true">fact_check</span>
                <div>
                  <h3 className="font-title text-title-md text-light-on-surface">Explainable Remediation</h3>
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    Review plain-English explanations, highlighted keywords, and concrete safety actions.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* About / CTA Band */}
        <section id="about" className="max-w-7xl mx-auto px-gutter-lg py-section">
          <div className="bg-navy text-on-navy rounded-lg p-gutter-xl lg:p-12 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-gutter-lg">
            <div className="max-w-xl flex flex-col gap-gutter-sm">
              <h2 className="font-headline text-headline-md text-on-navy">
                Built for Modern Security Teams &amp; Everyday Defenders
              </h2>
              <p className="font-body text-body-md text-on-navy-elevated">
                CyberShield AI combines on-device machine learning with optional threat intelligence so anyone can verify links and messages safely.
              </p>
            </div>
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-gutter-sm px-6 py-3 rounded bg-electric-blue text-on-electric-blue hover:bg-light-primary transition-colors duration-state-change shrink-0"
            >
              <span className="font-label text-label-lg">Launch Dashboard</span>
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-light-outline-variant bg-light-surface-container-lowest">
        <div className="max-w-7xl mx-auto px-gutter-lg py-gutter-lg flex flex-col sm:flex-row items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-sm">
            <span className="material-symbols-outlined text-electric-blue text-[18px]" aria-hidden="true">shield_lock</span>
            <span className="font-label text-label-md text-light-on-surface">CyberShield AI · ZeroDay Squad</span>
          </div>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Detect Before They Attack. Intelligent, Explainable &amp; Privacy-Preserving Security.
          </p>
        </div>
      </footer>
    </div>
  );
}
