"""FastAPI entrypoint for CyberShield AI."""

from __future__ import annotations

import json
import os
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from app.db import (
    delete_scan_by_id,
    get_overview_stats,
    get_scan_by_id,
    get_threat_intel_summary,
    init_db,
    list_history,
    reset_history,
    save_scan,
)
from app.services.agent_reporter import generate_threat_report
from app.services.message_analyzer import analyze_message
from app.services.url_analyzer import analyze_url

load_dotenv(Path(__file__).resolve().parents[2] / ".env")
ARTIFACTS_DIR = Path(__file__).resolve().parents[1] / "ml" / "artifacts"


@asynccontextmanager
async def lifespan(_: FastAPI):
    init_db()
    if not (ARTIFACTS_DIR / "url_model.joblib").exists() or not (ARTIFACTS_DIR / "message_model.joblib").exists():
        from ml.train_models import train_and_save_models

        train_and_save_models()
    yield


app = FastAPI(
    title="CyberShield AI API",
    description="On-Device ML & Hybrid Agentic Cyber Threat Detection System",
    version="4.2.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class UrlScanRequest(BaseModel):
    url: str = Field(..., min_length=3, max_length=2048)
    offline_mode: bool = True


class MessageScanRequest(BaseModel):
    message: str = Field(..., min_length=3, max_length=10000)
    offline_mode: bool = True


@app.get("/api/health")
def health() -> dict[str, Any]:
    meta_path = ARTIFACTS_DIR / "model_metadata.json"
    metadata = json.loads(meta_path.read_text(encoding="utf-8")) if meta_path.exists() else {}
    return {
        "status": "operational",
        "engine_version": metadata.get("engine_version", "v4.2-ondevice"),
        "gemini_configured": bool(os.getenv("GEMINI_API_KEY", "").strip()),
        "virustotal_configured": bool(os.getenv("VIRUSTOTAL_API_KEY", "").strip()),
        "models": metadata,
    }


@app.post("/api/scan/url")
def scan_url(payload: UrlScanRequest) -> dict[str, Any]:
    analysis = analyze_url(payload.url, offline_mode=payload.offline_mode)
    report_meta = generate_threat_report(analysis, offline_mode=payload.offline_mode)
    full_report = {**analysis, **report_meta}
    scan_id = save_scan(full_report)
    full_report["id"] = scan_id
    return full_report


@app.post("/api/scan/message")
def scan_message(payload: MessageScanRequest) -> dict[str, Any]:
    analysis = analyze_message(payload.message, offline_mode=payload.offline_mode)
    report_meta = generate_threat_report(analysis, offline_mode=payload.offline_mode)
    full_report = {**analysis, **report_meta}
    scan_id = save_scan(full_report)
    full_report["id"] = scan_id
    return full_report


@app.get("/api/overview")
def overview() -> dict[str, Any]:
    return get_overview_stats()


@app.get("/api/threat-intel")
def threat_intel() -> dict[str, Any]:
    return get_threat_intel_summary()


@app.get("/api/history")
def history(
    q: str = Query(default=""),
    scan_type: str = Query(default="ALL"),
    risk_level: str = Query(default="ALL"),
    limit: int = Query(default=100, ge=1, le=500),
) -> dict[str, Any]:
    return {"items": list_history(q=q, scan_type=scan_type, risk_level=risk_level, limit=limit)}


@app.get("/api/history/{scan_id}")
def history_detail(scan_id: int) -> dict[str, Any]:
    record = get_scan_by_id(scan_id)
    if not record:
        raise HTTPException(status_code=404, detail="Scan record not found")
    return record


@app.post("/api/history/reset")
def history_reset() -> dict[str, str]:
    reset_history()
    return {"status": "reset"}


@app.delete("/api/history/{scan_id}")
def history_delete(scan_id: int) -> dict[str, str]:
    if not delete_scan_by_id(scan_id):
        raise HTTPException(status_code=404, detail="Scan record not found")
    return {"status": "deleted"}
