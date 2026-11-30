"""Offline-safe URL lexical and structural feature extraction."""

from __future__ import annotations

import ipaddress
import math
import re
from collections import Counter
from dataclasses import dataclass
from urllib.parse import urlparse

import tldextract

# Disable live suffix list fetch so URL extraction works 100% offline.
_EXTRACTOR = tldextract.TLDExtract(suffix_list_urls=())

SUSPICIOUS_TLDS = {
    "xyz",
    "info",
    "top",
    "club",
    "online",
    "site",
    "icu",
    "buzz",
    "tk",
    "ml",
    "ga",
    "cf",
    "gq",
    "work",
    "click",
    "link",
    "vip",
    "co",
    "ru",
    "zip",
}

SUSPICIOUS_KEYWORDS = [
    "login",
    "signin",
    "verify",
    "secure",
    "account",
    "update",
    "confirm",
    "banking",
    "wallet",
    "payroll",
    "kyc",
    "upi",
    "reward",
    "bonus",
    "urgent",
    "suspended",
    "password",
    "auth",
    "session",
    "token",
    "refresh",
    "billing",
    "invoice",
    "parcel",
    "redelivery",
    "support",
    "portal",
    "unlock",
]

SHORTENER_DOMAINS = {
    "bit.ly",
    "tinyurl.com",
    "t.co",
    "goo.gl",
    "ow.ly",
    "is.gd",
    "buff.ly",
    "rebrand.ly",
    "cutt.ly",
    "rb.gy",
}

TRUSTED_BRANDS = [
    "google",
    "microsoft",
    "apple",
    "amazon",
    "paypal",
    "netflix",
    "github",
    "linkedin",
    "facebook",
    "instagram",
    "whatsapp",
    "fedex",
    "dhl",
    "hdfcbank",
    "icicibank",
    "onlinesbi",
    "axisbank",
    "paytm",
    "phonepe",
    "razorpay",
    "stripe",
    "dropbox",
]

URL_FEATURE_NAMES = [
    "url_length",
    "hostname_length",
    "path_length",
    "query_length",
    "dot_count",
    "hyphen_count",
    "digit_count",
    "digit_ratio",
    "special_char_count",
    "subdomain_count",
    "has_ip_host",
    "uses_https",
    "has_at_symbol",
    "has_punycode",
    "is_shortener",
    "suspicious_tld",
    "keyword_hit_count",
    "host_entropy",
    "brand_lookalike_score",
    "has_redirect_param",
]


def _shannon_entropy(value: str) -> float:
    if not value:
        return 0.0
    counts = Counter(value)
    length = len(value)
    return -sum((c / length) * math.log2(c / length) for c in counts.values())


def _levenshtein(a: str, b: str) -> int:
    if a == b:
        return 0
    if not a:
        return len(b)
    if not b:
        return len(a)
    prev = list(range(len(b) + 1))
    for i, ca in enumerate(a, start=1):
        curr = [i]
        for j, cb in enumerate(b, start=1):
            cost = 0 if ca == cb else 1
            curr.append(min(curr[-1] + 1, prev[j] + 1, prev[j - 1] + cost))
        prev = curr
    return prev[-1]


def normalize_url(raw_url: str) -> str:
    cleaned = raw_url.strip()
    if not re.match(r"^[a-zA-Z][a-zA-Z0-9+.-]*://", cleaned):
        cleaned = "http://" + cleaned
    return cleaned


def _detect_brand_impersonation(domain: str, subdomain: str, full_url: str) -> tuple[float, str | None]:
    """Return (score 0..1, matched brand) when a domain mimics or embeds a major brand."""
    # Exact trusted domains are not impersonations
    host_label = domain.lower()
    if host_label in TRUSTED_BRANDS and not subdomain:
        return 0.0, None

    # Normalize common homoglyph/leetspeak tricks
    normalized_host = (
        host_label.replace("0", "o")
        .replace("1", "l")
        .replace("3", "e")
        .replace("5", "s")
        .replace("@", "a")
    )
    sub_norm = (
        subdomain.lower()
        .replace("0", "o")
        .replace("1", "l")
        .replace("3", "e")
        .replace("5", "s")
    )

    for brand in TRUSTED_BRANDS:
        # Brand appears inside a different registered domain (e.g., m365-sso, fedex-parcel, paypal-verify)
        if brand in normalized_host and normalized_host != brand:
            return 1.0, brand
        # Brand appears in subdomain while registered domain is something else
        if brand in sub_norm and normalized_host != brand:
            return 0.9, brand
        # Close typosquatting edit distance (1 or 2 edits)
        if len(brand) >= 5 and 1 <= _levenshtein(normalized_host, brand) <= 2:
            return 0.95, brand
        if brand == "microsoft" and ("m365" in normalized_host or "o365" in normalized_host or "office365" in normalized_host):
            return 0.95, "microsoft"

    # Check path impersonation when host itself looks suspicious
    lowered = full_url.lower()
    for brand in TRUSTED_BRANDS:
        if brand in lowered and normalized_host != brand:
            return 0.65, brand

    return 0.0, None


@dataclass
class ExtractedUrlFeatures:
    normalized_url: str
    scheme: str
    hostname: str
    domain: str
    tld: str
    subdomain: str
    path: str
    query: str
    matched_keywords: list[str]
    impersonated_brand: str | None
    feature_vector: list[float]
    feature_map: dict[str, float]


def extract_url_features(raw_url: str) -> ExtractedUrlFeatures:
    normalized = normalize_url(raw_url)
    parsed = urlparse(normalized)
    ext = _EXTRACTOR(normalized)

    hostname = (parsed.hostname or "").lower()
    domain = ext.domain.lower()
    tld = ext.suffix.lower()
    subdomain = ext.subdomain.lower()
    path = parsed.path or ""
    query = parsed.query or ""

    has_ip = 0.0
    if hostname:
        try:
            ipaddress.ip_address(hostname)
            has_ip = 1.0
        except ValueError:
            has_ip = 0.0

    lowered = normalized.lower()
    matched_keywords = [kw for kw in SUSPICIOUS_KEYWORDS if kw in lowered]

    registered_domain = f"{domain}.{tld}" if domain and tld else hostname
    is_shortener = 1.0 if registered_domain in SHORTENER_DOMAINS or hostname in SHORTENER_DOMAINS else 0.0
    tld_top = tld.split(".")[-1] if tld else ""
    suspicious_tld = 1.0 if tld_top in SUSPICIOUS_TLDS else 0.0

    digit_count = sum(ch.isdigit() for ch in normalized)
    special_count = sum(normalized.count(ch) for ch in ["@", "?", "=", "&", "%", "_", "~"])
    sub_parts = [p for p in subdomain.split(".") if p] if subdomain else []
    brand_score, impersonated_brand = _detect_brand_impersonation(domain, subdomain, normalized)
    has_redirect_param = 1.0 if re.search(r"(?:redirect|next|url|target|return|continue)=", query, re.IGNORECASE) else 0.0

    feature_map = {
        "url_length": float(len(normalized)),
        "hostname_length": float(len(hostname)),
        "path_length": float(len(path)),
        "query_length": float(len(query)),
        "dot_count": float(hostname.count(".")),
        "hyphen_count": float(hostname.count("-")),
        "digit_count": float(digit_count),
        "digit_ratio": round(digit_count / max(len(normalized), 1), 4),
        "special_char_count": float(special_count),
        "subdomain_count": float(len(sub_parts)),
        "has_ip_host": has_ip,
        "uses_https": 1.0 if parsed.scheme.lower() == "https" else 0.0,
        "has_at_symbol": 1.0 if "@" in normalized else 0.0,
        "has_punycode": 1.0 if "xn--" in hostname else 0.0,
        "is_shortener": is_shortener,
        "suspicious_tld": suspicious_tld,
        "keyword_hit_count": float(len(matched_keywords)),
        "host_entropy": round(_shannon_entropy(hostname), 4),
        "brand_lookalike_score": brand_score,
        "has_redirect_param": has_redirect_param,
    }

    vector = [feature_map[name] for name in URL_FEATURE_NAMES]

    return ExtractedUrlFeatures(
        normalized_url=normalized,
        scheme=parsed.scheme.lower(),
        hostname=hostname,
        domain=domain,
        tld=tld,
        subdomain=subdomain,
        path=path,
        query=query,
        matched_keywords=matched_keywords,
        impersonated_brand=impersonated_brand,
        feature_vector=vector,
        feature_map=feature_map,
    )
