"""Automated unit & API integration tests for CyberShield AI."""

from __future__ import annotations

import sys
from pathlib import Path

from fastapi.testclient import TestClient

ROOT_DIR = Path(__file__).resolve().parents[1]
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from app.main import app  # noqa: E402
from app.services.pii_redactor import redact_pii  # noqa: E402


def test_pii_redactor_masks_sensitive_fields():
    sample = "Call +919876543210, email alex@example.com, UPI user@okicici, Aadhaar 2345 6789 0123, OTP is 482910"
    res = redact_pii(sample)
    assert "[REDACTED_PHONE]" in res.sanitized_text
    assert "[REDACTED_EMAIL]" in res.sanitized_text
    assert "[REDACTED_UPI]" in res.sanitized_text
    assert "[REDACTED_AADHAAR]" in res.sanitized_text
    assert "[REDACTED_OTP]" in res.sanitized_text
    assert "482910" not in res.sanitized_text
    assert res.total_redacted >= 5


def test_offline_url_scanner_phish_and_safe():
    with TestClient(app) as client:
        phish = client.post(
            "/api/scan/url",
            json={"url": "https://secure-login-verify.net/auth/session?redirect=billing", "offline_mode": True},
        )
        assert phish.status_code == 200
        data = phish.json()
        assert data["risk_score"] >= 80
        assert data["risk_level"] == "Critical"
        assert data["engine_mode"] == "On-Device Offline"
        assert data["url_anatomy"]["registered_domain"] == "secure-login-verify"
        assert data["xai_breakdown"]["trees_total"] == 140
        assert "id" in data

        safe = client.post(
            "/api/scan/url",
            json={"url": "https://accounts.google.com/signin", "offline_mode": True},
        )
        assert safe.status_code == 200
        safe_data = safe.json()
        assert safe_data["risk_score"] <= 24
        assert safe_data["risk_level"] == "Low"


def test_offline_message_scanner_and_history():
    with TestClient(app) as client:
        phish = client.post(
            "/api/scan/message",
            json={
                "message": "URGENT ACTION REQUIRED: Your corporate payroll direct deposit has been suspended. Click https://secure-login-verify.net/auth within 2 hours.",
                "offline_mode": True,
            },
        )
        assert phish.status_code == 200
        msg_data = phish.json()
        assert msg_data["risk_score"] >= 75
        assert msg_data["embedded_links"]["count"] == 1
        assert msg_data["trigger_count"] >= 2

        safe = client.post(
            "/api/scan/message",
            json={
                "message": "Hi Alex, your monthly workspace invoice #INV-4092 is ready in your billing portal. No action is needed.",
                "offline_mode": True,
            },
        )
        assert safe.status_code == 200
        assert safe.json()["risk_level"] == "Low"

        overview = client.get("/api/overview")
        assert overview.status_code == 200
        assert overview.json()["total_scans"] >= 8

        hist = client.get("/api/history?risk_level=Critical")
        assert hist.status_code == 200
        assert len(hist.json()["items"]) >= 1

        delete_res = client.delete(f"/api/history/{msg_data['id']}")
        assert delete_res.status_code == 200
        assert delete_res.json()["status"] == "deleted"
