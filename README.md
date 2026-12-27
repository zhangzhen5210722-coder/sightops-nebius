# SightOps — Multimodal Cloud Architecture & Incident Co-Pilot on Nebius AI Cloud

**SightOps** turns engineering architecture diagrams, Grafana/Datadog incident screenshots, and Infrastructure-as-Code snippets into risk-annotated topology graphs, live-cited remediation plans, executable unified diff patches, and SHA-256 verifiable audit RFCs.

Built for the **Nebius AI Builder Hackathon 2027** targeting:
- **Overall Prizes (`$45,000` Cash):** Powered by **Nebius AI Cloud** (FastAPI Docker orchestration runtime) & direct **Nebius Token Factory API** (`https://api.tokenfactory.nebius.com/v1/chat/completions`, zero third-party routers).
- **Best Use of NVIDIA (`$5,000` Cash):** Uses **`NVIDIA Nemotron 3.5 Super VL`** (`nvidia/nemotron-3.5-super-vl-120b-a12b`) for true multimodal visual topology & metric-spike parsing where text-only models are blind.
- **Best Use of Tavily (`$5,000` Credits):** Makes live runtime calls to the **Tavily Search API** (`https://api.tavily.com/search`) to ground every remediation recommendation in up-to-date security advisories, vLLM tuning docs, and cloud networking pricing.

## 4-Stage Pipeline
1. **Stage 1 — Visual Topology & Anomaly Extraction (`NVIDIA Nemotron 3.5 Super VL`):** Inspects the uploaded PNG/JPG diagram or Grafana incident dashboard and emits structured JSON nodes, edges, SPOFs, exposed ports, OOM/latency evidence, and targeted verification queries.
2. **Stage 2 — Live Grounding (`Tavily Search API`):** Executes runtime searches against live docs and security advisories for every component detected visually.
3. **Stage 3 — Remediation & IaC Patch Synthesis (`Nebius Token Factory` Direct API):** Produces resilience score, blast-radius grade, monthly cost-savings estimate, prioritized P0/P1/P2 remediation plan, unified IaC diff patch, and verification runbook commands.
4. **Stage 4 — Verifiable Audit Receipt (`Nebius AI Cloud` Worker):** Computes a canonical **SHA-256 Audit Receipt** and exports both Markdown RFC and JSON audit bundles.

## Quick Start on Nebius AI Cloud (Ubuntu VM / Container)
```bash
git clone https://github.com/zhangzhen5210722-coder/sightops-nebius.git
cd sightops-nebius
cp .env.example .env
# Add NEBIUS_API_KEY, NVIDIA_API_KEY, and TAVILY_API_KEY to .env
docker compose up -d --build
curl http://localhost:8080/api/health
```
Or run the 1-command Nebius VM bootstrap script:
```bash
bash deploy/nebius-cloud-init.sh
```

## License
MIT License — see [LICENSE](./LICENSE).
