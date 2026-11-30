let cachedBundle = null;

export async function loadModelBundle() {
  if (cachedBundle) return cachedBundle;
  const url = chrome.runtime.getURL('model_weights.json');
  const res = await fetch(url);
  cachedBundle = await res.json();
  return cachedBundle;
}

export function riskTier(score) {
  if (score >= 80) return 'Critical';
  if (score >= 60) return 'High';
  if (score >= 25) return 'Medium';
  return 'Low';
}

const MULTI_PART_TLDS = new Set(['co.in', 'org.in', 'gov.in', 'ac.in', 'co.uk', 'com.au']);

function shannonEntropy(value) {
  if (!value) return 0;
  const counts = {};
  for (const ch of value) counts[ch] = (counts[ch] || 0) + 1;
  const len = value.length;
  let ent = 0;
  for (const c of Object.values(counts)) {
    const p = c / len;
    ent -= p * Math.log2(p);
  }
  return ent;
}

function levenshtein(a, b) {
  if (a === b) return 0;
  if (!a) return b.length;
  if (!b) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const curr = [i];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr.push(Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost));
    }
    prev = curr;
  }
  return prev[b.length];
}

function parseHostnameParts(hostname) {
  if (!hostname) return { subdomain: '', domain: '', tld: '' };
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(hostname)) return { subdomain: '', domain: hostname, tld: '' };
  const parts = hostname.split('.').filter(Boolean);
  if (parts.length < 2) return { subdomain: '', domain: hostname, tld: '' };
  const lastTwo = `${parts[parts.length - 2]}.${parts[parts.length - 1]}`;
  if (parts.length >= 3 && MULTI_PART_TLDS.has(lastTwo)) {
    return { subdomain: parts.slice(0, -3).join('.'), domain: parts[parts.length - 3], tld: lastTwo };
  }
  return { subdomain: parts.slice(0, -2).join('.'), domain: parts[parts.length - 2], tld: parts[parts.length - 1] };
}

export async function analyzeUrlOnDevice(rawUrl) {
  const bundle = await loadModelBundle();
  const cfg = bundle.url_model;
  const suspiciousTlds = new Set(cfg.suspicious_tlds);
  const shorteners = new Set(cfg.shortener_domains);
  const trustedSafe = new Set(cfg.trusted_safe_domains);

  let normalized = rawUrl.trim();
  if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(normalized)) normalized = `http://${normalized}`;

  let parsed;
  try {
    parsed = new URL(normalized);
  } catch {
    parsed = { protocol: 'http:', hostname: '', pathname: '', search: '' };
  }

  const scheme = (parsed.protocol || 'http:').replace(':', '').toLowerCase();
  const hostname = (parsed.hostname || '').toLowerCase();
  const path = parsed.pathname || '';
  const query = (parsed.search || '').replace(/^\?/, '');
  const { subdomain, domain, tld } = parseHostnameParts(hostname);
  const registeredDomain = domain && tld ? `${domain}.${tld}` : hostname;

  const hasIp = /^\d{1,3}(?:\.\d{1,3}){3}$/.test(hostname) ? 1 : 0;
  const lowered = normalized.toLowerCase();
  const matchedKeywords = cfg.suspicious_keywords.filter((kw) => lowered.includes(kw));
  const isShortener = shorteners.has(registeredDomain) || shorteners.has(hostname) ? 1 : 0;
  const tldTop = tld ? tld.split('.').pop() : '';
  const suspiciousTld = suspiciousTlds.has(tldTop) ? 1 : 0;

  let digitCount = 0;
  for (const ch of normalized) if (ch >= '0' && ch <= '9') digitCount++;
  const specialChars = ['@', '?', '=', '&', '%', '_', '~'];
  let specialCount = 0;
  for (const ch of normalized) if (specialChars.includes(ch)) specialCount++;

  const subParts = subdomain ? subdomain.split('.').filter(Boolean) : [];
  let brandScore = 0;
  let impersonatedBrand = null;
  const norm = (s) => s.toLowerCase().replace(/0/g, 'o').replace(/1/g, 'l').replace(/3/g, 'e').replace(/5/g, 's');
  const normHost = norm(domain);
  if (!(cfg.trusted_brands.includes(normHost) && !subdomain)) {
    for (const brand of cfg.trusted_brands) {
      if (normHost.includes(brand) && normHost !== brand) { brandScore = 1.0; impersonatedBrand = brand; break; }
      if (norm(subdomain).includes(brand) && normHost !== brand) { brandScore = 0.9; impersonatedBrand = brand; break; }
      if (brand.length >= 5 && levenshtein(normHost, brand) >= 1 && levenshtein(normHost, brand) <= 2) {
        brandScore = 0.95; impersonatedBrand = brand; break;
      }
    }
  }
  const hasRedirectParam = /(?:redirect|next|url|target|return|continue)=/i.test(query) ? 1 : 0;

  const fmap = {
    url_length: normalized.length,
    hostname_length: hostname.length,
    path_length: path.length,
    query_length: query.length,
    dot_count: (hostname.match(/\./g) || []).length,
    hyphen_count: (hostname.match(/-/g) || []).length,
    digit_count: digitCount,
    digit_ratio: Number((digitCount / Math.max(normalized.length, 1)).toFixed(4)),
    special_char_count: specialCount,
    subdomain_count: subParts.length,
    has_ip_host: hasIp,
    uses_https: scheme === 'https' ? 1 : 0,
    has_at_symbol: normalized.includes('@') ? 1 : 0,
    has_punycode: hostname.includes('xn--') ? 1 : 0,
    is_shortener: isShortener,
    suspicious_tld: suspiciousTld,
    keyword_hit_count: matchedKeywords.length,
    host_entropy: Number(shannonEntropy(hostname).toFixed(4)),
    brand_lookalike_score: brandScore,
    has_redirect_param: hasRedirectParam,
  };
  const vector = cfg.feature_names.map((n) => fmap[n]);

  let sum = 0;
  for (const t of cfg.trees) {
    let node = 0;
    while (t.children_left[node] !== -1) {
      node = vector[t.feature[node]] <= t.threshold[node] ? t.children_left[node] : t.children_right[node];
    }
    sum += t.prob_pos[node];
  }
  const proba = sum / Math.max(cfg.trees.length, 1);
  let score = Math.round(proba * 100);

  const cacheHit = cfg.offline_threat_cache[registeredDomain] || cfg.offline_threat_cache[hostname];
  const isTrusted = trustedSafe.has(registeredDomain) || trustedSafe.has(hostname);
  if (cacheHit) score = Math.max(score, cacheHit.feeds >= 4 ? 88 : 58);
  if (impersonatedBrand && !isTrusted) score = Math.max(score, 84);
  if (hasIp) score = Math.max(score, 82);
  if (fmap.has_punycode) score = Math.max(score, 85);
  if (isTrusted && !matchedKeywords.length && !hasRedirectParam) score = Math.min(score, 12);
  score = Math.max(1, Math.min(99, score));

  const reasons = [];
  if (cacheHit) reasons.push(`Matched ${cacheHit.category} signature in local cache`);
  if (impersonatedBrand && !isTrusted) reasons.push(`Brand lookalike targeting '${impersonatedBrand}'`);
  if (suspiciousTld) reasons.push(`High-abuse TLD (.${tld})`);
  if (matchedKeywords.length) reasons.push(`Suspicious tokens: ${matchedKeywords.slice(0, 4).join(', ')}`);
  if (!reasons.length) reasons.push('No phishing keywords or lookalike patterns detected');

  return {
    domain: registeredDomain || hostname || rawUrl,
    score,
    level: riskTier(score),
    reasons,
  };
}

export async function analyzeMessageOnDevice(text) {
  const bundle = await loadModelBundle();
  const cfg = bundle.message_model;
  const matches = text.toLowerCase().match(/[a-zA-Z0-9][a-zA-Z0-9.-]*/g) || [];
  const tokens = [...matches];
  for (let i = 0; i < matches.length - 1; i++) tokens.push(`${matches[i]} ${matches[i + 1]}`);

  const tfCounts = {};
  for (const tok of tokens) {
    const idx = cfg.vocabulary[tok];
    if (idx !== undefined) tfCounts[idx] = (tfCounts[idx] || 0) + 1;
  }

  const weighted = {};
  let normSq = 0;
  for (const [idxStr, c] of Object.entries(tfCounts)) {
    const idx = Number(idxStr);
    const val = (1 + Math.log(c)) * cfg.idf[idx];
    weighted[idx] = val;
    normSq += val * val;
  }
  const norm = Math.sqrt(normSq) || 1;
  let logit = cfg.intercept;
  for (const [idxStr, val] of Object.entries(weighted)) {
    logit += (val / norm) * cfg.coef[Number(idxStr)];
  }
  const proba = 1 / (1 + Math.exp(-logit));
  let score = Math.round(proba * 100);
  if (/\b(urgent|suspended|blocked|verify|otp|kyc|upi|within\s+\d+\s*(?:hours?|minutes?))\b/i.test(text)) {
    score = Math.max(score, 74);
  }
  score = Math.max(1, Math.min(99, score));

  return {
    score,
    level: riskTier(score),
    classification: score >= 60 ? 'Phishing / Scam Lure' : score >= 25 ? 'Suspicious Message' : 'Benign Message',
  };
}
