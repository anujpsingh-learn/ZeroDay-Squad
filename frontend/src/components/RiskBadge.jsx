import React from 'react';

export function RiskBadge({ level }) {
  const norm = (level || '').toLowerCase();
  if (norm === 'critical' || norm === 'high') {
    return (
      <span className="px-2.5 py-0.5 rounded-full bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container font-label text-label-md shrink-0 inline-block">
        {level}
      </span>
    );
  }
  if (norm === 'medium') {
    return (
      <span className="px-2.5 py-0.5 rounded-full bg-warning-container dark:bg-dark-tertiary-container text-on-warning-container dark:text-dark-on-tertiary-container font-label text-label-md shrink-0 inline-block">
        {level}
      </span>
    );
  }
  return (
    <span className="px-2.5 py-0.5 rounded-full bg-success-container dark:bg-dark-secondary-container text-on-success-container dark:text-dark-on-secondary-container font-label text-label-md shrink-0 inline-block">
      {level === 'Low' ? 'Low Risk' : level || 'Low Risk'}
    </span>
  );
}

export function StatusPill({ status }) {
  const s = (status || '').toLowerCase();
  const isBad =
    s.includes('anomalous') ||
    s.includes('suspicious') ||
    s.includes('block') ||
    s.includes('failed') ||
    s.includes('insecure') ||
    (s.includes('matched') && !s.startsWith('0'));
  const isWarn =
    s.includes('hop') ||
    s.includes('redirect') ||
    s.includes('warning') ||
    s.includes('dv') ||
    s.includes('offline') ||
    s.includes('unverified');

  const cls = isBad
    ? 'bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container'
    : isWarn
    ? 'bg-warning-container dark:bg-dark-tertiary-container text-on-warning-container dark:text-dark-on-tertiary-container'
    : 'bg-success-container dark:bg-dark-secondary-container text-on-success-container dark:text-dark-on-secondary-container';

  return (
    <span className={`px-2 py-0.5 rounded-full font-label text-label-sm ${cls}`}>
      {status}
    </span>
  );
}
