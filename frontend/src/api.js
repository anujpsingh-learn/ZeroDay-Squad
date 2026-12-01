import { analyzeMessageInBrowser } from './engine/messageEngine';
import { analyzeUrlInBrowser } from './engine/urlEngine';
import {
  deleteScanLocal,
  getOverviewLocal,
  getScanLocal,
  getThreatIntelLocal,
  listHistoryLocal,
  resetHistoryLocal,
  saveScanLocal,
} from './engine/localStore';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '';

async function request(path, options = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
      signal: controller.signal,
      ...options,
    });
    if (!res.ok) {
      const text = await res.text();
      throw new Error(text || `Request failed (${res.status})`);
    }
    return await res.json();
  } finally {
    clearTimeout(timeout);
  }
}

export const api = {
  health: async () => {
    try {
      return await request('/api/health');
    } catch {
      return {
        status: 'on-device-only',
        engine_version: 'v4.2-ondevice-js',
        gemini_configured: false,
        virustotal_configured: false,
        models: {
          url_model: { algorithm: 'In-Browser RandomForest (140 trees)' },
          message_model: { algorithm: 'In-Browser TF-IDF + LogisticRegression' },
        },
      };
    }
  },

  overview: async (offlineMode = true) => {
    if (offlineMode) return getOverviewLocal();
    try {
      return await request('/api/overview');
    } catch {
      return getOverviewLocal();
    }
  },

  threatIntel: async (offlineMode = true) => {
    if (offlineMode) return getThreatIntelLocal();
    try {
      return await request('/api/threat-intel');
    } catch {
      return getThreatIntelLocal();
    }
  },

  scanUrl: async (url, offlineMode = true) => {
    if (offlineMode) {
      // Zero network requests: 100% in-browser ML + local storage
      const report = analyzeUrlInBrowser(url);
      report.id = saveScanLocal(report);
      return report;
    }
    try {
      const res = await request('/api/scan/url', {
        method: 'POST',
        body: JSON.stringify({ url, offline_mode: false }),
      });
      saveScanLocal(res);
      return res;
    } catch {
      // Graceful fallback to in-browser engine if backend is unreachable
      const report = analyzeUrlInBrowser(url);
      report.engine_mode = 'On-Device Browser ML (Backend Offline Fallback)';
      report.id = saveScanLocal(report);
      return report;
    }
  },

  scanMessage: async (message, offlineMode = true) => {
    if (offlineMode) {
      // Zero network requests: 100% in-browser NLP + PII redaction + local storage
      const report = analyzeMessageInBrowser(message);
      report.id = saveScanLocal(report);
      return report;
    }
    try {
      const res = await request('/api/scan/message', {
        method: 'POST',
        body: JSON.stringify({ message, offline_mode: false }),
      });
      saveScanLocal(res);
      return res;
    } catch {
      const report = analyzeMessageInBrowser(message);
      report.engine_mode = 'On-Device Browser ML (Backend Offline Fallback)';
      report.id = saveScanLocal(report);
      return report;
    }
  },

  history: async ({ q = '', scanType = 'ALL', riskLevel = 'ALL', offlineMode = true } = {}) => {
    if (offlineMode) {
      return { items: listHistoryLocal({ q, scanType, riskLevel }) };
    }
    try {
      const params = new URLSearchParams();
      if (q) params.set('q', q);
      if (scanType) params.set('scan_type', scanType);
      if (riskLevel) params.set('risk_level', riskLevel);
      return await request(`/api/history?${params.toString()}`);
    } catch {
      return { items: listHistoryLocal({ q, scanType, riskLevel }) };
    }
  },

  historyDetail: async (id, offlineMode = true) => {
    if (offlineMode) {
      const local = getScanLocal(id);
      if (local) return local;
      throw new Error('Scan record not found');
    }
    try {
      return await request(`/api/history/${id}`);
    } catch {
      const local = getScanLocal(id);
      if (local) return local;
      throw new Error('Scan record not found');
    }
  },

  resetHistory: async (offlineMode = true) => {
    resetHistoryLocal();
    if (!offlineMode) {
      try {
        await request('/api/history/reset', { method: 'POST' });
      } catch {
        // local reset already succeeded
      }
    }
    return { status: 'reset' };
  },

  deleteHistoryItem: async (id, offlineMode = true) => {
    deleteScanLocal(id);
    if (!offlineMode) {
      try {
        await request(`/api/history/${id}`, { method: 'DELETE' });
      } catch {
        // local delete already succeeded
      }
    }
    return { status: 'deleted' };
  },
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
