"""On-device NLP phishing message classifier with token-level explainability & PII masking."""

from __future__ import annotations

import re
import time
from pathlib import Path
from typing import Any

import joblib

from app.services.pii_redactor import redact_pii
from app.services.url_analyzer import analyze_url, risk_tier

ARTIFACTS_DIR = Path(__file__).resolve().parents[2] / "ml" / "artifacts"

URL_IN_TEXT_RE = re.compile(r"https?://[^\s<>\"']+|(?:[a-zA-Z0-9-]+\.)+(?:com|net|org|in|info|xyz|top|club|co|site|online|icu|tk|ml|ga)(?:/[^\s<>\"']*)?", re.IGNORECASE)

TRIGGER_RULES: list[tuple[re.Pattern[str], str, str, str]] = [
    (
        re.compile(r"\b(urgent(?:\s+action\s+required)?|immediately|within\s+\d+\s*(?:hours?|minutes?|hrs?|mins?)|suspended|blocked|terminated|disconnected|final\s+reminder|expired|expires\s+tonight)\b", re.IGNORECASE),
        "Artificial Urgency",
        "Time-pressure language designed to bypass careful verification.",
        "schedule",
    ),
    (
        re.compile(r"\b(payroll|direct\s+deposit|kyc|upi|bank(?:ing)?|debit\s+card|credit\s+card|tax\s+refund|overdue\s+invoice|unpaid\s+invoice|settlement|cashback|reward\s+points|otp|pin|aadhaar|pan)\b", re.IGNORECASE),
        "Financial / Credential Lure",
        "Targets sensitive banking, UPI, KYC, or payroll details.",
        "account_balance",
    ),
    (
        re.compile(r"\b(verify\s+your\s+account|click\s+here|update\s+now|confirm\s+your|unlock\s+your|claim\s+now|redeem|rotate\s+credentials|share\s+otp)\b", re.IGNORECASE),
        "Action / Credential Harvest Prompt",
        "Directs the recipient to take immediate off-platform action.",
        "phishing",
    ),
    (
        re.compile(r"\b(parcel|customs\s+fee|redelivery|courier|fedex|dhl)\b", re.IGNORECASE),
        "Delivery Smishing Pattern",
        "Impersonates courier delivery or customs fee alerts.",
        "local_shipping",
    ),
]


def _load_message_model():
    path = ARTIFACTS_DIR / "message_model.joblib"
    if not path.exists():
        from ml.train_models import train_and_save_models

        train_and_save_models()
    return joblib.load(path)


def _extract_token_attributions(model, text: str, top_k: int = 8) -> list[dict[str, Any]]:
    """Compute exact per-feature log-odds contributions from the local TF-IDF + LogisticRegression model."""
    vec = model.named_steps["tfidf"]
    clf = model.named_steps["clf"]
    x = vec.transform([text])
    feature_names = vec.get_feature_names_out()
    coefs = clf.coef_[0]

    indices = x.nonzero()[1]
    contributions: list[tuple[str, float]] = []
    for idx in indices:
        weight = float(x[0, idx] * coefs[idx])
        if weight > 0.05:
            contributions.append((str(feature_names[idx]), round(weight, 3)))

    contributions.sort(key=lambda item: item[1], reverse=True)
    return [{"token": tok, "weight": w} for tok, w in contributions[:top_k]]


def _build_highlight_segments(text: str, extra_tokens: list[str]) -> tuple[list[dict[str, str]], int]:
    """Split message into safe renderable segments highlighting URLs and trigger phrases."""
    spans: list[tuple[int, int, str]] = []

    for m in URL_IN_TEXT_RE.finditer(text):
        spans.append((m.start(), m.end(), "url"))

    for pattern, _, _, _ in TRIGGER_RULES:
        for m in pattern.finditer(text):
            spans.append((m.start(), m.end(), "keyword"))

    # Add top ML tokens if not already covered
    for tok in extra_tokens[:5]:
        if len(tok) < 4 or " " in tok:
            continue
        for m in re.finditer(rf"\b{re.escape(tok)}\b", text, re.IGNORECASE):
            spans.append((m.start(), m.end(), "keyword"))

    # Merge/resolve overlapping spans preferring 'url' over 'keyword'
    spans.sort(key=lambda s: (s[0], -(s[1] - s[0])))
    filtered: list[tuple[int, int, str]] = []
    for start, end, kind in spans:
        if not filtered or start >= filtered[-1][1]:
            filtered.append((start, end, kind))
        elif kind == "url" and filtered[-1][2] != "url":
            filtered[-1] = (start, end, kind)

    segments: list[dict[str, str]] = []
    cursor = 0
    trigger_count = 0
    for start, end, kind in filtered:
        if start > cursor:
            segments.append({"text": text[cursor:start], "kind": "normal"})
        segments.append({"text": text[start:end], "kind": kind})
        trigger_count += 1
        cursor = end
    if cursor < len(text):
        segments.append({"text": text[cursor:], "kind": "normal"})

    return segments, trigger_count


def analyze_message(text: str, offline_mode: bool = True) -> dict[str, Any]:
    start = time.perf_counter()
    cleaned = text.strip()
    model = _load_message_model()

    proba = float(model.predict_proba([cleaned])[0][1])
    ml_score = int(round(proba * 100))

    # Redact PII locally before anything could leave the device
    redaction = redact_pii(cleaned)

    # Extract embedded URLs and scan each one locally/hybrid
    embedded_raw_urls = list(dict.fromkeys(m.group(0) for m in URL_IN_TEXT_RE.finditer(cleaned)))
    embedded_url_reports = [analyze_url(u, offline_mode=offline_mode) for u in embedded_raw_urls[:3]]
    max_url_score = max((r["risk_score"] for r in embedded_url_reports), default=0)

    # Trigger indicators
    detected_indicators: list[dict[str, str]] = []
    matched_rule_names: set[str] = set()
    for pattern, title, desc, icon in TRIGGER_RULES:
        if pattern.search(cleaned):
            matched_rule_names.add(title)
            detected_indicators.append({
                "title": title,
                "description": desc,
                "icon": icon,
                "severity": "error" if "Urgency" in title or "Financial" in title else "warning",
            })

    if embedded_url_reports:
        malicious_links = [r for r in embedded_url_reports if r["risk_score"] >= 60]
        if malicious_links:
            detected_indicators.append({
                "title": "Unverified External Domain",
                "description": f"Embedded link ({malicious_links[0]['domain']}) flagged with risk score {malicious_links[0]['risk_score']}/100.",
                "icon": "link_off",
                "severity": "error",
            })

    # Combine NLP probability + embedded URL score + deterministic urgency/lure rules
    score = ml_score
    if max_url_score >= 70:
        score = max(score, int(round(0.45 * ml_score + 0.55 * max_url_score)))
    if len(matched_rule_names) >= 2:
        score = max(score, 78)
    if len(matched_rule_names) == 0 and max_url_score < 25 and ml_score < 55:
        score = min(score, 22)

    score = max(1, min(99, score))
    level = risk_tier(score)

    # Classification label
    if score < 25:
        classification = "Benign Notification"
        classification_sub = "No significant social-engineering cues detected"
    elif "Delivery Smishing Pattern" in matched_rule_names:
        classification = "Delivery Smishing"
        classification_sub = "Courier / customs fee lure pattern detected"
    elif "Financial / Credential Lure" in matched_rule_names and re.search(r"\b(upi|kyc|otp|sbi|hdfc|icici|paytm|phonepe|bank)\b", cleaned, re.IGNORECASE):
        classification = "Financial / UPI Scam"
        classification_sub = "High-confidence banking or KYC impersonation attempt"
    elif score >= 60:
        classification = "Credential Phishing"
        classification_sub = "High-confidence social engineering attempt"
    else:
        classification = "Suspicious Solicitation"
        classification_sub = "Contains mild urgency or unverified action cues"

    attributions = _extract_token_attributions(model, cleaned)
    segments, trigger_count = _build_highlight_segments(cleaned, [a["token"] for a in attributions])

    if not detected_indicators:
        detected_indicators.append({
            "title": "No Social-Engineering Cues",
            "description": "Message tone and links match normal informational communication.",
            "icon": "verified_user",
            "severity": "ok",
        })

    elapsed_ms = round((time.perf_counter() - start) * 1000, 1)

    return {
        "scan_type": "Message Scan",
        "target": cleaned,
        "classification": classification,
        "classification_subtitle": classification_sub,
        "risk_score": score,
        "risk_level": level,
        "model_confidence": round(max(proba, 1.0 - proba) * 100, 1),
        "ml_probability": round(proba, 4),
        "embedded_links": {
            "count": len(embedded_url_reports),
            "malicious_count": sum(1 for r in embedded_url_reports if r["risk_score"] >= 60),
            "items": [
                {
                    "url": r["target"],
                    "domain": r["domain"],
                    "risk_score": r["risk_score"],
                    "risk_level": r["risk_level"],
                }
                for r in embedded_url_reports
            ],
        },
        "highlighted_segments": segments,
        "trigger_count": trigger_count,
        "token_attributions": attributions,
        "indicators": detected_indicators,
        "privacy_redaction": {
            "sanitized_text": redaction.sanitized_text,
            "redactions": redaction.redactions,
            "total_redacted": redaction.total_redacted,
        },
        "inference_ms": elapsed_ms,
        "offline_mode": offline_mode,
    }
