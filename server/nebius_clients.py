"""
Direct, zero-proxy API clients for:
1. NVIDIA Nemotron 3.5 Super VL (multimodal vision-language parsing of architecture diagrams & incident dashboards)
2. Tavily Search & Extract API (live runtime grounding for CVEs, EOL advisories, and cloud remediation docs)
3. Nebius Token Factory Direct API (strictly https://api.tokenfactory.nebius.com/v1 — no third-party router)
"""

from __future__ import annotations

import json
import os
import time
from typing import Any

import httpx


NEBIUS_DIRECT_BASE = os.getenv(
    "NEBIUS_TOKEN_FACTORY_BASE_URL", "https://api.tokenfactory.nebius.com/v1"
).rstrip("/")
NEBIUS_MODEL = os.getenv("NEBIUS_REASONING_MODEL", "meta-llama/Llama-3.3-70B-Instruct")

NVIDIA_VL_BASE = os.getenv(
    "NVIDIA_VL_BASE_URL", "https://integrate.api.nvidia.com/v1"
).rstrip("/")
NVIDIA_VL_MODEL = os.getenv(
    "NVIDIA_VL_MODEL", "nvidia/nemotron-3.5-super-vl-120b-a12b"
)

TAVILY_SEARCH_URL = "https://api.tavily.com/search"
TAVILY_EXTRACT_URL = "https://api.tavily.com/extract"


def _strip_json_fences(raw: str) -> str:
    text = raw.strip()
    if text.startswith("```"):
        lines = text.splitlines()
        if lines and lines[0].startswith("```"):
            lines = lines[1:]
        if lines and lines[-1].strip() == "```":
            lines = lines[:-1]
        text = "\n".join(lines).strip()
    return text


async def call_nemotron_vision(
    *,
    image_data_url: str,
    context_notes: str,
    iac_snippet: str,
    api_key: str,
    base_url: str = NVIDIA_VL_BASE,
    model: str = NVIDIA_VL_MODEL,
) -> dict[str, Any]:
    """
    Stage 1: Send architecture diagram or production dashboard screenshot directly
    to NVIDIA Nemotron 3.5 Super VL for visual topology & anomaly extraction.
    """
    t0 = time.perf_counter()
    system_prompt = (
        "You are SightOps Visual SRE powered by NVIDIA Nemotron 3.5 Super VL. "
        "Inspect the provided engineering diagram or production dashboard image carefully. "
        "Return STRICT JSON only (no markdown fences) with keys: "
        "scene_type ('architecture_diagram' | 'incident_dashboard' | 'hybrid'), "
        "summary (string), "
        "nodes (list of {id, label, layer, risk: 'critical'|'warning'|'healthy', visual_evidence}), "
        "edges (list of {from, to, protocol, risk_note}), "
        "visual_findings (list of {severity: 'critical'|'high'|'medium', title, evidence_from_image, affected_component}), "
        "search_queries (list of 2-3 targeted web search queries to verify CVEs, limits, or best practices for components seen in the image)."
    )
    user_text = (
        f"Operator notes:\n{context_notes or 'None provided.'}\n\n"
        f"Attached IaC / Config excerpt:\n{iac_snippet or 'None provided.'}\n\n"
        "Extract every visible service, queue, GPU/DB node, metric spike, error state, and single point of failure."
    )

    payload = {
        "model": model,
        "temperature": 0.15,
        "max_tokens": 1600,
        "messages": [
            {"role": "system", "content": system_prompt},
            {
                "role": "user",
                "content": [
                    {"type": "text", "text": user_text},
                    {"type": "image_url", "image_url": {"url": image_data_url}},
                ],
            },
        ],
    }

    async with httpx.AsyncClient(timeout=90.0) as client:
        resp = await client.post(
            f"{base_url.rstrip('/')}/chat/completions",
            headers={
                "Authorization": f"Bearer {api_key}",
                "Content-Type": "application/json",
            },
            json=payload,
        )
        resp.raise_for_status()
        body = resp.json()

    latency_ms = round((time.perf_counter() - t0) * 1000)
    content = body["choices"][0]["message"]["content"]
    parsed = json.loads(_strip_json_fences(content))
    return {
        "provider": "NVIDIA NIM / Nemotron 3.5 Super VL",
        "model": model,
        "endpoint": f"{base_url.rstrip('/')}/chat/completions",
        "latency_ms": latency_ms,
        "usage": body.get("usage", {}),
        "data": parsed,
    }


async def call_tavily_grounding(
    *,
    queries: list[str],
    api_key: str,
) -> dict[str, Any]:
    """
    Stage 2: Live runtime calls to Tavily Search API (and optional Extract) to ground
    visual findings in up-to-date security advisories, limits, and cloud architecture docs.
    """
    t0 = time.perf_counter()
    citations: list[dict[str, Any]] = []
    executed_queries: list[str] = []

    async with httpx.AsyncClient(timeout=30.0) as client:
        for q in queries[:3]:
            q_clean = q.strip()
            if not q_clean:
                continue
            executed_queries.append(q_clean)
            resp = await client.post(
                TAVILY_SEARCH_URL,
                json={
                    "api_key": api_key,
                    "query": q_clean,
                    "search_depth": "basic",
                    "max_results": 3,
                    "include_answer": True,
                },
            )
            resp.raise_for_status()
            data = resp.json()
            for item in data.get("results", []):
                citations.append(
                    {
                        "query": q_clean,
                        "title": item.get("title", "Untitled Reference"),
                        "url": item.get("url", ""),
                        "snippet": (item.get("content", "") or "")[:280],
                        "score": round(float(item.get("score", 0.0)), 3),
                    }
                )

    latency_ms = round((time.perf_counter() - t0) * 1000)
    return {
        "provider": "Tavily Search API (Direct Runtime Call)",
        "endpoint": TAVILY_SEARCH_URL,
        "queries": executed_queries,
        "latency_ms": latency_ms,
        "citations": citations[:6],
    }


async def call_nebius_token_factory(
    *,
    vision_output: dict[str, Any],
    tavily_citations: list[dict[str, Any]],
    iac_snippet: str,
    api_key: str,
    base_url: str = NEBIUS_DIRECT_BASE,
    model: str = NEBIUS_MODEL,
) -> dict[str, Any]:
    """
    Stage 3: Direct call to Nebius Token Factory API (NO third-party router!)
    to synthesize prioritized remediation steps, blast-radius score, cost delta,
    and executable Infrastructure-as-Code patches.
    """
    if "openrouter.ai" in base_url.lower():
        raise ValueError(
            "Third-party routers are forbidden; call Nebius Token Factory API directly."
        )

    t0 = time.perf_counter()
    system_prompt = (
        "You are SightOps Principal Cloud Architect running on Nebius AI Cloud and "
        "calling Nebius Token Factory directly. Given structured visual findings from "
        "NVIDIA Nemotron 3.5 Super VL and live citations from Tavily, produce STRICT JSON only "
        "(no markdown fences) with keys: "
        "resilience_score (int 0-100), "
        "blast_radius_grade ('CRITICAL'|'HIGH'|'MODERATE'|'LOW'), "
        "estimated_monthly_savings_usd (number), "
        "executive_verdict (string), "
        "remediation_plan (list of {priority: 'P0'|'P1'|'P2', action, component, impact, citation_url}), "
        "iac_patch_filename (string), "
        "iac_patch_diff (string, clean unified diff or production YAML/Terraform snippet), "
        "runbook_commands (list of shell/kubectl/terraform verification commands)."
    )

    user_prompt = json.dumps(
        {
            "vision_analysis": vision_output,
            "live_tavily_citations": tavily_citations,
            "existing_iac_snippet": iac_snippet or "None provided",
        },
        indent=2,
    )

    payload = {
        "model": model,
        "temperature": 0.2,
        "max_tokens": 1800,
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt},
        ],
    }

    async with httpx.AsyncClient(timeout=90.0) as client:
        resp = await client.post(
            f"{base_url.rstrip('/')}/chat/completions",
            headers={
                "Authorization": f"Bearer {api_key}",
                "Content-Type": "application/json",
            },
            json=payload,
        )
        resp.raise_for_status()
        body = resp.json()

    latency_ms = round((time.perf_counter() - t0) * 1000)
    content = body["choices"][0]["message"]["content"]
    parsed = json.loads(_strip_json_fences(content))
    return {
        "provider": "Nebius Token Factory (Direct API)",
        "model": model,
        "endpoint": f"{base_url.rstrip('/')}/chat/completions",
        "latency_ms": latency_ms,
        "usage": body.get("usage", {}),
        "data": parsed,
    }
