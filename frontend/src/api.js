const API_BASE = import.meta.env.VITE_API_BASE_URL || '';

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || `Request failed (${res.status})`);
  }
  return res.json();
}

export const api = {
  health: () => request('/api/health'),
  overview: () => request('/api/overview'),
  threatIntel: () => request('/api/threat-intel'),
  scanUrl: (url, offlineMode) =>
    request('/api/scan/url', {
      method: 'POST',
      body: JSON.stringify({ url, offline_mode: offlineMode }),
    }),
  scanMessage: (message, offlineMode) =>
    request('/api/scan/message', {
      method: 'POST',
      body: JSON.stringify({ message, offline_mode: offlineMode }),
    }),
  history: ({ q = '', scanType = 'ALL', riskLevel = 'ALL' } = {}) => {
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (scanType) params.set('scan_type', scanType);
    if (riskLevel) params.set('risk_level', riskLevel);
    return request(`/api/history?${params.toString()}`);
  },
  historyDetail: (id) => request(`/api/history/${id}`),
  resetHistory: () => request('/api/history/reset', { method: 'POST' }),
};

export function formatShortTime(iso) {
  if (!iso) return 'Just now';
  try {
    const d = new Date(iso);
    return d.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
  } catch {
    return iso;
  }
}
