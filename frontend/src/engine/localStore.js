const STORAGE_KEY = 'cybershield-ondevice-scans-v1';

function seedItems() {
  const now = Date.now();
  const iso = (hrs) => new Date(now - hrs * 3600 * 1000).toISOString();
  return [
    {
      id: 8,
      scan_type: 'URL Scan',
      target: 'https://secure-login-verify.net/auth/session?redirect=billing',
      category: 'Phishing Target',
      risk_score: 92,
      risk_level: 'Critical',
      status: 'Blocked',
      inference_ms: 1.8,
      engine_mode: 'On-Device Browser ML',
      created_at: iso(1),
      report: {
        explanation: 'Matched known Credential Harvesting indicator in on-device threat cache and combines high-risk authentication keywords.',
        recommendations: ['Block domain and do not enter credentials.', 'Navigate via official bookmarks only.'],
      },
    },
    {
      id: 7,
      scan_type: 'Message Scan',
      target: 'URGENT ACTION REQUIRED: Your corporate payroll direct deposit has been suspended due to unverified banking details. Click https://secure-login-verify.net/auth within 2 hours.',
      category: 'Credential Phishing',
      risk_score: 89,
      risk_level: 'Critical',
      status: 'Quarantined',
      inference_ms: 1.4,
      engine_mode: 'On-Device Browser ML',
      created_at: iso(2),
      report: {
        explanation: 'In-browser TF-IDF classifier detected payroll phishing with 2-hour artificial urgency and an external login domain.',
        recommendations: ['Delete message and do not click the link.', 'Verify payroll in your official HR portal.'],
      },
    },
    {
      id: 6,
      scan_type: 'URL Scan',
      target: 'https://accounts.google.com/signin',
      category: 'Verified Safe Domain',
      risk_score: 6,
      risk_level: 'Low',
      status: 'Cleared',
      inference_ms: 1.1,
      engine_mode: 'On-Device Browser ML',
      created_at: iso(3),
      report: {
        explanation: 'Verified legitimate domain (google.com) with no lexical anomalies or threat-feed matches.',
        recommendations: ['Ensure HTTPS padlock before entering credentials.'],
      },
    },
    {
      id: 5,
      scan_type: 'URL Scan',
      target: 'https://cloud-billing-portal-support.co/invoice',
      category: 'Invoice Fraud',
      risk_score: 56,
      risk_level: 'Medium',
      status: 'Flagged',
      inference_ms: 1.6,
      engine_mode: 'On-Device Browser ML',
      created_at: iso(4),
      report: {
        explanation: 'Multi-hyphenated billing keywords on a high-abuse .co TLD flagged in local cache.',
        recommendations: ['Verify invoice directly inside your cloud console.'],
      },
    },
    {
      id: 4,
      scan_type: 'URL Scan',
      target: 'https://fedex-parcel-redelivery-fee.info',
      category: 'Delivery Smishing',
      risk_score: 86,
      risk_level: 'High',
      status: 'Blocked',
      inference_ms: 1.3,
      engine_mode: 'On-Device Browser ML',
      created_at: iso(5),
      report: {
        explanation: 'Impersonates FedEx parcel redelivery workflow using a suspicious .info domain.',
        recommendations: ['Do not pay customs or redelivery fees from SMS links.'],
      },
    },
    {
      id: 3,
      scan_type: 'Message Scan',
      target: 'Hi Alex, your monthly CyberShield AI workspace invoice #INV-4092 for November is ready in your billing portal. No action is needed.',
      category: 'Benign Notification',
      risk_score: 11,
      risk_level: 'Low',
      status: 'Cleared',
      inference_ms: 0.9,
      engine_mode: 'On-Device Browser ML',
      created_at: iso(6),
      report: {
        explanation: 'Routine informational message without urgency or malicious links.',
        recommendations: ['No immediate threat detected.'],
      },
    },
  ];
}

function readAll() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // fall through
  }
  const seeded = seedItems();
  writeAll(seeded);
  return seeded;
}

function writeAll(items) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // ignore storage quota errors
  }
}

export function saveScanLocal(report) {
  const items = readAll();
  const nextId = items.reduce((max, r) => Math.max(max, Number(r.id) || 0), 0) + 1;
  const riskLevel = report.risk_level || 'Low';
  const status =
    riskLevel === 'Critical' || riskLevel === 'High'
      ? report.scan_type === 'Message Scan'
        ? 'Quarantined'
        : 'Blocked'
      : riskLevel === 'Medium'
      ? 'Flagged'
      : 'Cleared';

  const row = {
    id: nextId,
    scan_type: report.scan_type,
    target: report.target,
    category: report.classification || report.verdict_title || 'Threat Analysis',
    risk_score: report.risk_score,
    risk_level: riskLevel,
    status,
    inference_ms: report.inference_ms || 1.2,
    engine_mode: report.engine_mode || 'On-Device Browser ML',
    created_at: new Date().toISOString(),
    report,
  };
  writeAll([row, ...items].slice(0, 200));
  return nextId;
}

export function listHistoryLocal({ q = '', scanType = 'ALL', riskLevel = 'ALL' } = {}) {
  const needle = q.trim().toLowerCase();
  return readAll().filter((r) => {
    if (needle && !r.target.toLowerCase().includes(needle) && !r.category.toLowerCase().includes(needle)) return false;
    if (scanType && scanType !== 'ALL' && r.scan_type !== scanType) return false;
    if (riskLevel && riskLevel !== 'ALL' && r.risk_level !== riskLevel) return false;
    return true;
  });
}

export function getScanLocal(id) {
  const found = readAll().find((r) => Number(r.id) === Number(id));
  return found || null;
}

export function resetHistoryLocal() {
  const seeded = seedItems();
  writeAll(seeded);
  return seeded;
}

export function deleteScanLocal(id) {
  const items = readAll();
  const next = items.filter((r) => Number(r.id) !== Number(id));
  writeAll(next);
  return next.length !== items.length;
}

export function getOverviewLocal() {
  const rows = readAll();
  const total = rows.length;
  const threats = rows.filter((r) => ['Medium', 'High', 'Critical'].includes(r.risk_level));
  const safeUrls = rows.filter((r) => r.scan_type === 'URL Scan' && r.risk_level === 'Low');
  const highRisk = rows.filter((r) => ['High', 'Critical'].includes(r.risk_level));
  const meanMs = Number((rows.reduce((s, r) => s + Number(r.inference_ms || 1), 0) / Math.max(total, 1)).toFixed(1));

  const buckets = {
    'Credential Phishing': 0,
    'SMS / Financial Smishing': 0,
    'Malicious Redirects / Fraud': 0,
    'Brand Impersonation': 0,
  };
  for (const r of threats) {
    const cat = r.category.toLowerCase();
    if (cat.includes('smishing') || cat.includes('upi') || cat.includes('financial') || cat.includes('delivery')) {
      buckets['SMS / Financial Smishing']++;
    } else if (cat.includes('brand') || cat.includes('impersonation')) {
      buckets['Brand Impersonation']++;
    } else if (cat.includes('invoice') || cat.includes('fraud') || cat.includes('redirect')) {
      buckets['Malicious Redirects / Fraud']++;
    } else {
      buckets['Credential Phishing']++;
    }
  }
  const threatDenom = Math.max(threats.length, 1);

  return {
    total_scans: total,
    threats_detected: threats.length,
    threat_rate: Number(((threats.length / Math.max(total, 1)) * 100).toFixed(1)),
    safe_urls: safeUrls.length,
    safe_rate: Number(((safeUrls.length / Math.max(total, 1)) * 100).toFixed(1)),
    high_risk_threats: highRisk.length,
    mean_scan_ms: meanMs,
    distribution: Object.entries(buckets).map(([label, count]) => ({
      label,
      count,
      percent: Math.round((count / threatDenom) * 100),
    })),
    recent_scans: rows.slice(0, 5),
    recent_threats: highRisk.slice(0, 5),
  };
}

export function getThreatIntelLocal() {
  const rows = readAll();
  const total = Math.max(rows.length, 1);
  const counts = { Critical: 0, High: 0, Medium: 0, Low: 0 };
  for (const r of rows) if (counts[r.risk_level] !== undefined) counts[r.risk_level]++;

  const risk_mix = Object.fromEntries(
    Object.entries(counts).map(([k, v]) => [k, Math.round((v / total) * 100)])
  );
  const suspicious_urls = rows
    .filter((r) => r.scan_type === 'URL Scan' && ['Medium', 'High', 'Critical'].includes(r.risk_level))
    .slice(0, 8)
    .map((r) => ({
      id: r.id,
      url: r.target,
      category: r.category,
      risk_level: r.risk_level,
      risk_score: r.risk_score,
      created_at: r.created_at,
    }));

  const liveThreatsToday = counts.Critical + counts.High + counts.Medium;
  return {
    active_local_feeds: 6,
    tracked_signatures: rows.length + 42,
    top_targeted_sector: 'FinTech & UPI',
    risk_mix,
    trend: [
      { day: 'Mon', urls: 18, messages: 12 },
      { day: 'Tue', urls: 24, messages: 15 },
      { day: 'Wed', urls: 21, messages: 17 },
      { day: 'Thu', urls: 39, messages: 22 },
      { day: 'Fri', urls: 31, messages: 19 },
      { day: 'Sat', urls: 27, messages: 16 },
      { day: 'Today', urls: 22 + liveThreatsToday, messages: 14 + counts.Critical },
    ],
    suspicious_urls,
  };
}
