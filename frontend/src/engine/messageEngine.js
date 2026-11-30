import modelBundle from './model_weights.js';
import { redactPiiLocal } from './piiRedactor.js';
import { analyzeUrlInBrowser, riskTier } from './urlEngine.js';

const MSG_CFG = modelBundle.message_model;

const URL_IN_TEXT_RE =
  /https?:\/\/[^\s<>"']+|(?:[a-zA-Z0-9-]+\.)+(?:com|net|org|in|info|xyz|top|club|co|site|online|icu|tk|ml|ga)(?:\/[^\s<>"']*)?/gi;

const TRIGGER_RULES = [
  {
    regex: /\b(urgent(?:\s+action\s+required)?|immediately|within\s+\d+\s*(?:hours?|minutes?|hrs?|mins?)|suspended|blocked|terminated|disconnected|final\s+reminder|expired|expires\s+tonight)\b/gi,
    title: 'Artificial Urgency',
    description: 'Time-pressure language designed to bypass careful verification.',
    icon: 'schedule',
    severity: 'error',
  },
  {
    regex: /\b(payroll|direct\s+deposit|kyc|upi|bank(?:ing)?|debit\s+card|credit\s+card|tax\s+refund|overdue\s+invoice|unpaid\s+invoice|settlement|cashback|reward\s+points|otp|pin|aadhaar|pan)\b/gi,
    title: 'Financial / Credential Lure',
    description: 'Targets sensitive banking, UPI, KYC, or payroll details.',
    icon: 'account_balance',
    severity: 'error',
  },
  {
    regex: /\b(verify\s+your\s+account|click\s+here|update\s+now|confirm\s+your|unlock\s+your|claim\s+now|redeem|rotate\s+credentials|share\s+otp)\b/gi,
    title: 'Action / Credential Harvest Prompt',
    description: 'Directs the recipient to take immediate off-platform action.',
    icon: 'phishing',
    severity: 'warning',
  },
  {
    regex: /\b(parcel|customs\s+fee|redelivery|courier|fedex|dhl)\b/gi,
    title: 'Delivery Smishing Pattern',
    description: 'Impersonates courier delivery or customs fee alerts.',
    icon: 'local_shipping',
    severity: 'warning',
  },
];

function tokenizeSklearn(text) {
  const matches = text.toLowerCase().match(/[a-zA-Z0-9][a-zA-Z0-9.-]*/g) || [];
  const ngrams = [...matches];
  for (let i = 0; i < matches.length - 1; i++) {
    ngrams.push(`${matches[i]} ${matches[i + 1]}`);
  }
  return ngrams;
}

function predictMessageTfidfLogReg(text) {
  const tokens = tokenizeSklearn(text);
  const tfCounts = {};
  for (const tok of tokens) {
    const idx = MSG_CFG.vocabulary[tok];
    if (idx !== undefined) {
      tfCounts[idx] = (tfCounts[idx] || 0) + 1;
    }
  }

  const weighted = {};
  let normSq = 0;
  for (const [idxStr, rawCount] of Object.entries(tfCounts)) {
    const idx = Number(idxStr);
    const tf = MSG_CFG.sublinear_tf ? 1 + Math.log(rawCount) : rawCount;
    const val = tf * MSG_CFG.idf[idx];
    weighted[idx] = val;
    normSq += val * val;
  }

  const norm = Math.sqrt(normSq) || 1;
  let logit = MSG_CFG.intercept;
  const attributions = [];

  // Reverse index map only for matched indices
  const idxToTerm = {};
  for (const tok of tokens) {
    const idx = MSG_CFG.vocabulary[tok];
    if (idx !== undefined && idxToTerm[idx] === undefined) idxToTerm[idx] = tok;
  }

  for (const [idxStr, val] of Object.entries(weighted)) {
    const idx = Number(idxStr);
    const xVal = val / norm;
    const contrib = xVal * MSG_CFG.coef[idx];
    logit += contrib;
    if (contrib > 0.05) {
      attributions.push({ token: idxToTerm[idx] || String(idx), weight: Number(contrib.toFixed(3)) });
    }
  }

  attributions.sort((a, b) => b.weight - a.weight);
  const proba = 1 / (1 + Math.exp(-logit));
  return { proba, attributions: attributions.slice(0, 8) };
}

function buildHighlightSegments(text, extraTokens) {
  const spans = [];

  for (const m of text.matchAll(URL_IN_TEXT_RE)) {
    spans.push([m.index, m.index + m[0].length, 'url']);
  }

  for (const rule of TRIGGER_RULES) {
    const re = new RegExp(rule.regex.source, rule.regex.flags);
    for (const m of text.matchAll(re)) {
      spans.push([m.index, m.index + m[0].length, 'keyword']);
    }
  }

  for (const tok of extraTokens.slice(0, 5)) {
    if (tok.length < 4 || tok.includes(' ')) continue;
    const escaped = tok.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(`\\b${escaped}\\b`, 'gi');
    for (const m of text.matchAll(re)) {
      spans.push([m.index, m.index + m[0].length, 'keyword']);
    }
  }

  spans.sort((a, b) => a[0] - b[0] || (b[1] - b[0]) - (a[1] - a[0]));
  const filtered = [];
  for (const [start, end, kind] of spans) {
    if (filtered.length === 0 || start >= filtered[filtered.length - 1][1]) {
      filtered.push([start, end, kind]);
    } else if (kind === 'url' && filtered[filtered.length - 1][2] !== 'url') {
      filtered[filtered.length - 1] = [start, end, kind];
    }
  }

  const segments = [];
  let cursor = 0;
  let triggerCount = 0;
  for (const [start, end, kind] of filtered) {
    if (start > cursor) segments.push({ text: text.slice(cursor, start), kind: 'normal' });
    segments.push({ text: text.slice(start, end), kind });
    triggerCount++;
    cursor = end;
  }
  if (cursor < text.length) segments.push({ text: text.slice(cursor), kind: 'normal' });

  return { segments, triggerCount };
}

export function analyzeMessageInBrowser(rawText) {
  const t0 = performance.now();
  const cleaned = rawText.trim();
  const { proba, attributions } = predictMessageTfidfLogReg(cleaned);
  const mlScore = Math.round(proba * 100);

  const privacy_redaction = redactPiiLocal(cleaned);

  const embeddedRawUrls = Array.from(new Set(cleaned.match(URL_IN_TEXT_RE) || []));
  const embeddedReports = embeddedRawUrls.slice(0, 3).map((u) => analyzeUrlInBrowser(u));
  const maxUrlScore = embeddedReports.reduce((m, r) => Math.max(m, r.risk_score), 0);

  const detectedIndicators = [];
  const matchedTitles = new Set();
  for (const rule of TRIGGER_RULES) {
    const re = new RegExp(rule.regex.source, rule.regex.flags);
    if (re.test(cleaned)) {
      matchedTitles.add(rule.title);
      detectedIndicators.push({
        title: rule.title,
        description: rule.description,
        icon: rule.icon,
        severity: rule.severity,
      });
    }
  }

  const maliciousLinks = embeddedReports.filter((r) => r.risk_score >= 60);
  if (maliciousLinks.length > 0) {
    detectedIndicators.push({
      title: 'Unverified External Domain',
      description: `Embedded link (${maliciousLinks[0].domain}) flagged locally with risk score ${maliciousLinks[0].risk_score}/100.`,
      icon: 'link_off',
      severity: 'error',
    });
  }

  let score = mlScore;
  if (maxUrlScore >= 70) score = Math.max(score, Math.round(0.45 * mlScore + 0.55 * maxUrlScore));
  if (matchedTitles.size >= 2) score = Math.max(score, 78);
  if (matchedTitles.size === 0 && maxUrlScore < 25 && mlScore < 55) score = Math.min(score, 22);
  score = Math.max(1, Math.min(99, score));
  const level = riskTier(score);

  let classification;
  let classification_subtitle;
  if (score < 25) {
    classification = 'Benign Notification';
    classification_subtitle = 'No significant social-engineering cues detected';
  } else if (matchedTitles.has('Delivery Smishing Pattern')) {
    classification = 'Delivery Smishing';
    classification_subtitle = 'Courier / customs fee lure pattern detected';
  } else if (
    matchedTitles.has('Financial / Credential Lure') &&
    /\b(upi|kyc|otp|sbi|hdfc|icici|paytm|phonepe|bank)\b/i.test(cleaned)
  ) {
    classification = 'Financial / UPI Scam';
    classification_subtitle = 'High-confidence banking or KYC impersonation attempt';
  } else if (score >= 60) {
    classification = 'Credential Phishing';
    classification_subtitle = 'High-confidence social engineering attempt';
  } else {
    classification = 'Suspicious Solicitation';
    classification_subtitle = 'Contains mild urgency or unverified action cues';
  }

  const { segments, triggerCount } = buildHighlightSegments(
    cleaned,
    attributions.map((a) => a.token)
  );

  if (detectedIndicators.length === 0) {
    detectedIndicators.push({
      title: 'No Social-Engineering Cues',
      description: 'Message tone and links match normal informational communication.',
      icon: 'verified_user',
      severity: 'ok',
    });
  }

  let explanation;
  let recommendations;
  if (score >= 60) {
    const parts = [`CyberShield AI's in-browser TF-IDF + LogisticRegression classifier detected a ${classification.toLowerCase()} pattern (${score}/100).`];
    if (attributions.length) parts.push(`Top weighted phishing terms: ${attributions.slice(0, 4).map((a) => a.token).join(', ')}.`);
    if (embeddedReports.length) parts.push(`Embedded domain (${embeddedReports[0].domain}) scored ${embeddedReports[0].risk_score}/100.`);
    parts.push('Legitimate banks, HR teams, and couriers never demand urgent OTP or credential verification via external links.');
    explanation = parts.join(' ');
    recommendations = [
      'Delete the message and do not click any embedded link or call unknown numbers.',
      'Report the sender to your IT security team or national cybercrime helpline (1930 / cybercrime.gov.in).',
      'Check account, payroll, or parcel status only inside the official app or bookmarked portal.',
    ];
  } else if (score >= 25) {
    explanation = `The message shows moderate risk (${score}/100) with persuasion or urgency cues. Confirm the sender out-of-band before acting.`;
    recommendations = [
      'Verify the request through an official phone number or known contact.',
      'Never share OTPs, UPI PINs, or banking details over SMS or WhatsApp.',
    ];
  } else {
    explanation = `CyberShield AI classified this message as ${classification} (${score}/100) locally in-browser without coercive urgency or malicious links.`;
    recommendations = [
      'No immediate threat detected; remain cautious if follow-ups ask for passwords or OTPs.',
      'Use official apps rather than replies to manage billing or account preferences.',
    ];
  }

  const elapsed = Number((performance.now() - t0).toFixed(1));

  return {
    scan_type: 'Message Scan',
    target: cleaned,
    classification,
    classification_subtitle,
    risk_score: score,
    risk_level: level,
    model_confidence: Number((Math.max(proba, 1 - proba) * 100).toFixed(1)),
    ml_probability: Number(proba.toFixed(4)),
    embedded_links: {
      count: embeddedReports.length,
      malicious_count: maliciousLinks.length,
      items: embeddedReports.map((r) => ({
        url: r.target,
        domain: r.domain,
        risk_score: r.risk_score,
        risk_level: r.risk_level,
      })),
    },
    highlighted_segments: segments,
    trigger_count: triggerCount,
    token_attributions: attributions,
    indicators: detectedIndicators,
    privacy_redaction,
    explanation,
    recommendations,
    engine_mode: 'On-Device Browser ML',
    inference_ms: elapsed,
    offline_mode: true,
    agent_trace: [
      { agent: 'In-Browser PII Redactor', status: 'completed', detail: `Masked ${privacy_redaction.total_redacted} sensitive field(s) locally` },
      { agent: 'In-Browser TF-IDF + LogisticRegression', status: 'completed', detail: `Classified as ${classification} (${elapsed} ms)` },
      { agent: 'Zero-Network Privacy Guard', status: 'completed', detail: '0 network requests — 100% on-device execution' },
    ],
  };
}
