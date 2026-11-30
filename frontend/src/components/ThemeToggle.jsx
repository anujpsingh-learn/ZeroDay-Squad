import React from 'react';

export default function ThemeToggle({ theme, onToggle, variant = 'sidebar' }) {
  const isDark = theme === 'dark';

  if (variant === 'header') {
    return (
      <button
        type="button"
        onClick={onToggle}
        aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
        title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
        className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded bg-light-surface-container-low dark:bg-navy-elevated border border-light-outline-variant dark:border-navy-border text-light-on-surface dark:text-on-navy hover:border-electric-blue dark:hover:border-cyan-bright transition-colors duration-state-change"
      >
        <span className="material-symbols-outlined text-[18px] text-electric-blue dark:text-cyan-bright" aria-hidden="true">
          {isDark ? 'light_mode' : 'dark_mode'}
        </span>
        <span className="font-label text-label-md hidden sm:inline">
          {isDark ? 'Light' : 'Dark'}
        </span>
      </button>
    );
  }

  if (variant === 'navy-header') {
    return (
      <button
        type="button"
        onClick={onToggle}
        aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
        title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
        className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded bg-navy-elevated border border-navy-border text-on-navy hover:border-cyan-bright transition-colors duration-state-change"
      >
        <span className="material-symbols-outlined text-[18px] text-cyan-bright" aria-hidden="true">
          {isDark ? 'light_mode' : 'dark_mode'}
        </span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      className="w-full flex items-center justify-between px-2.5 py-1.5 rounded bg-navy border border-navy-border hover:border-cyan-bright transition-colors duration-state-change text-left"
    >
      <span className="font-label text-label-md text-on-navy">
        {isDark ? 'Dark Mode' : 'Light Mode'}
      </span>
      <span className="material-symbols-outlined text-cyan-bright text-[18px]" aria-hidden="true">
        {isDark ? 'dark_mode' : 'light_mode'}
      </span>
    </button>
  );
}
