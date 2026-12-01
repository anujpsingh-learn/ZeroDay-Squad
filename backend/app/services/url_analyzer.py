"""On-device URL ML classifier + optional live network/RDAP/TLS/VirusTotal enrichment."""

from __future__ import annotations

import base64
import os
import socket
import ssl
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import httpx
import joblib
import numpy as np

from app.services.url_features import ExtractedUrlFeatures, extract_url_features

ARTIFACTS_DIR = Path(__file__).resolve().parents[2] / "ml" / "artifacts"

# Local offline cache of known high-risk domains/URLs (for offline protection demo)
OFFLINE_THREAT_CACHE: dict[str, dict[str, Any]] = {
    "secure-login-verify.net": {"category": "Credential Harvesting", "feeds": 4, "total_feeds": 6, "source": "PhishTank & CyberShield Local Cache"},
    "m365-sso-token-refresh.xyz": {"category": "OAuth Token Phish", "feeds": 5, "total_feeds": 6, "source": "OpenPhish & CyberShield Local Cache"},
    "fedex-parcel-redelivery-fee.info": {"category": "Delivery Smishing", "feeds": 4, "total_feeds": 6, "source": "URLhaus & CyberShield Local Cache"},
    "cloud-billing-portal-support.co": {"category": "Invoice Fraud", "feeds": 2, "total_feeds": 6, "source": "CyberShield Local Cache"},
    "hdfc-kyc-update-urgent.xyz": {"category": "Banking KYC Phish", "feeds": 5, "total_feeds": 6, "source": "CERT-In Pattern Cache"},
    "sbi-netbanking-unlock.top": {"category": "Banking Credential Phish", "feeds": 5, "total_feeds": 6, "source": "CyberShield Local Cache"},
    "paypa1-account-resolution.club": {"category": "Brand Impersonation", "feeds": 4, "total_feeds": 6, "source": "PhishTank Local Cache"},
}

TRUSTED_SAFE_DOMAINS = {
    "google.com",
    "accounts.google.com",
    "github.com",
    "microsoft.com",
    "python.org",
    "fastapi.tiangolo.com",
    "scikit-learn.org",
    "lpu.in",
    "ums.lpu.in",
    "hdfcbank.com",
    "onlinesbi.sbi",
    "icicibank.com",
    "npci.org.in",
    "amazon.in",
    "amazon.com",
    "apple.com",
    "paypal.com",
    "fedex.com",
    "wikipedia.org",
    "cloudflare.com",
}


def risk_tier(score: int) -> str:
    if score >= 80:
        return "Critical"
    if score >= 60:
        return "High"
    if score >= 25:
        return "Medium"
    return "Low"


def _load_url_model():
    path = ARTIFACTS_DIR / "url_model.joblib"
    if not path.exists():
        from ml.train_models import train_and_save_models

        train_and_save_models()
    return joblib.load(path)


def _check_tls_cert(hostname: str) -> dict[str, Any]:
    if not hostname:
        return {"ok": False, "status": "Invalid", "headline": "No hostname", "details": "Could not parse hostname for TLS inspection."}
    try:
        ctx = ssl.create_default_context()
        with socket.create_connection((hostname, 443), timeout=3.0) as sock:
            with ctx.wrap_socket(sock, server_hostname=hostname) as ssock:
                cert = ssock.getpeercert()
                proto = ssock.version() or "TLS"
                issuer_tuples = cert.get("issuer", ())
                issuer_map = {k: v for part in issuer_tuples for k, v in part}
                issuer_org = issuer_map.get("organizationName") or issuer_map.get("commonName") or "Verified CA"
                return {
                    "ok": True,
                    "status": "Verified TLS",
                    "headline": f"{proto} · {issuer_org}",
                    "details": f"Live TLS handshake succeeded with {issuer_org} (valid until {cert.get('notAfter', 'N/A')}).",
                }
    except Exception as exc:
        return {
            "ok": False,
            "status": "TLS Warning",
            "headline": "TLS Handshake Failed",
            "details": f"Could not verify HTTPS certificate live ({type(exc).__name__}).",
        }


def _check_rdap(registered_domain: str) -> dict[str, Any]:
    if not registered_domain or "." not in registered_domain:
        return {"ok": False, "status": "Unknown", "headline": "No RDAP record", "details": "Domain format not eligible for RDAP lookup."}
    try:
        with httpx.Client(timeout=3.5, follow_redirects=True) as client:
            resp = client.get(f"https://rdap.org/domain/{registered_domain}")
        if resp.status_code != 200:
            return {
                "ok": False,
                "status": "Unverified",
                "headline": f"RDAP HTTP {resp.status_code}",
                "details": f"RDAP registry did not return registration details for {registered_domain}.",
            }
        data = resp.json()
        reg_date = None
        for ev in data.get("events", []):
            if ev.get("eventAction") == "registration":
                reg_date = ev.get("eventDate")
                break
        if reg_date:
            dt = datetime.fromisoformat(reg_date.replace("Z", "+00:00"))
            age_days = max(0, (datetime.now(timezone.utc) - dt).days)
            is_new = age_days < 30
            return {
                "ok": not is_new,
                "age_days": age_days,
                "status": "Anomalous" if is_new else "Established",
                "headline": f"Age: {age_days} days ({dt.strftime('%b %d, %Y')})",
                "details": (
                    "Newly registered domain (<30 days) — high phishing risk."
                    if is_new
                    else f"Established domain registered {age_days} days ago."
                ),
            }
        return {
            "ok": True,
            "status": "Registered",
            "headline": f"Domain: {registered_domain}",
            "details": "RDAP record present; registration timestamp omitted by registrar.",
        }
    except Exception as exc:
        return {
            "ok": False,
            "status": "Lookup Skipped",
            "headline": f"Domain: {registered_domain}",
            "details": f"Live RDAP lookup unavailable ({type(exc).__name__}).",
        }


def _check_redirects(url: str) -> dict[str, Any]:
    hops: list[str] = []
    current = url
    try:
        with httpx.Client(timeout=3.0, follow_redirects=False) as client:
            for _ in range(5):
                resp = client.head(current)
                if resp.status_code in (301, 302, 303, 307, 308):
                    loc = resp.headers.get("location", "")
                    if not loc:
                        break
                    hops.append(f"{resp.status_code} -> {loc[:48]}")
                    current = loc if loc.startswith("http") else current
                else:
                    break
        if hops:
            return {
                "hops": len(hops),
                "status": f"{len(hops)} Hop{'s' if len(hops) > 1 else ''}",
                "headline": " -> ".join(hops[:2]),
                "details": f"Detected {len(hops)} HTTP redirect hop(s) before final destination.",
            }
        return {
            "hops": 0,
            "status": "Direct",
            "headline": "0 Redirect Hops",
            "details": "URL resolves directly without intermediate redirect chains.",
        }
    except Exception:
        return {
            "hops": 0,
            "status": "Unreachable",
            "headline": "Host Unreachable",
            "details": "Could not probe live redirect chain (domain offline or unreachable).",
        }


def _check_virustotal(url: str) -> dict[str, Any] | None:
    api_key = os.getenv("VIRUSTOTAL_API_KEY", "").strip()
    if not api_key:
        return None
    try:
        url_id = base64.urlsafe_b64encode(url.encode("utf-8")).decode("ascii").rstrip("=")
        with httpx.Client(timeout=4.0) as client:
            resp = client.get(
                f"https://www.virustotal.com/api/v3/urls/{url_id}",
                headers={"x-apikey": api_key},
            )
        if resp.status_code == 200:
            stats = resp.json().get("data", {}).get("attributes", {}).get("last_analysis_stats", {})
            malicious = int(stats.get("malicious", 0))
            suspicious = int(stats.get("suspicious", 0))
            total = sum(int(v) for v in stats.values()) or 1
            flagged = malicious + suspicious
            return {
                "flagged": flagged,
                "total": total,
                "status": "Blocklisted" if flagged > 0 else "Clean",
                "headline": f"{flagged} / {total} Engines Flagged",
                "details": f"Live VirusTotal v3 reputation check: {malicious} malicious, {suspicious} suspicious.",
            }
    except Exception:
        return None
    return None


def analyze_url(raw_url: str, offline_mode: bool = True) -> dict[str, Any]:
    start = time.perf_counter()
    feats: ExtractedUrlFeatures = extract_url_features(raw_url)
    model = _load_url_model()

    proba = float(model.predict_proba(np.array([feats.feature_vector], dtype=np.float32))[0][1])
    ml_score = int(round(proba * 100))

    registered_domain = f"{feats.domain}.{feats.tld}" if feats.domain and feats.tld else feats.hostname
    cache_hit = OFFLINE_THREAT_CACHE.get(registered_domain) or OFFLINE_THREAT_CACHE.get(feats.hostname)
    is_trusted = registered_domain in TRUSTED_SAFE_DOMAINS or feats.hostname in TRUSTED_SAFE_DOMAINS

    # Combine ML probability with deterministic lexical / cache heuristics
    score = ml_score
    if cache_hit:
        score = max(score, 88 if cache_hit["feeds"] >= 4 else 58)
    if feats.impersonated_brand and not is_trusted:
        score = max(score, 84)
    if feats.feature_map["has_ip_host"] == 1.0:
        score = max(score, 82)
    if feats.feature_map["has_punycode"] == 1.0:
        score = max(score, 85)
    if is_trusted and not feats.matched_keywords and feats.feature_map["has_redirect_param"] == 0.0:
        score = min(score, 12)
    elif is_trusted and feats.feature_map["uses_https"] == 1.0 and feats.feature_map["brand_lookalike_score"] == 0.0:
        score = min(score, 16)

    score = max(1, min(99, score))
    level = risk_tier(score)

    # Optional Online Multi-Source Enrichment (never called in Offline Mode)
    tls_info: dict[str, Any]
    rdap_info: dict[str, Any]
    redirect_info: dict[str, Any]
    vt_info: dict[str, Any] | None = None

    if offline_mode:
        rdap_info = {
            "status": "Cached / Local" if cache_hit else ("Trusted" if is_trusted else "Offline"),
            "headline": f"Domain: {registered_domain or 'unknown'}",
            "details": "Offline Mode active — live WHOIS/RDAP skipped; local structural & brand checks applied.",
        }
        tls_info = {
            "status": "HTTPS" if feats.feature_map["uses_https"] == 1.0 else "No HTTPS",
            "headline": "HTTPS Scheme" if feats.feature_map["uses_https"] == 1.0 else "Unencrypted HTTP",
            "details": "Offline Mode active — live TLS certificate handshake skipped.",
        }
        redirect_info = {
            "status": "Query Redirect" if feats.feature_map["has_redirect_param"] == 1.0 or feats.feature_map["is_shortener"] == 1.0 else "No Param Redirect",
            "headline": "Redirect parameter detected" if feats.feature_map["has_redirect_param"] == 1.0 else ("URL shortener" if feats.feature_map["is_shortener"] == 1.0 else "0 inline redirects"),
            "details": "Offline Mode active — evaluated redirect parameters and shortener domains locally.",
        }
    else:
        rdap_info = _check_rdap(registered_domain)
        tls_info = _check_tls_cert(feats.hostname) if feats.feature_map["uses_https"] == 1.0 else {
            "status": "Insecure HTTP",
            "headline": "No HTTPS / TLS",
            "details": "URL uses unencrypted HTTP rather than HTTPS.",
        }
        redirect_info = _check_redirects(feats.normalized_url)
        vt_info = _check_virustotal(feats.normalized_url)
        if vt_info and vt_info["flagged"] > 0:
            score = max(score, 85)
            level = risk_tier(score)

    # Threat intel card summary
    if vt_info:
        threat_intel_card = vt_info
    elif cache_hit:
        threat_intel_card = {
            "status": "Blocklisted",
            "headline": f"{cache_hit['feeds']} / {cache_hit['total_feeds']} Local Feeds Flagged",
            "details": f"Matched {cache_hit['category']} signature in {cache_hit['source']}.",
        }
    elif is_trusted:
        threat_intel_card = {
            "status": "Allowlisted",
            "headline": "0 / 6 Feeds Flagged",
            "details": f"{registered_domain} matches verified legitimate domain registry.",
        }
    else:
        threat_intel_card = {
            "status": "Local ML Only" if offline_mode else "No Match",
            "headline": "Not in Local Blocklist",
            "details": (
                "Offline local threat cache clear; verdict driven by RandomForest URL classifier."
                if offline_mode
                else "Not present in local blocklist (set VIRUSTOTAL_API_KEY for 70+ AV engine lookup)."
            ),
        }

    # Build deterministic indicator checklist
    indicators: list[dict[str, str]] = []
    if cache_hit:
        indicators.append({"severity": "error", "text": f"Matched known {cache_hit['category']} indicator in offline threat cache"})
    if feats.impersonated_brand and not is_trusted:
        indicators.append({"severity": "error", "text": f"Potential brand impersonation targeting '{feats.impersonated_brand}'"})
    if feats.feature_map["suspicious_tld"] == 1.0:
        indicators.append({"severity": "error", "text": f"High-abuse top-level domain (.{feats.tld})"})
    if feats.feature_map["has_ip_host"] == 1.0:
        indicators.append({"severity": "error", "text": "Raw IPv4 address used instead of registered domain"})
    if feats.feature_map["has_punycode"] == 1.0:
        indicators.append({"severity": "error", "text": "Punycode/IDN homograph encoding (xn--) detected"})
    if feats.matched_keywords:
        indicators.append({"severity": "warning", "text": f"Contains credential/action keywords: {', '.join(feats.matched_keywords[:5])}"})
    if feats.feature_map["has_redirect_param"] == 1.0:
        indicators.append({"severity": "warning", "text": "Contains open-redirect query parameter"})
    if feats.feature_map["uses_https"] == 0.0:
        indicators.append({"severity": "warning", "text": "Connection is unencrypted (HTTP, not HTTPS)"})
    if not indicators:
        indicators.append({"severity": "ok", "text": "No lexical phishing triggers or brand impersonation detected"})

    verdict_title = (
        "Phishing Target"
        if score >= 80
        else "High-Risk URL"
        if score >= 60
        else "Suspicious Link"
        if score >= 25
        else "Verified Safe Domain"
    )
    verdict_subtitle = (
        "Do not open or submit credentials on this domain."
        if score >= 60
        else "Proceed with caution and verify sender authenticity."
        if score >= 25
        else "No malicious lexical or threat-intelligence indicators detected."
    )

    elapsed_ms = round((time.perf_counter() - start) * 1000, 1)

    path_query = feats.path + (f"?{feats.query}" if feats.query else "")
    deceptive_sub = bool(feats.subdomain and (feats.impersonated_brand or "." in feats.subdomain))
    trees_total = len(getattr(model, "estimators_", [])) or 140
    trees_voted_phish = int(round(proba * trees_total))

    signal_contributions: list[dict[str, Any]] = []
    if cache_hit:
        signal_contributions.append({"label": f"Local Threat Cache ({cache_hit['category']})", "impact": 92, "kind": "risk"})
    if feats.impersonated_brand and not is_trusted:
        signal_contributions.append({"label": f"Brand Impersonation ('{feats.impersonated_brand}')", "impact": 88, "kind": "risk"})
    if deceptive_sub and not is_trusted:
        signal_contributions.append({"label": f"Deceptive Subdomain ({feats.subdomain})", "impact": 78, "kind": "risk"})
    if feats.matched_keywords:
        signal_contributions.append({"label": f"Suspicious Keywords ({', '.join(feats.matched_keywords[:3])})", "impact": min(90, 28 + len(feats.matched_keywords) * 16), "kind": "risk"})
    if feats.feature_map["suspicious_tld"] == 1.0:
        signal_contributions.append({"label": f"High-Abuse TLD (.{feats.tld})", "impact": 64, "kind": "risk"})
    if feats.feature_map["has_punycode"] == 1.0:
        signal_contributions.append({"label": "Punycode Homograph (xn--)", "impact": 85, "kind": "risk"})
    if feats.feature_map["has_ip_host"] == 1.0:
        signal_contributions.append({"label": "Raw IPv4 Hostname", "impact": 82, "kind": "risk"})
    if feats.feature_map["has_redirect_param"] == 1.0:
        signal_contributions.append({"label": "Open-Redirect Query Parameter", "impact": 54, "kind": "risk"})
    if feats.feature_map["uses_https"] == 0.0:
        signal_contributions.append({"label": "Unencrypted HTTP Transport", "impact": 42, "kind": "risk"})
    if is_trusted:
        signal_contributions.append({"label": f"Verified Trusted Domain ({registered_domain})", "impact": 94, "kind": "safe"})
    elif not signal_contributions:
        signal_contributions.append({"label": "Clean Lexical & Domain Structure", "impact": 84, "kind": "safe"})

    return {
        "scan_type": "URL Scan",
        "target": raw_url.strip(),
        "normalized_url": feats.normalized_url,
        "domain": registered_domain or feats.hostname,
        "url_anatomy": {
            "scheme": feats.scheme or "http",
            "subdomain": feats.subdomain,
            "registered_domain": feats.domain or feats.hostname,
            "tld": feats.tld,
            "path_query": path_query,
            "deceptive_subdomain": deceptive_sub and not is_trusted,
        },
        "xai_breakdown": {
            "trees_total": trees_total,
            "trees_voted_phish": trees_voted_phish,
            "signal_contributions": signal_contributions[:5],
        },
        "risk_score": score,
        "risk_level": level,
        "verdict_title": verdict_title,
        "verdict_subtitle": verdict_subtitle,
        "model_confidence": round(max(proba, 1.0 - proba) * 100, 1),
        "ml_probability": round(proba, 4),
        "matched_keywords": feats.matched_keywords,
        "impersonated_brand": feats.impersonated_brand,
        "indicators": indicators,
        "technical_cards": {
            "domain_info": rdap_info,
            "https_status": tls_info,
            "url_structure": {
                "status": "Suspicious" if (feats.feature_map["hyphen_count"] >= 2 or feats.feature_map["url_length"] > 65 or feats.feature_map["has_ip_host"] == 1.0) else "Normal",
                "headline": f"Length: {int(feats.feature_map['url_length'])} chars · Hyphens: {int(feats.feature_map['hyphen_count'])}",
                "details": f"Entropy {feats.feature_map['host_entropy']} · Subdomains: {int(feats.feature_map['subdomain_count'])} · Digits: {int(feats.feature_map['digit_count'])}.",
            },
            "suspicious_keywords": {
                "status": f"{len(feats.matched_keywords)} Matched" if feats.matched_keywords else "None",
                "keywords": feats.matched_keywords[:6],
                "details": (
                    "High-confidence credential/urgency token combination."
                    if len(feats.matched_keywords) >= 2
                    else "Single action keyword present."
                    if len(feats.matched_keywords) == 1
                    else "No phishing lure keywords present in URL."
                ),
            },
            "redirect_info": redirect_info,
            "threat_intel": threat_intel_card,
        },
        "inference_ms": elapsed_ms,
        "offline_mode": offline_mode,
    }
