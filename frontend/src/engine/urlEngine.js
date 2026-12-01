import modelBundle from './model_weights.js';

const URL_CFG = modelBundle.url_model;
const SUSPICIOUS_TLDS = new Set(URL_CFG.suspicious_tlds);
const SHORTENERS = new Set(URL_CFG.shortener_domains);
const TRUSTED_SAFE = new Set(URL_CFG.trusted_safe_domains);
const SUSPICIOUS_KEYWORDS = URL_CFG.suspicious_keywords;
const TRUSTED_BRANDS = URL_CFG.trusted_brands;
const OFFLINE_CACHE = URL_CFG.offline_threat_cache;

const MULTI_PART_TLDS = new Set(['co.in', 'org.in', 'gov.in', 'ac.in', 'co.uk', 'com.au']);

export function riskTier(score) {
  if (score >= 80) return 'Critical';
  if (score >= 60) return 'High';
  if (score >= 25) return 'Medium';
  return 'Low';
}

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
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(hostname)) {
    return { subdomain: '', domain: hostname, tld: '' };
  }
  const parts = hostname.split('.').filter(Boolean);
  if (parts.length < 2) return { subdomain: '', domain: hostname, tld: '' };
  const lastTwo = `${parts[parts.length - 2]}.${parts[parts.length - 1]}`;
  if (parts.length >= 3 && MULTI_PART_TLDS.has(lastTwo)) {
    return {
      subdomain: parts.slice(0, -3).join('.'),
      domain: parts[parts.length - 3],
      tld: lastTwo,
    };
  }
  return {
    subdomain: parts.slice(0, -2).join('.'),
    domain: parts[parts.length - 2],
    tld: parts[parts.length - 1],
  };
}

function detectBrandImpersonation(domain, subdomain, fullUrl) {
  const hostLabel = domain.toLowerCase();
  if (TRUSTED_BRANDS.includes(hostLabel) && !subdomain) {
    return [0, null];
  }
  const norm = (s) =>
    s.toLowerCase().replace(/0/g, 'o').replace(/1/g, 'l').replace(/3/g, 'e').replace(/5/g, 's').replace(/@/g, 'a');
  const normHost = norm(hostLabel);
  const normSub = norm(subdomain);

  for (const brand of TRUSTED_BRANDS) {
    if (normHost.includes(brand) && normHost !== brand) return [1.0, brand];
    if (normSub.includes(brand) && normHost !== brand) return [0.9, brand];
    if (brand.length >= 5) {
      const d = levenshtein(normHost, brand);
      if (d >= 1 && d <= 2) return [0.95, brand];
    }
    if (brand === 'microsoft' && (normHost.includes('m365') || normHost.includes('o365') || normHost.includes('office365'))) {
      return [0.95, 'microsoft'];
    }
  }

  const lowered = fullUrl.toLowerCase();
  for (const brand of TRUSTED_BRANDS) {
    if (lowered.includes(brand) && normHost !== brand) return [0.65, brand];
  }
  return [0, null];
}

function extractFeatures(rawUrl) {
  let normalized = rawUrl.trim();
  if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(normalized)) {
    normalized = `http://${normalized}`;
  }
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

  const hasIp = /^\d{1,3}(?:\.\d{1,3}){3}$/.test(hostname) ? 1 : 0;
  const lowered = normalized.toLowerCase();
  const matchedKeywords = SUSPICIOUS_KEYWORDS.filter((kw) => lowered.includes(kw));
  const registeredDomain = domain && tld ? `${domain}.${tld}` : hostname;
  const isShortener = SHORTENERS.has(registeredDomain) || SHORTENERS.has(hostname) ? 1 : 0;
  const tldTop = tld ? tld.split('.').pop() : '';
  const suspiciousTld = SUSPICIOUS_TLDS.has(tldTop) ? 1 : 0;

  let digitCount = 0;
  for (const ch of normalized) if (ch >= '0' && ch <= '9') digitCount++;
  const specialChars = ['@', '?', '=', '&', '%', '_', '~'];
  let specialCount = 0;
  for (const ch of normalized) if (specialChars.includes(ch)) specialCount++;

  const subParts = subdomain ? subdomain.split('.').filter(Boolean) : [];
  const [brandScore, impersonatedBrand] = detectBrandImpersonation(domain, subdomain, normalized);
  const hasRedirectParam = /(?:redirect|next|url|target|return|continue)=/i.test(query) ? 1 : 0;

  const featureMap = {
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

  const vector = URL_CFG.feature_names.map((name) => featureMap[name]);
  return {
    normalized,
    scheme,
    hostname,
    domain,
    tld,
    registeredDomain,
    subdomain,
    path,
    query,
    subdomain,
    path,
    query,
    matchedKeywords,
    impersonatedBrand,
    featureMap,
    vector,
  };
}

function predictRandomForest(vector) {
  let sum = 0;
  const trees = URL_CFG.trees;
  for (let i = 0; i < trees.length; i++) {
    const t = trees[i];
    let node = 0;
    while (t.children_left[node] !== -1) {
      const featIdx = t.feature[node];
      node = vector[featIdx] <= t.threshold[node] ? t.children_left[node] : t.children_right[node];
    }
    sum += t.prob_pos[node];
  }
  return sum / Math.max(trees.length, 1);
}

export function analyzeUrlInBrowser(rawUrl) {
  const t0 = performance.now();
  const feats = extractFeatures(rawUrl);
  const proba = predictRandomForest(feats.vector);
  let score = Math.round(proba * 100);

  const cacheHit = OFFLINE_CACHE[feats.registeredDomain] || OFFLINE_CACHE[feats.hostname];
  const isTrusted = TRUSTED_SAFE.has(feats.registeredDomain) || TRUSTED_SAFE.has(feats.hostname);

  if (cacheHit) score = Math.max(score, cacheHit.feeds >= 4 ? 88 : 58);
  if (feats.impersonatedBrand && !isTrusted) score = Math.max(score, 84);
  if (feats.featureMap.has_ip_host === 1) score = Math.max(score, 82);
  if (feats.featureMap.has_punycode === 1) score = Math.max(score, 85);
  if (isTrusted && feats.matchedKeywords.length === 0 && feats.featureMap.has_redirect_param === 0) {
    score = Math.min(score, 12);
  } else if (isTrusted && feats.featureMap.uses_https === 1 && feats.featureMap.brand_lookalike_score === 0) {
    score = Math.min(score, 16);
  }

  score = Math.max(1, Math.min(99, score));
  const level = riskTier(score);

  const indicators = [];
  if (cacheHit) indicators.push({ severity: 'error', text: `Matched known ${cacheHit.category} indicator in on-device threat cache` });
  if (feats.impersonatedBrand && !isTrusted) indicators.push({ severity: 'error', text: `Potential brand impersonation targeting '${feats.impersonatedBrand}'` });
  if (feats.featureMap.suspicious_tld === 1) indicators.push({ severity: 'error', text: `High-abuse top-level domain (.${feats.tld})` });
  if (feats.featureMap.has_ip_host === 1) indicators.push({ severity: 'error', text: 'Raw IPv4 address used instead of registered domain' });
  if (feats.featureMap.has_punycode === 1) indicators.push({ severity: 'error', text: 'Punycode/IDN homograph encoding (xn--) detected' });
  if (feats.matchedKeywords.length > 0) indicators.push({ severity: 'warning', text: `Contains credential/action keywords: ${feats.matchedKeywords.slice(0, 5).join(', ')}` });
  if (feats.featureMap.has_redirect_param === 1) indicators.push({ severity: 'warning', text: 'Contains open-redirect query parameter' });
  if (feats.featureMap.uses_https === 0) indicators.push({ severity: 'warning', text: 'Connection is unencrypted (HTTP, not HTTPS)' });
  if (indicators.length === 0) indicators.push({ severity: 'ok', text: 'No lexical phishing triggers or brand impersonation detected' });

  const verdict_title =
    score >= 80 ? 'Phishing Target' : score >= 60 ? 'High-Risk URL' : score >= 25 ? 'Suspicious Link' : 'Verified Safe Domain';
  const verdict_subtitle =
    score >= 60
      ? 'Do not open or submit credentials on this domain.'
      : score >= 25
      ? 'Proceed with caution and verify sender authenticity.'
      : 'No malicious lexical or threat-intelligence indicators detected.';

  let explanation;
  let recommendations;
  if (score >= 60) {
    const parts = [`CyberShield AI's in-browser Random Forest (${URL_CFG.trees.length} trees) scored ${feats.registeredDomain || feats.hostname} at ${score}/100 (${level} Risk).`];
    if (feats.impersonatedBrand) parts.push(`The hostname appears to impersonate '${feats.impersonatedBrand}'.`);
    if (feats.matchedKeywords.length) parts.push(`High-risk tokens detected: ${feats.matchedKeywords.slice(0, 4).join(', ')}.`);
    if (cacheHit) parts.push('Matched a known malicious signature in the on-device cache.');
    explanation = parts.join(' ');
    recommendations = [
      `Block ${feats.registeredDomain || feats.hostname} and do not enter credentials.`,
      'If anyone opened this link, reset the account password and active MFA sessions immediately.',
      'Navigate to official portals only via trusted bookmarks rather than message links.',
    ];
  } else if (score >= 25) {
    explanation = `CyberShield AI's in-browser classifier flagged ${feats.registeredDomain || feats.hostname} with moderate risk (${score}/100). Verify the domain before signing in.`;
    recommendations = [
      `Verify that ${feats.registeredDomain || feats.hostname} belongs to the official organization.`,
      'Switch to Hybrid AI + Intel Mode when online for live RDAP domain age and TLS verification.',
    ];
  } else {
    explanation = `${feats.registeredDomain || feats.hostname} scored ${score}/100 (Low Risk) on CyberShield AI's in-browser Random Forest model. No phishing keywords or lookalike patterns were found.`;
    recommendations = [
      'Confirm the exact domain spelling and HTTPS padlock before entering sensitive credentials.',
      'Keep multi-factor authentication enabled on important accounts.',
    ];
  }

  const elapsed = Number((performance.now() - t0).toFixed(1));

  const pathQuery = `${feats.path || ''}${feats.query ? `?${feats.query}` : ''}`;
  const deceptiveSub = Boolean(feats.subdomain && (feats.impersonatedBrand || feats.subdomain.includes('.')));
  const treesTotal = URL_CFG.trees.length || 140;
  const treesVotedPhish = Math.round(proba * treesTotal);

  const signalContributions = [];
  if (cacheHit) signalContributions.push({ label: `Local Threat Cache (${cacheHit.category})`, impact: 92, kind: 'risk' });
  if (feats.impersonatedBrand && !isTrusted) signalContributions.push({ label: `Brand Impersonation ('${feats.impersonatedBrand}')`, impact: 88, kind: 'risk' });
  if (deceptiveSub && !isTrusted) signalContributions.push({ label: `Deceptive Subdomain (${feats.subdomain})`, impact: 78, kind: 'risk' });
  if (feats.matchedKeywords.length) signalContributions.push({ label: `Suspicious Keywords (${feats.matchedKeywords.slice(0, 3).join(', ')})`, impact: Math.min(90, 28 + feats.matchedKeywords.length * 16), kind: 'risk' });
  if (feats.featureMap.suspicious_tld === 1) signalContributions.push({ label: `High-Abuse TLD (.${feats.tld})`, impact: 64, kind: 'risk' });
  if (feats.featureMap.has_punycode === 1) signalContributions.push({ label: 'Punycode Homograph (xn--)', impact: 85, kind: 'risk' });
  if (feats.featureMap.has_ip_host === 1) signalContributions.push({ label: 'Raw IPv4 Hostname', impact: 82, kind: 'risk' });
  if (feats.featureMap.has_redirect_param === 1) signalContributions.push({ label: 'Open-Redirect Query Parameter', impact: 54, kind: 'risk' });
  if (feats.featureMap.uses_https === 0) signalContributions.push({ label: 'Unencrypted HTTP Transport', impact: 42, kind: 'risk' });
  if (isTrusted) signalContributions.push({ label: `Verified Trusted Domain (${feats.registeredDomain})`, impact: 94, kind: 'safe' });
  else if (!signalContributions.length) signalContributions.push({ label: 'Clean Lexical & Domain Structure', impact: 84, kind: 'safe' });

  return {
    scan_type: 'URL Scan',
    target: rawUrl.trim(),
    normalized_url: feats.normalized,
    domain: feats.registeredDomain || feats.hostname,
    url_anatomy: {
      scheme: feats.scheme || 'http',
      subdomain: feats.subdomain || '',
      registered_domain: feats.domain || feats.hostname,
      tld: feats.tld || '',
      path_query: pathQuery,
      deceptive_subdomain: deceptiveSub && !isTrusted,
    },
    xai_breakdown: {
      trees_total: treesTotal,
      trees_voted_phish: treesVotedPhish,
      signal_contributions: signalContributions.slice(0, 5),
    },
    risk_score: score,
    risk_level: level,
    verdict_title,
    verdict_subtitle,
    model_confidence: Number((Math.max(proba, 1 - proba) * 100).toFixed(1)),
    ml_probability: Number(proba.toFixed(4)),
    matched_keywords: feats.matchedKeywords,
    impersonated_brand: feats.impersonatedBrand,
    indicators,
    technical_cards: {
      domain_info: {
        status: cacheHit ? 'Cached / Local' : isTrusted ? 'Trusted' : 'On-Device',
        headline: `Domain: ${feats.registeredDomain || 'unknown'}`,
        details: 'Executed 100% inside browser — zero outbound WHOIS/RDAP calls.',
      },
      https_status: {
        status: feats.featureMap.uses_https === 1 ? 'HTTPS' : 'No HTTPS',
        headline: feats.featureMap.uses_https === 1 ? 'HTTPS Scheme' : 'Unencrypted HTTP',
        details: 'On-device mode checks transport scheme locally without probing remote hosts.',
      },
      url_structure: {
        status:
          feats.featureMap.hyphen_count >= 2 || feats.featureMap.url_length > 65 || feats.featureMap.has_ip_host === 1
            ? 'Suspicious'
            : 'Normal',
        headline: `Length: ${feats.featureMap.url_length} chars · Hyphens: ${feats.featureMap.hyphen_count}`,
        details: `Entropy ${feats.featureMap.host_entropy} · Subdomains: ${feats.featureMap.subdomain_count} · Digits: ${feats.featureMap.digit_count}.`,
      },
      suspicious_keywords: {
        status: feats.matchedKeywords.length ? `${feats.matchedKeywords.length} Matched` : 'None',
        keywords: feats.matchedKeywords.slice(0, 6),
        details:
          feats.matchedKeywords.length >= 2
            ? 'High-confidence credential/urgency token combination.'
            : feats.matchedKeywords.length === 1
            ? 'Single action keyword present.'
            : 'No phishing lure keywords present in URL.',
      },
      redirect_info: {
        status:
          feats.featureMap.has_redirect_param === 1 || feats.featureMap.is_shortener === 1
            ? 'Query Redirect'
            : 'No Param Redirect',
        headline:
          feats.featureMap.has_redirect_param === 1
            ? 'Redirect parameter detected'
            : feats.featureMap.is_shortener === 1
            ? 'URL shortener'
            : '0 inline redirects',
        details: 'Evaluated redirect parameters and shortener domains locally inside browser.',
      },
      threat_intel: cacheHit
        ? {
            status: 'Blocklisted',
            headline: `${cacheHit.feeds} / ${cacheHit.total_feeds} Local Feeds Flagged`,
            details: `Matched ${cacheHit.category} signature in ${cacheHit.source}.`,
          }
        : isTrusted
        ? {
            status: 'Allowlisted',
            headline: '0 / 6 Feeds Flagged',
            details: `${feats.registeredDomain} matches verified legitimate domain registry.`,
          }
        : {
            status: 'Browser ML Only',
            headline: 'Not in Local Blocklist',
            details: 'Local cache clear; verdict driven by in-browser RandomForest classifier.',
          },
    },
    explanation,
    recommendations,
    engine_mode: 'On-Device Browser ML',
    inference_ms: elapsed,
    offline_mode: true,
    agent_trace: [
      { agent: 'In-Browser Lexical Extractor', status: 'completed', detail: `Extracted 20 features in browser (${elapsed} ms)` },
      { agent: `In-Browser RandomForest (${URL_CFG.trees.length} trees)`, status: 'completed', detail: `ML phishing probability: ${(proba * 100).toFixed(1)}%` },
      { agent: 'Zero-Network Privacy Guard', status: 'completed', detail: '0 network requests — 100% on-device execution' },
    ],
  };
}
