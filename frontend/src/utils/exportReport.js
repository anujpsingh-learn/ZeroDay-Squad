export function downloadReportJson(report, prefix = 'cybershield-report') {
  if (!report) return;
  const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${prefix}-${Date.now()}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function exportHistoryCsv(items) {
  const headers = ['ID', 'Scan Type', 'Category', 'Risk Score', 'Risk Level', 'Status', 'Engine Mode', 'Timestamp', 'Target'];
  const escapeCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
  const rows = [
    headers.join(','),
    ...(items || []).map((r) =>
      [
        r.id,
        r.scan_type,
        r.category,
        r.risk_score,
        r.risk_level,
        r.status,
        r.engine_mode,
        r.created_at,
        r.target,
      ]
        .map(escapeCsv)
        .join(',')
    ),
  ];
  const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `cybershield-scan-history-${Date.now()}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function printReport() {
  window.print();
}
