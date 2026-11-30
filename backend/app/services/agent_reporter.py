"""Agentic Threat Explanation & Recommendation Engine.

Runs 100% locally in On-Device Offline Mode using deterministic ML feature
attributions, or runs a privacy-preserved Gemini synthesis agent over
PII-redacted telemetry in Online Hybrid Mode.
"""

from __future__ import annotations

import json
import os
from typing import Any

import httpx


def _offline_url_report(analysis: dict[str, Any]) -> tuple[str, list[str], list[dict[str, str]]]:
    score = analysis["risk_score"]
    domain = analysis["domain"]
    keywords = analysis.get("matched_keywords", [])
    brand = analysis.get("impersonated_brand")

    if score >= 60:
        parts = [f"CyberShield AI's on-device Random Forest classifier scored {domain} at {score}/100 ({analysis['risk_level']} Risk)."]
        if brand:
            parts.append(f"The hostname appears to impersonate '{brand}' using lookalike or deceptive naming.")
        if keywords:
            parts.append(f"It combines high-risk authentication/action tokens ({', '.join(keywords[:4])}).")
        if analysis["technical_cards"]["threat_intel"]["status"] == "Blocklisted":
            parts.append("It also matched a known malicious signature in the local offline threat cache.")
        explanation = " ".join(parts)
        recs = [
            f"Block {domain} at your DNS/browser level and do not enter credentials.",
            "If anyone already opened this link, reset the affected account password and active MFA sessions immediately.",
            "Navigate to official portals only via trusted bookmarks rather than message links.",
        ]
    elif score >= 25:
        explanation = (
            f"CyberShield AI flagged {domain} with a moderate risk score ({score}/100). "
            "While not definitively blocklisted locally, its structure or keywords warrant caution before signing in."
        )
        recs = [
            f"Verify that {domain} belongs to the official organization before entering any data.",
            "Enable Online Hybrid Verification to inspect live RDAP domain age and TLS certificates.",
            "Avoid downloading attachments or approving OAuth prompts from unverified links.",
        ]
    else:
        explanation = (
            f"{domain} scored {score}/100 (Low Risk) on CyberShield AI's on-device lexical and structural classifier. "
            "No phishing keywords, lookalike patterns, or blocklist matches were detected."
        )
        recs = [
            "Ensure HTTPS padlock and exact domain spelling match before entering sensitive credentials.",
            "Keep browser phishing protection and multi-factor authentication enabled.",
        ]

    trace = [
        {"agent": "Lexical & Brand Inspector", "status": "completed", "detail": f"Extracted 20 features locally ({analysis['inference_ms']} ms)"},
        {"agent": "On-Device RandomForest", "status": "completed", "detail": f"ML phishing probability: {round(analysis['ml_probability'] * 100, 1)}%"},
        {"agent": "Offline Cache & Local Explainer", "status": "completed", "detail": "Generated deterministic report with zero network calls"},
    ]
    return explanation, recs, trace


def _offline_message_report(analysis: dict[str, Any]) -> tuple[str, list[str], list[dict[str, str]]]:
    score = analysis["risk_score"]
    cls_name = analysis["classification"]
    tokens = [t["token"] for t in analysis.get("token_attributions", [])[:4]]
    links = analysis["embedded_links"]["items"]

    if score >= 60:
        parts = [f"CyberShield AI's on-device NLP classifier detected a {cls_name.lower()} pattern ({score}/100)."]
        if tokens:
            parts.append(f"Top weighted phishing terms in the local TF-IDF model: {', '.join(tokens)}.")
        if links:
            parts.append(f"The embedded domain ({links[0]['domain']}) was independently scored {links[0]['risk_score']}/100.")
        parts.append("Legitimate banks, HR teams, and couriers never demand urgent credential or OTP verification via unverified links.")
        explanation = " ".join(parts)
        recs = [
            "Delete the message and do not click any embedded link or call unknown numbers.",
            "Report the sender or SMS header to your IT security team or national cybercrime helpline (1930 / cybercrime.gov.in).",
            "Check account, payroll, or parcel status only inside the official app or bookmarked portal.",
        ]
    elif score >= 25:
        explanation = (
            f"The message shows moderate risk ({score}/100) with persuasion or urgency cues. "
            "Confirm the sender's identity out-of-band before acting."
        )
        recs = [
            "Verify the request through an official phone number or known contact.",
            "Do not share OTPs, UPI PINs, or banking details over SMS/WhatsApp.",
        ]
    else:
        explanation = (
            f"CyberShield AI classified this message as {cls_name} ({score}/100). "
            "Language patterns align with routine informational alerts without coercive urgency or malicious links."
        )
        recs = [
            "No immediate threat detected; remain cautious if future replies request passwords or OTPs.",
            "Use official apps rather than replies to manage billing or account preferences.",
        ]

    redacted_count = analysis["privacy_redaction"]["total_redacted"]
    trace = [
        {"agent": "On-Device PII Redactor", "status": "completed", "detail": f"Masked {redacted_count} sensitive identifier(s) locally"},
        {"agent": "TF-IDF + LogisticRegression", "status": "completed", "detail": f"Classified as {cls_name} ({analysis['inference_ms']} ms)"},
        {"agent": "Local Attribution Explainer", "status": "completed", "detail": "Zero cloud transmission — 100% offline"},
    ]
    return explanation, recs, trace


def _call_gemini_synthesizer(prompt: str) -> dict[str, Any] | None:
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key:
        return None
    model = os.getenv("GEMINI_MODEL", "gemini-2.5-flash").strip() or "gemini-2.5-flash"
    endpoint = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"
    payload = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {
            "temperature": 0.2,
            "responseMimeType": "application/json",
        },
    }
    try:
        with httpx.Client(timeout=8.0) as client:
            resp = client.post(endpoint, json=payload)
        if resp.status_code != 200:
            return None
        data = resp.json()
        raw_text = data["candidates"][0]["content"]["parts"][0]["text"]
        parsed = json.loads(raw_text)
        if isinstance(parsed, dict) and isinstance(parsed.get("explanation"), str) and isinstance(parsed.get("recommendations"), list):
            return parsed
    except Exception:
        return None
    return None


def generate_threat_report(analysis: dict[str, Any], offline_mode: bool = True) -> dict[str, Any]:
    scan_type = analysis["scan_type"]
    if scan_type == "URL Scan":
        explanation, recs, trace = _offline_url_report(analysis)
    else:
        explanation, recs, trace = _offline_message_report(analysis)

    engine_mode = "On-Device Offline"

    if not offline_mode:
        if scan_type == "URL Scan":
            prompt = (
                "You are CyberShield AI's Threat Explanation Agent. Summarize the already-computed ML and network telemetry "
                "for a non-technical user in calm, precise language.\n"
                f"Domain: {analysis['domain']}\n"
                f"Risk Score: {analysis['risk_score']}/100 ({analysis['risk_level']})\n"
                f"Keywords: {analysis.get('matched_keywords', [])}\n"
                f"Technical Signals: {json.dumps(analysis['technical_cards'])}\n"
                'Return strict JSON: {"explanation": "2-3 concise sentences", "recommendations": ["action 1", "action 2", "action 3"]}'
            )
        else:
            sanitized = analysis["privacy_redaction"]["sanitized_text"]
            prompt = (
                "You are CyberShield AI's Threat Explanation Agent. Summarize this PII-redacted phishing scan "
                "for a student or everyday user in calm, clear English.\n"
                f"Sanitized Message: {sanitized}\n"
                f"Classification: {analysis['classification']} ({analysis['risk_score']}/100)\n"
                f"Top ML Tokens: {analysis.get('token_attributions', [])}\n"
                f"Embedded Links: {analysis['embedded_links']}\n"
                'Return strict JSON: {"explanation": "2-3 concise sentences", "recommendations": ["action 1", "action 2", "action 3"]}'
            )

        gemini_res = _call_gemini_synthesizer(prompt)
        if gemini_res:
            explanation = gemini_res["explanation"].strip()
            recs = [str(r).strip() for r in gemini_res["recommendations"][:4] if str(r).strip()]
            engine_mode = "Hybrid AI (On-Device ML + Gemini Agent)"
            trace.append({
                "agent": "Gemini Safety Advisor",
                "status": "completed",
                "detail": "Synthesized PII-redacted telemetry into structured plain-English guidance",
            })
        else:
            engine_mode = "Hybrid Local (Live Intel + Offline Explainer)"
            trace.append({
                "agent": "Gemini Safety Advisor",
                "status": "fallback",
                "detail": "GEMINI_API_KEY not set or unreachable — used deterministic local explainer",
            })

    return {
        "explanation": explanation,
        "recommendations": recs,
        "engine_mode": engine_mode,
        "agent_trace": trace,
    }
