import React, { useEffect, useState } from 'react';
import { api, formatShortTime } from '../api';
import { RiskBadge } from '../components/RiskBadge';
import { GlowCard } from '@/components/ui/spotlight-card';
import { downloadReportJson, exportHistoryCsv } from '../utils/exportReport';

export default function ScanHistory({ offlineMode = true }) {
  const [items, setItems] = useState([]);
  const [query, setQuery] = useState('');
  const [scanType, setScanType] = useState('ALL');
  const [riskLevel, setRiskLevel] = useState('ALL');
  const [selectedReport, setSelectedReport] = useState(null);

  const loadHistory = () => {
    api
      .history({ q: query, scanType, riskLevel, offlineMode })
      .then((res) => setItems(res.items || []))
      .catch(() => {});
  };

  useEffect(() => {
    const timer = setTimeout(loadHistory, 150);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, scanType, riskLevel, offlineMode]);

  const openReport = async (id) => {
    try {
      const detail = await api.historyDetail(id, offlineMode);
      setSelectedReport(detail);
    } catch {
      // ignore
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.deleteHistoryItem(id, offlineMode);
      setItems((prev) => prev.filter((item) => Number(item.id) !== Number(id)));
      if (selectedReport && Number(selectedReport.id) === Number(id)) {
        setSelectedReport(null);
      }
    } catch {
      // ignore
    }
  };

  const statusColor = (status) => {
    if (status === 'Blocked' || status === 'Quarantined') return 'text-light-error dark:text-dark-error';
    if (status === 'Flagged') return 'text-warning dark:text-dark-tertiary';
    return 'text-success dark:text-dark-secondary';
  };

  return (
    <>
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
        <div>
          <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-light-on-surface dark:text-dark-on-surface">
            Scan History
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Audit log of all analyzed URLs, SMS messages, and emails with full diagnostic reports.
          </p>
        </div>
        <button
          type="button"
          onClick={() => exportHistoryCsv(items)}
          disabled={items.length === 0}
          className="inline-flex items-center gap-gutter-sm px-4 py-2 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high font-label text-label-md self-start sm:self-auto disabled:opacity-50"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">download</span>
          <span>Export CSV ({items.length})</span>
        </button>
      </header>

      {/* Search & Filter Bar */}
      <GlowCard customSize glowColor="blue" className="rounded-md p-gutter-md shadow-sm flex flex-col md:flex-row items-stretch md:items-center gap-gutter-md">
        <div className="relative flex-1 flex items-center">
          <span
            className="material-symbols-outlined text-light-outline dark:text-dark-outline text-[20px] absolute left-3 pointer-events-none"
            aria-hidden="true"
          >
            search
          </span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search submitted URL or message content..."
            className="w-full pl-10 pr-3.5 py-2 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-body text-body-md placeholder:text-light-outline dark:placeholder:text-dark-outline focus:border-electric-blue focus:ring-1 focus:ring-electric-blue"
          />
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm">
          <select
            value={scanType}
            onChange={(e) => setScanType(e.target.value)}
            aria-label="Filter by scan type"
            className="px-3 py-2 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-label text-label-md focus:border-electric-blue focus:ring-1 focus:ring-electric-blue"
          >
            <option value="ALL">All Types</option>
            <option value="URL Scan">URL Scan</option>
            <option value="Message Scan">Message Scan</option>
          </select>

          <select
            value={riskLevel}
            onChange={(e) => setRiskLevel(e.target.value)}
            aria-label="Filter by risk level"
            className="px-3 py-2 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-label text-label-md focus:border-electric-blue focus:ring-1 focus:ring-electric-blue"
          >
            <option value="ALL">All Risk Levels</option>
            <option value="Critical">Critical</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </select>
        </div>
      </GlowCard>

      {/* Scan History Table */}
      <GlowCard customSize glowColor="blue" className="rounded-md shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-light-surface-container-low dark:bg-dark-surface-container border-b border-light-outline-variant dark:border-dark-outline-variant">
              <tr>
                <th scope="col" className="px-gutter-lg py-3 text-light-on-surface-variant dark:text-dark-on-surface-variant font-label text-label-md">Scan Type</th>
                <th scope="col" className="px-gutter-lg py-3 text-light-on-surface-variant dark:text-dark-on-surface-variant font-label text-label-md">Submitted Content</th>
                <th scope="col" className="px-gutter-lg py-3 text-light-on-surface-variant dark:text-dark-on-surface-variant font-label text-label-md">Risk Level</th>
                <th scope="col" className="px-gutter-lg py-3 text-light-on-surface-variant dark:text-dark-on-surface-variant font-label text-label-md">Detection Date</th>
                <th scope="col" className="px-gutter-lg py-3 text-light-on-surface-variant dark:text-dark-on-surface-variant font-label text-label-md">Status</th>
                <th scope="col" className="px-gutter-lg py-3 text-light-on-surface-variant dark:text-dark-on-surface-variant font-label text-label-md text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
              {items.map((row) => (
                <tr key={row.id} className="hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high transition-colors duration-state-change">
                  <td className="px-gutter-lg py-3.5 font-label text-label-md text-light-on-surface dark:text-dark-on-surface">{row.scan_type}</td>
                  <td
                    className={`px-gutter-lg py-3.5 text-light-on-surface dark:text-dark-on-surface max-w-xs truncate ${
                      row.scan_type === 'URL Scan' ? 'font-mono text-mono-md' : 'font-body text-body-md'
                    }`}
                  >
                    {row.target}
                  </td>
                  <td className="px-gutter-lg py-3.5"><RiskBadge level={row.risk_level} /></td>
                  <td className="px-gutter-lg py-3.5 font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                    {formatShortTime(row.created_at)}
                  </td>
                  <td className={`px-gutter-lg py-3.5 font-label text-label-md ${statusColor(row.status)}`}>
                    {row.status}
                  </td>
                  <td className="px-gutter-lg py-3.5 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => openReport(row.id)}
                      className="font-label text-label-md text-electric-blue dark:text-dark-secondary hover:underline mr-3"
                    >
                      View Report
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(row.id)}
                      aria-label={`Delete scan ${row.id}`}
                      className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-error dark:hover:text-dark-error"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
              {items.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-gutter-lg py-8 text-center font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    No scan records match the active filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </GlowCard>

      {/* Diagnostic Report Modal */}
      {selectedReport && (
        <div
          className="fixed inset-0 z-50 bg-navy/70 flex items-center justify-center p-gutter-md"
          role="dialog"
          aria-modal="true"
          aria-label="Threat Diagnostic Report"
        >
          <GlowCard customSize glowColor="blue" className="rounded-md shadow-lg max-w-2xl w-full p-gutter-lg flex flex-col gap-gutter-md max-h-[85vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-gutter-md border-b border-light-outline-variant dark:border-dark-outline-variant pb-3">
              <div>
                <span className="font-label text-label-sm text-electric-blue dark:text-dark-secondary block">
                  {selectedReport.scan_type} · {selectedReport.engine_mode}
                </span>
                <h2 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">
                  {selectedReport.category} ({selectedReport.risk_score}/100)
                </h2>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => downloadReportJson(selectedReport, `cybershield-scan-${selectedReport.id}`)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high font-label text-label-sm"
                >
                  <span className="material-symbols-outlined text-[15px]">download</span>
                  <span>JSON</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedReport(null)}
                  className="w-8 h-8 rounded hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant"
                  aria-label="Close modal"
                >
                  <span className="material-symbols-outlined text-[20px]">close</span>
                </button>
              </div>
            </div>

            <div className="p-3 rounded bg-light-surface-container-low dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant">
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant block mb-1">Submitted Target</span>
              <p className="font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface break-words">{selectedReport.target}</p>
            </div>

            <div>
              <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface mb-1">Explanation</h3>
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {selectedReport.report?.explanation}
              </p>
            </div>

            {selectedReport.report?.recommendations?.length > 0 && (
              <div>
                <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface mb-1">Recommended Actions</h3>
                <ul className="list-disc pl-5 flex flex-col gap-1 font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {selectedReport.report.recommendations.map((rec, i) => (
                    <li key={i}>{rec}</li>
                  ))}
                </ul>
              </div>
            )}
          </GlowCard>
        </div>
      )}
    </>
  );
}
