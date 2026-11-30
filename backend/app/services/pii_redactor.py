"""On-device PII and credential redactor.

Masks sensitive personal identifiers (emails, phone numbers, card numbers,
Aadhaar/PAN, UPI IDs, OTPs, and API tokens) locally before any optional
cloud AI call is made.
"""

from __future__ import annotations

import re
from dataclasses import dataclass, field


def _luhn_valid(digits: str) -> bool:
    if not digits.isdigit() or not (13 <= len(digits) <= 19):
        return False
    total = 0
    reverse = digits[::-1]
    for idx, ch in enumerate(reverse):
        n = int(ch)
        if idx % 2 == 1:
            n *= 2
            if n > 9:
                n -= 9
        total += n
    return total % 10 == 0


@dataclass
class RedactionResult:
    sanitized_text: str
    redactions: list[dict[str, str | int]] = field(default_factory=list)

    @property
    def total_redacted(self) -> int:
        return sum(int(item["count"]) for item in self.redactions)


_EMAIL_RE = re.compile(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b")
_PAN_RE = re.compile(r"\b[A-Z]{5}[0-9]{4}[A-Z]\b")
_AADHAAR_RE = re.compile(r"(?<![+\d])[2-9][0-9]{3}[\s-]?[0-9]{4}[\s-]?[0-9]{4}(?!\d)")
_PHONE_RE = re.compile(r"(?<!\d)(?:\+91[\s-]?|0)?[6-9][0-9]{9}(?!\d)|\+\d{1,3}[\s-]?\(?\d{2,4}\)?[\s-]?\d{3,4}[\s-]?\d{4}")
_CARD_RE = re.compile(r"\b(?:\d[ -]*?){13,19}\b")
_UPI_RE = re.compile(r"\b[a-zA-Z0-9._-]{2,}@(?:okicici|okaxis|oksbi|okhdfcbank|ybl|ibl|axl|paytm|upi|apl|waicici)\b", re.IGNORECASE)
_OTP_RE = re.compile(r"(?i)(?:otp|pin|verification\s*code|passcode)\s*(?:is|:|=)?\s*(\d{4,8})\b")
_SECRET_RE = re.compile(r"\b(?:sk-[A-Za-z0-9]{16,}|AIza[0-9A-Za-z_-]{20,}|ghp_[A-Za-z0-9]{20,}|Bearer\s+[A-Za-z0-9._-]{16,})\b")


def redact_pii(text: str) -> RedactionResult:
    """Redact sensitive PII from text locally while preserving phishing structure."""
    if not text:
        return RedactionResult(sanitized_text="", redactions=[])

    sanitized = text
    counts: dict[str, int] = {}

    def _sub(pattern: re.Pattern[str], label: str, replacement: str) -> None:
        nonlocal sanitized
        sanitized, n = pattern.subn(replacement, sanitized)
        if n > 0:
            counts[label] = counts.get(label, 0) + n

    # Secrets and tokens first
    _sub(_SECRET_RE, "API_SECRET", "[REDACTED_SECRET]")
    # UPI IDs before generic emails so UPI handles are tagged accurately
    _sub(_UPI_RE, "UPI_ID", "[REDACTED_UPI]")
    _sub(_EMAIL_RE, "EMAIL", "[REDACTED_EMAIL]")
    _sub(_PAN_RE, "PAN_ID", "[REDACTED_PAN]")

    # Credit/debit cards validated with Luhn
    def _card_repl(match: re.Match[str]) -> str:
        raw = match.group(0)
        digits = re.sub(r"\D", "", raw)
        if _luhn_valid(digits):
            counts["PAYMENT_CARD"] = counts.get("PAYMENT_CARD", 0) + 1
            return "[REDACTED_CARD]"
        return raw

    sanitized = _CARD_RE.sub(_card_repl, sanitized)

    # Phone numbers (before Aadhaar so +91xxxxxxxxxx 12-digit strings match as PHONE)
    _sub(_PHONE_RE, "PHONE", "[REDACTED_PHONE]")
    # Aadhaar-like 12-digit numbers
    _sub(_AADHAAR_RE, "AADHAAR_ID", "[REDACTED_AADHAAR]")

    # OTP codes (preserve surrounding label like 'OTP is [REDACTED_OTP]')
    def _otp_repl(match: re.Match[str]) -> str:
        counts["OTP_CODE"] = counts.get("OTP_CODE", 0) + 1
        full = match.group(0)
        code = match.group(1)
        return full.replace(code, "[REDACTED_OTP]")

    sanitized = _OTP_RE.sub(_otp_repl, sanitized)

    redactions = [{"type": k, "count": v} for k, v in counts.items()]
    return RedactionResult(sanitized_text=sanitized, redactions=redactions)
