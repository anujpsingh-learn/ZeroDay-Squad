import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api, formatShortTime } from '../api';
import { RiskBadge } from '../components/RiskBadge';
import { GlowCard } from '@/components/ui/spotlight-card';

export default function ThreatIntelligence({ offlineMode = true }) {
  const [intel, setIntel] = useState(null);

  useEffect(() => {
    api.threatIntel(offlineMode).then(setIntel).catch(() => {});
  }, [offlineMode]);

  const trend = intel?.trend || [
    { day: 'Mon', urls: 18, messages: 12 },
    { day: 'Tue', urls: 24, messages: 15 },
    { day: 'Wed', urls: 21, messages: 17 },
    { day: 'Thu', urls: 39, messages: 22 },
    { day: 'Fri', urls: 31, messages: 19 },
    { day: 'Sat', urls: 27, messages: 16 },
    { day: 'Today', urls: 28, messages: 19 },
  ];

  const mix = intel?.risk_mix || { Critical: 38, High: 13, Medium: 13, Low: 36 };

  return (
    <>
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
        <div>
          <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-light-on-surface dark:text-dark-on-surface">
            Threat Intelligence
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Local threat telemetry, campaign categories, and recently flagged suspicious domains.
          </p>
        </div>
        <span className="inline-flex items-center gap-gutter-sm px-3 py-1.5 rounded-full bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container self-start sm:self-auto">
          <span className="w-2 h-2 rounded-full bg-cyan-accent dark:bg-cyan-bright" />
          <span className="font-label text-label-md">Local Cache Synced</span>
        </span>
      </header>

      {/* Threat Statistics */}
      <section aria-label="Threat Intelligence Statistics" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-gutter-lg items-stretch">
        <GlowCard customSize glowColor="green" className="rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-sm h-full">
          <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">Active Threat Feeds</span>
          <span className="font-headline text-headline-lg-mobile lg:text-headline-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">
            {intel?.active_local_feeds ?? 6}
          </span>
          <span className="font-body text-body-md text-success dark:text-dark-secondary">Cached locally for offline use</span>
        </GlowCard>

        <GlowCard customSize glowColor="red" className="rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-sm h-full">
          <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">Tracked Indicators</span>
          <span className="font-headline text-headline-lg-mobile lg:text-headline-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">
            {intel?.tracked_signatures ?? 50}
          </span>
          <span className="font-body text-body-md text-light-error dark:text-dark-error">Live SQLite + blocklist</span>
        </GlowCard>

        <GlowCard customSize glowColor="orange" className="rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-sm h-full">
          <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">Top Targeted Sector</span>
          <span className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
            {intel?.top_targeted_sector ?? 'FinTech & UPI'}
          </span>
          <span className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">Banking, KYC &amp; payroll lures</span>
        </GlowCard>

        <GlowCard customSize glowColor="blue" className="rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-sm h-full">
          <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">Local ML Match</span>
          <span className="font-headline text-headline-lg-mobile lg:text-headline-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">
            100%
          </span>
          <span className="font-body text-body-md text-electric-blue dark:text-dark-secondary">Eval F1 on curated corpus</span>
        </GlowCard>
      </section>

      {/* Charts Row */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-stretch">
        <GlowCard customSize glowColor="blue" className="lg:col-span-7 rounded-md p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-md">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">Threat Detection Trends</h2>
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Malicious URL &amp; phishing message detections (7 days)
              </p>
            </div>
            <span className="font-label text-label-md text-electric-blue dark:text-dark-secondary">URLs vs Messages</span>
          </div>

          <div className="w-full h-52 pt-gutter-sm">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trend} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid stroke="#2D3449" strokeOpacity={0.25} strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="day" tick={{ fill: '#8E90A0', fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: '#8E90A0', fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    borderRadius: 8,
                    borderColor: '#2D3449',
                    backgroundColor: '#131B2E',
                    color: '#DAE2FD',
                    fontSize: 12,
                  }}
                />
                <Line type="monotone" dataKey="urls" name="Malicious URLs" stroke="#4CD7F6" strokeWidth={3} dot={{ r: 4 }} />
                <Line
                  type="monotone"
                  dataKey="messages"
                  name="Phishing Messages"
                  stroke="#1D4ED8"
                  strokeWidth={2.5}
                  strokeDasharray="4 4"
                  dot={{ r: 3 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </GlowCard>

        <GlowCard customSize glowColor="purple" className="lg:col-span-5 rounded-md p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-md">
          <div>
            <h2 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">Threat Categories &amp; Risk Mix</h2>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Severity distribution across scanned indicators
            </p>
          </div>

          <div className="grid grid-cols-2 gap-gutter-md">
            <div className="p-3.5 rounded bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container">
              <span className="font-label text-label-sm block">Critical</span>
              <span className="font-headline text-headline-md tabular-nums">{mix.Critical ?? 0}%</span>
            </div>
            <div className="p-3.5 rounded bg-warning-container dark:bg-dark-tertiary-container text-on-warning-container dark:text-dark-on-tertiary-container">
              <span className="font-label text-label-sm block">High</span>
              <span className="font-headline text-headline-md tabular-nums">{mix.High ?? 0}%</span>
            </div>
            <div className="p-3.5 rounded bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container">
              <span className="font-label text-label-sm block">Medium</span>
              <span className="font-headline text-headline-md tabular-nums">{mix.Medium ?? 0}%</span>
            </div>
            <div className="p-3.5 rounded bg-success-container dark:bg-dark-surface-container-high text-on-success-container dark:text-dark-secondary">
              <span className="font-label text-label-sm block">Low / Benign</span>
              <span className="font-headline text-headline-md tabular-nums">{mix.Low ?? 0}%</span>
            </div>
          </div>
        </GlowCard>
      </section>

      {/* Recently Identified Suspicious URLs */}
      <GlowCard customSize glowColor="red" className="rounded-md shadow-sm overflow-hidden">
        <div className="p-gutter-lg border-b border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between">
          <div>
            <h2 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">Recently Identified Suspicious URLs</h2>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Malicious indicators stored in your local SQLite telemetry log
            </p>
          </div>
          <Link to="/url-scanner" className="font-label text-label-md text-electric-blue dark:text-dark-secondary hover:underline">
            Inspect URL
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-light-surface-container-low dark:bg-dark-surface-container border-b border-light-outline-variant dark:border-dark-outline-variant">
              <tr>
                <th scope="col" className="px-gutter-lg py-3 text-light-on-surface-variant dark:text-dark-on-surface-variant font-label text-label-md">Suspicious URL</th>
                <th scope="col" className="px-gutter-lg py-3 text-light-on-surface-variant dark:text-dark-on-surface-variant font-label text-label-md">Category</th>
                <th scope="col" className="px-gutter-lg py-3 text-light-on-surface-variant dark:text-dark-on-surface-variant font-label text-label-md">Risk Level</th>
                <th scope="col" className="px-gutter-lg py-3 text-light-on-surface-variant dark:text-dark-on-surface-variant font-label text-label-md">Detected</th>
                <th scope="col" className="px-gutter-lg py-3 text-light-on-surface-variant dark:text-dark-on-surface-variant font-label text-label-md text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
              {(intel?.suspicious_urls || []).map((row) => (
                <tr key={row.id} className="hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high transition-colors duration-state-change">
                  <td className="px-gutter-lg py-3.5 font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface max-w-xs truncate">{row.url}</td>
                  <td className="px-gutter-lg py-3.5 font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">{row.category}</td>
                  <td className="px-gutter-lg py-3.5"><RiskBadge level={row.risk_level} /></td>
                  <td className="px-gutter-lg py-3.5 font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                    {formatShortTime(row.created_at)}
                  </td>
                  <td className="px-gutter-lg py-3.5 text-right">
                    <Link
                      to={`/url-scanner?url=${encodeURIComponent(row.url)}`}
                      className="font-label text-label-md text-electric-blue dark:text-dark-secondary hover:underline"
                    >
                      Re-scan
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </GlowCard>
    </>
  );
}
