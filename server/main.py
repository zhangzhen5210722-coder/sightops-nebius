"""
SightOps Backend — Designed for Nebius AI Cloud (VM / GPU Instance / Serverless Container)
Orchestrates:
  1) NVIDIA Nemotron 3.5 Super VL (Visual Architecture & Incident Dashboard Parser)
  2) Tavily Search API (Live CVE / Pricing / Cloud Docs Grounding)
  3) Nebius Token Factory Direct API (IaC Patch & Incident Runbook Synthesis)
  4) Cryptographic SHA-256 Audit Receipt Generation
"""

from __future__ import annotations

import hashlib
import json
import os
import platform
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from nebius_clients import (
    NEBIUS_DIRECT_BASE,
    NEBIUS_MODEL,
    NVIDIA_VL_BASE,
    NVIDIA_VL_MODEL,
    call_nebius_token_factory,
    call_nemotron_vision,
    call_tavily_grounding,
)

load_dotenv()

ROOT_DIR = Path(__file__).resolve().parent.parent

app = FastAPI(
    title="SightOps — Nebius AI Cloud Multimodal Architecture & Incident Auditor",
    version="0.9.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


class AuditRequest(BaseModel):
    image_data_url: str = Field(..., description="Base64 PNG/JPEG data URL of diagram or dashboard")
    context_notes: str = Field(default="", description="Optional SRE/architect context notes")
    iac_snippet: str = Field(default="", description="Optional Terraform / Docker Compose / K8s YAML")
    # Optional per-session override keys (never logged or stored on disk)
    nebius_api_key: str | None = None
    nvidia_api_key: str | None = None
    tavily_api_key: str | None = None
    nebius_model: str | None = None
    nvidia_model: str | None = None


@app.get("/api/health")
async def health() -> dict[str, Any]:
    return {
        "status": "ok",
        "service": "sightops-nebius-backend",
        "cloud_region": os.getenv("NEBIUS_CLOUD_REGION", "eu-north1"),
        "runtime_host": platform.node(),
        "configured_providers": {
            "nebius_token_factory_direct": bool(os.getenv("NEBIUS_API_KEY")),
            "nvidia_nemotron_3_5_super_vl": bool(os.getenv("NVIDIA_API_KEY")),
            "tavily_search": bool(os.getenv("TAVILY_API_KEY")),
        },
        "endpoints": {
            "nebius_token_factory": NEBIUS_DIRECT_BASE,
            "nebius_model": NEBIUS_MODEL,
            "nvidia_vl": NVIDIA_VL_BASE,
            "nvidia_vl_model": NVIDIA_VL_MODEL,
        },
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


@app.post("/api/audit")
async def run_multimodal_audit(req: AuditRequest) -> dict[str, Any]:
    nebius_key = (req.nebius_api_key or os.getenv("NEBIUS_API_KEY") or "").strip()
    nvidia_key = (req.nvidia_api_key or os.getenv("NVIDIA_API_KEY") or "").strip()
    tavily_key = (req.tavily_api_key or os.getenv("TAVILY_API_KEY") or "").strip()

    if not req.image_data_url.startswith("data:image/"):
        raise HTTPException(
            status_code=400,
            detail="image_data_url must be a valid base64 data:image/... URI.",
        )

    if not nvidia_key and not nebius_key:
        raise HTTPException(
            status_code=400,
            detail=(
                "No live API keys configured. Set NEBIUS_API_KEY / NVIDIA_API_KEY / TAVILY_API_KEY "
                "in .env on your Nebius AI Cloud host (or supply session keys in the UI), or use "
                "Local Verification Mode in the browser."
            ),
        )

    pipeline_trace: list[dict[str, Any]] = []

    # Stage 1: Vision-Language Analysis via NVIDIA Nemotron 3.5 Super VL
    vision_res: dict[str, Any]
    if nvidia_key:
        vision_res = await call_nemotron_vision(
            image_data_url=req.image_data_url,
            context_notes=req.context_notes,
            iac_snippet=req.iac_snippet,
            api_key=nvidia_key,
            model=(req.nvidia_model or NVIDIA_VL_MODEL),
        )
        pipeline_trace.append(
            {
                "stage": "1_vision_parse",
                "provider": vision_res["provider"],
                "model": vision_res["model"],
                "latency_ms": vision_res["latency_ms"],
                "status": "live_ok",
            }
        )
    else:
        # Fallback to Nebius Token Factory vision-capable call if only Nebius key is present
        vision_res = await call_nemotron_vision(
            image_data_url=req.image_data_url,
            context_notes=req.context_notes,
            iac_snippet=req.iac_snippet,
            api_key=nebius_key,
            base_url=NEBIUS_DIRECT_BASE,
            model=(req.nebius_model or NEBIUS_MODEL),
        )
        vision_res["provider"] = "Nebius Token Factory (Direct Multimodal Fallback)"
        pipeline_trace.append(
            {
                "stage": "1_vision_parse",
                "provider": vision_res["provider"],
                "model": vision_res["model"],
                "latency_ms": vision_res["latency_ms"],
                "status": "live_ok",
            }
        )

    vision_data = vision_res["data"]

    # Stage 2: Live Web Grounding via Tavily API
    tavily_res: dict[str, Any] = {"citations": [], "queries": [], "latency_ms": 0}
    if tavily_key:
        queries = vision_data.get("search_queries") or [
            "cloud architecture single point of failure remediation best practices"
        ]
        tavily_res = await call_tavily_grounding(queries=queries, api_key=tavily_key)
        pipeline_trace.append(
            {
                "stage": "2_tavily_grounding",
                "provider": tavily_res["provider"],
                "queries": len(tavily_res["queries"]),
                "citations": len(tavily_res["citations"]),
                "latency_ms": tavily_res["latency_ms"],
                "status": "live_ok",
            }
        )
    else:
        pipeline_trace.append(
            {
                "stage": "2_tavily_grounding",
                "provider": "Tavily API (not configured)",
                "status": "skipped",
            }
        )

    # Stage 3: Direct Nebius Token Factory IaC & Runbook Synthesis
    if nebius_key:
        synth_res = await call_nebius_token_factory(
            vision_output=vision_data,
            tavily_citations=tavily_res.get("citations", []),
            iac_snippet=req.iac_snippet,
            api_key=nebius_key,
            model=(req.nebius_model or NEBIUS_MODEL),
        )
        pipeline_trace.append(
            {
                "stage": "3_nebius_remediation_synthesis",
                "provider": synth_res["provider"],
                "model": synth_res["model"],
                "latency_ms": synth_res["latency_ms"],
                "status": "live_ok",
            }
        )
        synthesis_data = synth_res["data"]
    else:
        # If running on Nebius AI Cloud VM without Token Factory key, synthesize via NVIDIA key
        synth_res = await call_nebius_token_factory(
            vision_output=vision_data,
            tavily_citations=tavily_res.get("citations", []),
            iac_snippet=req.iac_snippet,
            api_key=nvidia_key,
            base_url=NVIDIA_VL_BASE,
            model=(req.nvidia_model or NVIDIA_VL_MODEL),
        )
        synth_res["provider"] = "Nebius AI Cloud Worker + NVIDIA NIM"
        pipeline_trace.append(
            {
                "stage": "3_nebius_remediation_synthesis",
                "provider": synth_res["provider"],
                "model": synth_res["model"],
                "latency_ms": synth_res["latency_ms"],
                "status": "live_ok",
            }
        )
        synthesis_data = synth_res["data"]

    # Stage 4: Deterministic SHA-256 Audit Receipt
    receipt_payload = {
        "audited_at": datetime.now(timezone.utc).isoformat(),
        "cloud_region": os.getenv("NEBIUS_CLOUD_REGION", "eu-north1"),
        "image_sha256": hashlib.sha256(req.image_data_url.encode("utf-8")).hexdigest()[:16],
        "vision": vision_data,
        "tavily_citations": tavily_res.get("citations", []),
        "synthesis": synthesis_data,
        "pipeline_trace": pipeline_trace,
    }
    canonical = json.dumps(receipt_payload, sort_keys=True).encode("utf-8")
    receipt_payload["audit_receipt_sha256"] = hashlib.sha256(canonical).hexdigest()

    return receipt_payload


@app.get("/")
async def serve_index() -> FileResponse:
    return FileResponse(ROOT_DIR / "index.html")


# Serve root static frontend assets cleanly alongside /api/*
app.mount("/", StaticFiles(directory=str(ROOT_DIR), html=True), name="static")
