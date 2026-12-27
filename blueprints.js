/**
 * SightOps Built-In Visual Engineering Blueprints & Incident Dashboards
 * Renders genuine high-DPI PNG images onto canvas so both humans and
 * NVIDIA Nemotron 3.5 Super VL can visually parse topology boxes, red arrows,
 * metric spikes, and exposed ports — plus pairs each with real IaC configs.
 */

window.SIGHTOPS_SCENARIOS = [
  {
    id: "checkout-spof",
    name: "Checkout Microservices (Redis SPOF & Public DB)",
    badge: "Architecture Diagram",
    sceneType: "architecture_diagram",
    notes: "Production checkout cluster before holiday traffic spike (expected 12x RPM). Looking for SPOFs, exposed network paths, and quick Terraform/Compose fixes.",
    iac: `services:
  edge-nginx:
    image: nginx:1.25-alpine
    ports: ["80:80", "443:443"]
  order-api:
    image: ghcr.io/acme/order-api:2.4
    deploy: { replicas: 3 }
    environment:
      REDIS_URL: redis://redis-primary:6379
      DATABASE_URL: postgres://admin:prod@pg-main:5432/orders
  redis-primary:
    image: redis:7.2-alpine
    # Single node, no appendonly, no password, no Sentinel
  pg-main:
    image: postgres:15
    ports: ["0.0.0.0:5432:5432"] # Exposed on public interface!`,
    renderCanvas(ctx, w, h) {
      // Dark blueprint grid
      ctx.fillStyle = "#09101d";
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "rgba(56, 189, 248, 0.08)";
      ctx.lineWidth = 1;
      for (let x = 0; x < w; x += 32) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
      for (let y = 0; y < h; y += 32) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }

      // Header
      ctx.fillStyle = "#e2e8f0";
      ctx.font = "bold 20px 'Segoe UI', sans-serif";
      ctx.fillText("ACME E-COMMERCE CHECKOUT ARCHITECTURE (PROD-EU)", 28, 38);
      ctx.fillStyle = "#94a3b8";
      ctx.font = "13px monospace";
      ctx.fillText("Target load: 18,000 req/min · Region: eu-north1 · Diagram rev 2026.12", 28, 60);

      // Public subnet box
      ctx.strokeStyle = "rgba(248, 113, 113, 0.7)";
      ctx.setLineDash([7, 5]);
      ctx.lineWidth = 2;
      ctx.strokeRect(24, 82, 912, 430);
      ctx.setLineDash([]);
      ctx.fillStyle = "#fca5a5";
      ctx.font = "bold 12px monospace";
      ctx.fillText("PUBLIC VPC SUBNET 10.0.1.0/24 (0.0.0.0/0 INGRESS ENABLED)", 38, 102);

      const drawNode = (x, y, bw, bh, title, sub, border, bg, tag) => {
        ctx.fillStyle = bg;
        ctx.fillRect(x, y, bw, bh);
        ctx.strokeStyle = border;
        ctx.lineWidth = 2.5;
        ctx.strokeRect(x, y, bw, bh);
        ctx.fillStyle = "#f8fafc";
        ctx.font = "bold 15px 'Segoe UI', sans-serif";
        ctx.fillText(title, x + 14, y + 28);
        ctx.fillStyle = "#cbd5e1";
        ctx.font = "12px monospace";
        ctx.fillText(sub, x + 14, y + 50);
        if (tag) {
          ctx.fillStyle = border;
          ctx.font = "bold 11px monospace";
          ctx.fillText(tag, x + 14, y + 72);
        }
      };

      const drawArrow = (x1, y1, x2, y2, color, label) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        const ang = Math.atan2(y2 - y1, x2 - x1);
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(x2, y2);
        ctx.lineTo(x2 - 10 * Math.cos(ang - 0.4), y2 - 10 * Math.sin(ang - 0.4));
        ctx.lineTo(x2 - 10 * Math.cos(ang + 0.4), y2 - 10 * Math.sin(ang + 0.4));
        ctx.closePath();
        ctx.fill();
        if (label) {
          ctx.fillStyle = "#e2e8f0";
          ctx.font = "11px monospace";
          ctx.fillText(label, (x1 + x2) / 2 - 28, (y1 + y2) / 2 - 8);
        }
      };

      drawNode(44, 210, 155, 86, "Public Internet", "Users + Bots", "#38bdf8", "#0f1e35", "HTTPS / HTTP");
      drawNode(248, 210, 185, 86, "NGINX Edge LB", "Port 80/443 · 1x Node", "#fbbf24", "#241d0f", "⚠ NO RATE LIMIT");
      drawNode(484, 210, 180, 86, "Order API Cluster", "3 Replicas · Node.js", "#22c55e", "#0f2419", "STATELESS OK");
      drawNode(714, 130, 200, 92, "Redis Primary (1x)", "Port 6379 · No Auth", "#ef4444", "#2b1116", "✖ SPOF · NO AOF");
      drawNode(714, 275, 200, 96, "PostgreSQL 15 DB", "0.0.0.0:5432 PUBLIC!", "#ef4444", "#2b1116", "✖ PUBLIC PORT 5432");
      drawNode(484, 390, 200, 86, "Stripe Webhook", "Sync retry loop", "#fbbf24", "#241d0f", "⚠ NO DLQ / BACKOFF");

      drawArrow(199, 252, 248, 252, "#38bdf8", "TLS");
      drawArrow(433, 252, 484, 252, "#fbbf24", "HTTP");
      drawArrow(664, 232, 714, 176, "#ef4444", "TCP");
      drawArrow(664, 272, 714, 318, "#ef4444", "SQL");
      drawArrow(574, 296, 574, 390, "#fbbf24", "Webhook");
    },
    localAudit: {
      summary: "Visual blueprint reveals a flat public VPC subnet exposing PostgreSQL 5432 directly on 0.0.0.0/0, an unauthenticated single-node Redis SPOF without AOF persistence, and an edge NGINX proxy lacking rate limiting ahead of a 12x traffic spike.",
      resilience_score: 34,
      blast_radius_grade: "CRITICAL",
      estimated_monthly_savings_usd: 420,
      executive_verdict: "Do not launch holiday campaign on this topology. Move PostgreSQL & Redis into a private subnet immediately, enable Redis Sentinel/AOF with ACL auth, and add NGINX token-bucket rate limiting.",
      nodes: [
        { id: "edge", label: "NGINX Edge LB", layer: "Ingress", risk: "warning", visual_evidence: "Single edge box with 'NO RATE LIMIT' label inside public subnet" },
        { id: "api", label: "Order API (3x)", layer: "Compute", risk: "healthy", visual_evidence: "Stateless 3-replica service box" },
        { id: "redis", label: "Redis Primary (1x)", layer: "Cache/Session", risk: "critical", visual_evidence: "Red border box marked 'SPOF · NO AOF · No Auth' on port 6379" },
        { id: "pg", label: "PostgreSQL 15", layer: "Database", risk: "critical", visual_evidence: "Red border box placed inside PUBLIC VPC SUBNET exposing 0.0.0.0:5432" },
        { id: "stripe", label: "Stripe Webhook Worker", layer: "Async", risk: "warning", visual_evidence: "Amber box marked 'Sync retry loop · NO DLQ / BACKOFF'" }
      ],
      edges: [
        { from: "edge", to: "api", protocol: "HTTP", risk_note: "Unthrottled burst traffic passes directly to Order API" },
        { from: "api", to: "redis", protocol: "RESP :6379", risk_note: "Single node crash evicts all active checkout carts" },
        { from: "api", to: "pg", protocol: "PostgreSQL :5432", risk_note: "Database reachable from public internet interface" },
        { from: "api", to: "stripe", protocol: "Sync HTTP", risk_note: "Timeout cascade blocks checkout threads" }
      ],
      visual_findings: [
        { severity: "critical", title: "PostgreSQL 5432 Exposed on Public Interface (0.0.0.0/0)", evidence_from_image: "PostgreSQL 15 node sits inside PUBLIC VPC SUBNET 10.0.1.0/24 with 0.0.0.0:5432 binding", affected_component: "pg-main" },
        { severity: "critical", title: "Single-Node Redis SPOF Without Auth or Persistence", evidence_from_image: "Redis Primary (1x) marked 'No Auth · SPOF · NO AOF' serving all 3 Order API pods", affected_component: "redis-primary" },
        { severity: "high", title: "Edge NGINX Lacks Rate Limiting & Circuit Breaking", evidence_from_image: "NGINX Edge LB marked 'NO RATE LIMIT' directly receiving public bot traffic", affected_component: "edge-nginx" },
        { severity: "medium", title: "Synchronous Stripe Webhook Retry Without Dead-Letter Queue", evidence_from_image: "Stripe Webhook worker marked 'Sync retry loop · NO DLQ'", affected_component: "stripe-worker" }
      ],
      citations: [
        { query: "PostgreSQL 0.0.0.0 5432 private subnet security best practices", title: "PostgreSQL Network Security & Private Binding — Official Docs", url: "https://www.postgresql.org/docs/current/runtime-config-connection.html", snippet: "Bind listen_addresses strictly to private internal interfaces and isolate database tiers behind private VPC security groups with TLS enforced.", score: 0.96 },
        { query: "Redis high availability Sentinel AOF persistence production checklist", title: "Redis High Availability with Sentinel & Persistence — Redis Docs", url: "https://redis.io/docs/latest/operate/oss_and_stack/management/sentinel/", snippet: "Production Redis clusters require ACL authentication, appendonly yes (everysec), and at least 3 Sentinel monitors to eliminate single-node failover outages.", score: 0.94 },
        { query: "NGINX limit_req_zone checkout API burst rate limiting", title: "NGINX Rate Limiting with limit_req_zone — Official Guide", url: "https://nginx.org/en/docs/http/ngx_http_limit_req_module.html", snippet: "Apply limit_req_zone per client IP with burst and nodelay to shield upstream checkout APIs from credential stuffing and traffic spikes.", score: 0.91 }
      ],
      remediation_plan: [
        { priority: "P0", component: "pg-main", action: "Remove 0.0.0.0:5432 port mapping; attach PostgreSQL strictly to an internal-only Docker/VPC network with SSL required.", impact: "Eliminates internet-facing credential brute-force & CVE exposure", citation_url: "https://www.postgresql.org/docs/current/runtime-config-connection.html" },
        { priority: "P0", component: "redis-primary", action: "Deploy Redis primary + replica with AOF (appendonly yes), requirepass ACL secret, and Sentinel quorum.", impact: "Removes checkout session SPOF under 12x load", citation_url: "https://redis.io/docs/latest/operate/oss_and_stack/management/sentinel/" },
        { priority: "P1", component: "edge-nginx", action: "Add limit_req_zone (30r/s burst=60) and upstream keepalive timeouts on /api/checkout.", impact: "Prevents bot surges from saturating Order API pods", citation_url: "https://nginx.org/en/docs/http/ngx_http_limit_req_module.html" },
        { priority: "P2", component: "stripe-worker", action: "Decouple Stripe webhooks via async queue + exponential backoff + DLQ.", impact: "Prevents third-party latency spikes from stalling checkout responses", citation_url: "https://redis.io/docs/latest/operate/oss_and_stack/management/sentinel/" }
      ],
      iac_patch_filename: "docker-compose.hardened.diff",
      iac_patch_diff: `--- a/docker-compose.yml
+++ b/docker-compose.yml
@@ -1,14 +1,34 @@
+networks:
+  edge_net: {}
+  data_private:
+    internal: true
+
 services:
   edge-nginx:
     image: nginx:1.25-alpine
     ports: ["80:80", "443:443"]
+    networks: [edge_net]
   order-api:
     image: ghcr.io/acme/order-api:2.4
     deploy: { replicas: 3 }
+    networks: [edge_net, data_private]
     environment:
-      REDIS_URL: redis://redis-primary:6379
-      DATABASE_URL: postgres://admin:prod@pg-main:5432/orders
+      REDIS_URL: redis://:\${REDIS_PASSWORD}@redis-primary:6379
+      DATABASE_URL: postgres://\${PG_USER}:\${PG_PASS}@pg-main:5432/orders?sslmode=require
   redis-primary:
     image: redis:7.2-alpine
-    # Single node, no appendonly, no password, no Sentinel
+    command: ["redis-server", "--appendonly", "yes", "--requirepass", "\${REDIS_PASSWORD}"]
+    networks: [data_private]
+  redis-replica:
+    image: redis:7.2-alpine
+    command: ["redis-server", "--replicaof", "redis-primary", "6379", "--masterauth", "\${REDIS_PASSWORD}", "--requirepass", "\${REDIS_PASSWORD}"]
+    networks: [data_private]
   pg-main:
     image: postgres:15
-    ports: ["0.0.0.0:5432:5432"] # Exposed on public interface!
+    # Exposed public port removed; reachable ONLY inside data_private
+    expose: ["5432"]
+    networks: [data_private]`,
      runbook_commands: [
        "docker compose config --quiet && docker compose up -d",
        "ss -tulpn | grep 5432  # Verify PostgreSQL is NOT listening on 0.0.0.0",
        "docker exec redis-primary redis-cli -a \"$REDIS_PASSWORD\" INFO replication"
      ]
    }
  },
  {
    id: "vllm-gpu-oom",
    name: "GPU Inference Incident (vLLM KV-Cache OOM & P99 4.8s)",
    badge: "Grafana Incident Dashboard",
    sceneType: "incident_dashboard",
    notes: "Live Grafana snapshot from our Nebius H100 inference deployment during batch agent requests. Pods started OOMKilling every 14 minutes.",
    iac: `apiVersion: apps/v1
kind: Deployment
metadata:
  name: vllm-nemotron-worker
spec:
  replicas: 1
  template:
    spec:
      containers:
        - name: vllm
          image: vllm/vllm-openai:v0.7.3
          args:
            - "--model=nvidia/nemotron-3.5-super-vl-120b-a12b"
            - "--gpu-memory-utilization=0.98"
            - "--max-model-len=131072"
            # Missing --max-num-seqs, prefix caching, and HPA!`,
    renderCanvas(ctx, w, h) {
      ctx.fillStyle = "#0b0f17";
      ctx.fillRect(0, 0, w, h);

      // Top Alert Bar
      ctx.fillStyle = "#450a0a";
      ctx.fillRect(20, 18, 920, 44);
      ctx.strokeStyle = "#ef4444";
      ctx.lineWidth = 2;
      ctx.strokeRect(20, 18, 920, 44);
      ctx.fillStyle = "#fecaca";
      ctx.font = "bold 15px monospace";
      ctx.fillText("CRITICAL ALERT · vLLM KV-Cache Utilization 98.4% · 3x OOMKilled in 40m · P99 Latency 4,820 ms", 36, 45);

      // 4 KPI Panels
      const kpis = [
        { t: "GPU HBM USED", v: "78.9 / 80 GB", c: "#ef4444", sub: "gpu-mem-util = 0.98" },
        { t: "KV-CACHE USAGE", v: "98.4%", c: "#ef4444", sub: "Preemption active!" },
        { t: "P99 TTFT LATENCY", v: "4,820 ms", c: "#fbbf24", sub: "SLO target < 600 ms" },
        { t: "WAITING QUEUE", v: "412 reqs", c: "#fbbf24", sub: "1 Replica · No HPA" },
      ];
      kpis.forEach((k, idx) => {
        const x = 20 + idx * 234;
        ctx.fillStyle = "#111827";
        ctx.fillRect(x, 78, 218, 96);
        ctx.strokeStyle = "#1f2937";
        ctx.strokeRect(x, 78, 218, 96);
        ctx.fillStyle = "#94a3b8";
        ctx.font = "bold 11px monospace";
        ctx.fillText(k.t, x + 14, 100);
        ctx.fillStyle = k.c;
        ctx.font = "bold 24px monospace";
        ctx.fillText(k.v, x + 14, 134);
        ctx.fillStyle = "#cbd5e1";
        ctx.font = "11px monospace";
        ctx.fillText(k.sub, x + 14, 158);
      });

      // Left Chart: P99 Latency Spike
      ctx.fillStyle = "#111827";
      ctx.fillRect(20, 192, 580, 326);
      ctx.strokeStyle = "#1f2937";
      ctx.strokeRect(20, 192, 580, 326);
      ctx.fillStyle = "#e2e8f0";
      ctx.font = "bold 14px 'Segoe UI', sans-serif";
      ctx.fillText("vLLM Request Latency P99 (ms) & OOMKill Restart Events", 36, 218);

      const pts = [260, 290, 310, 420, 980, 2100, 3950, 4820, 500, 1200, 3400, 4690];
      ctx.strokeStyle = "#ef4444";
      ctx.lineWidth = 3;
      ctx.beginPath();
      pts.forEach((val, i) => {
        const px = 52 + i * 48;
        const py = 480 - (val / 5200) * 220;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();

      // OOM markers
      [7, 11].forEach((idx) => {
        const px = 52 + idx * 48;
        ctx.strokeStyle = "rgba(248,113,113,0.7)";
        ctx.setLineDash([4, 4]);
        ctx.beginPath(); ctx.moveTo(px, 240); ctx.lineTo(px, 485); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = "#fca5a5";
        ctx.font = "bold 11px monospace";
        ctx.fillText("OOMKill", px - 24, 255);
      });

      // Right Panel: Pod Logs Excerpt
      ctx.fillStyle = "#090d16";
      ctx.fillRect(616, 192, 324, 326);
      ctx.strokeStyle = "#334155";
      ctx.strokeRect(616, 192, 324, 326);
      ctx.fillStyle = "#38bdf8";
      ctx.font = "bold 13px monospace";
      ctx.fillText("K8S POD EVENTS (vllm-nemotron-0)", 630, 218);
      const logLines = [
        "10:12:04 WARN kv_cache usage 94.2%",
        "10:12:19 WARN Preempting 28 seqs",
        "10:12:41 ERR  CUDA out of memory",
        "         Tried to alloc 1.84 GiB",
        "         max_model_len=131072",
        "10:12:43 KILL Exit Code 137 OOM",
        "10:13:02 INFO RestartCount: 3",
        "10:14:10 WARN Queue depth: 412",
        "10:14:18 WARN Prefix cache: OFF",
      ];
      logLines.forEach((line, idx) => {
        ctx.fillStyle = line.includes("ERR") || line.includes("KILL") ? "#f87171" : line.includes("WARN") ? "#fbbf24" : "#94a3b8";
        ctx.font = "12px monospace";
        ctx.fillText(line, 630, 250 + idx * 27);
      });
    },
    localAudit: {
      summary: "Grafana telemetry & K8s pod logs show recurring Exit Code 137 CUDA OOMKills driven by --gpu-memory-utilization=0.98 combined with an oversized --max-model-len=131072 and disabled automatic prefix caching on a single unscaled replica.",
      resilience_score: 29,
      blast_radius_grade: "CRITICAL",
      estimated_monthly_savings_usd: 1180,
      executive_verdict: "Lower --gpu-memory-utilization to 0.88, cap --max-model-len to 32768 (or enable chunked prefill + --enable-prefix-caching), enforce --max-num-seqs=64, and add HPA scaling on waiting queue depth.",
      nodes: [
        { id: "queue", label: "Inference Queue (412 reqs)", layer: "Ingress", risk: "warning", visual_evidence: "KPI card shows 412 waiting requests with P99 TTFT at 4,820 ms" },
        { id: "vllm", label: "vLLM Worker (1x Replica)", layer: "GPU Compute", risk: "critical", visual_evidence: "Exit Code 137 CUDA OOMKill events repeating every ~14m" },
        { id: "kv", label: "GPU HBM / KV-Cache", layer: "Accelerator", risk: "critical", visual_evidence: "78.9 / 80 GB HBM, 98.4% KV-Cache utilization with active sequence preemption" },
        { id: "hpa", label: "Autoscaler (Missing)", layer: "Orchestration", risk: "warning", visual_evidence: "KPI explicitly flags '1 Replica · No HPA' and 'Prefix cache: OFF'" }
      ],
      edges: [
        { from: "queue", to: "vllm", protocol: "OpenAI HTTP", risk_note: "Unbounded concurrency saturates KV-cache blocks" },
        { from: "vllm", to: "kv", protocol: "CUDA Alloc", risk_note: "0.98 memory utilization leaves zero headroom for CUDA graph / vision activations" }
      ],
      visual_findings: [
        { severity: "critical", title: "Aggressive 0.98 GPU Memory Cap Triggers CUDA OOM (Exit 137)", evidence_from_image: "GPU HBM at 78.9/80 GB while pod log shows 'Tried to alloc 1.84 GiB -> Exit Code 137 OOM'", affected_component: "vllm-nemotron-worker" },
        { severity: "critical", title: "KV-Cache Saturation (98.4%) & Repeated Sequence Preemption", evidence_from_image: "Red alert banner + sawtooth P99 spike to 4,820 ms before each pod crash", affected_component: "kv-cache" },
        { severity: "high", title: "Prefix Caching Disabled & Missing Queue-Based HPA", evidence_from_image: "Pod log notes 'Prefix cache: OFF' while waiting queue hits 412 reqs on 1 replica", affected_component: "k8s-deployment" }
      ],
      citations: [
        { query: "vLLM CUDA out of memory gpu-memory-utilization max-model-len tuning", title: "vLLM Conserving Memory & Performance Tuning — Official Docs", url: "https://docs.vllm.ai/en/latest/performance/optimization.html", snippet: "Keep --gpu-memory-utilization between 0.85 and 0.90 for multimodal VL models, cap --max-model-len to workload bounds, and enable --enable-prefix-caching + --enable-chunked-prefill.", score: 0.97 },
        { query: "Kubernetes HPA custom metrics vllm:num_requests_waiting autoscaling", title: "Autoscaling LLM Inference on Kubernetes with vLLM Metrics", url: "https://docs.vllm.ai/en/latest/serving/metrics.html", snippet: "Export vllm:num_requests_waiting and vllm:gpu_cache_usage_perc to Prometheus Adapter to scale replicas before KV-cache preemption triggers latency cliffs.", score: 0.93 }
      ],
      remediation_plan: [
        { priority: "P0", component: "vllm-nemotron-worker", action: "Set --gpu-memory-utilization=0.88, --max-model-len=32768, --max-num-seqs=64, and --enable-chunked-prefill.", impact: "Eliminates CUDA OOMKills and restores P99 TTFT under 600 ms", citation_url: "https://docs.vllm.ai/en/latest/performance/optimization.html" },
        { priority: "P1", component: "kv-cache", action: "Enable --enable-prefix-caching for repeated system prompts & multi-turn agent tool definitions.", impact: "Cuts KV-cache footprint by 35–55% and boosts throughput", citation_url: "https://docs.vllm.ai/en/latest/performance/optimization.html" },
        { priority: "P1", component: "k8s-deployment", action: "Attach HPA (min 2, max 6) driven by vllm:num_requests_waiting > 24.", impact: "Absorbs agent traffic bursts without 400+ queue backlogs", citation_url: "https://docs.vllm.ai/en/latest/serving/metrics.html" }
      ],
      iac_patch_filename: "vllm-deployment.hardened.diff",
      iac_patch_diff: `--- a/k8s/vllm-deployment.yaml
+++ b/k8s/vllm-deployment.yaml
@@ -4,14 +4,21 @@
   name: vllm-nemotron-worker
 spec:
-  replicas: 1
+  replicas: 2
   template:
     spec:
       containers:
         - name: vllm
           image: vllm/vllm-openai:v0.7.3
           args:
             - "--model=nvidia/nemotron-3.5-super-vl-120b-a12b"
-            - "--gpu-memory-utilization=0.98"
-            - "--max-model-len=131072"
-            # Missing --max-num-seqs, prefix caching, and HPA!
+            - "--gpu-memory-utilization=0.88"
+            - "--max-model-len=32768"
+            - "--max-num-seqs=64"
+            - "--enable-prefix-caching"
+            - "--enable-chunked-prefill"
+          readinessProbe:
+            httpGet: { path: /health, port: 8000 }
+            initialDelaySeconds: 45
+            periodSeconds: 10`,
      runbook_commands: [
        "kubectl apply -f k8s/vllm-deployment.yaml",
        "kubectl rollout status deployment/vllm-nemotron-worker",
        "curl -s http://vllm-service:8000/metrics | grep -E 'gpu_cache_usage_perc|num_requests_waiting'"
      ]
    }
  },
  {
    id: "fintech-egress",
    name: "Multi-AZ FinTech Topology (NAT Egress Leak & Cleartext Hop)",
    badge: "Cloud Topology + Cost Map",
    sceneType: "hybrid",
    notes: "Cloud bill jumped $4,180/month on NAT Gateway data processing and our SOC2 auditor flagged an unencrypted internal ledger hop.",
    iac: `resource "aws_nat_gateway" "shared" {
  allocation_id = aws_eip.nat.id
  subnet_id     = aws_subnet.public_az_a.id
  # All AZ-B & AZ-C S3/Object-Storage traffic hairpins through single NAT!
}
# Missing VPC Gateway Endpoint for S3 & missing mTLS on ledger-svc:8080`,
    renderCanvas(ctx, w, h) {
      ctx.fillStyle = "#08101c";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "#e2e8f0";
      ctx.font = "bold 19px 'Segoe UI', sans-serif";
      ctx.fillText("FINTECH MULTI-AZ TOPOLOGY — CLOUD COST & SOC2 AUDIT MAP", 28, 36);
      ctx.fillStyle = "#94a3b8";
      ctx.font = "12px monospace";
      ctx.fillText("Monthly NAT Egress Bill: $4,180/mo · 92 TB/mo S3 Hairpin · SOC2 Pre-Audit", 28, 56);

      const azs = [
        { x: 28, title: "AZ-A (Public + App)", svc: "API Gateway + Single NAT", note: "$4,180/mo NAT Hairpin", color: "#ef4444" },
        { x: 338, title: "AZ-B (Worker Pods)", svc: "Batch ETL -> Object Store", note: "Cross-AZ Traffic -> AZ-A NAT", color: "#fbbf24" },
        { x: 648, title: "AZ-C (Ledger Tier)", svc: "Ledger Svc (HTTP :8080)", note: "✖ CLEARTEXT INTERNAL HOP", color: "#ef4444" },
      ];
      azs.forEach((a) => {
        ctx.fillStyle = "#0f172a";
        ctx.fillRect(a.x, 82, 286, 260);
        ctx.strokeStyle = a.color;
        ctx.lineWidth = 2;
        ctx.strokeRect(a.x, 82, 286, 260);
        ctx.fillStyle = "#f8fafc";
        ctx.font = "bold 15px 'Segoe UI', sans-serif";
        ctx.fillText(a.title, a.x + 16, 112);
        ctx.fillStyle = "#cbd5e1";
        ctx.font = "13px monospace";
        ctx.fillText(a.svc, a.x + 16, 152);
        ctx.fillStyle = a.color;
        ctx.font = "bold 12px monospace";
        ctx.fillText(a.note, a.x + 16, 190);
      });

      // Bottom Object Store bar
      ctx.fillStyle = "#111c33";
      ctx.fillRect(28, 384, 906, 118);
      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 2;
      ctx.strokeRect(28, 384, 906, 118);
      ctx.fillStyle = "#7dd3fc";
      ctx.font = "bold 16px 'Segoe UI', sans-serif";
      ctx.fillText("OBJECT STORAGE BUCKET (92 TB/mo ETL) — NO VPC GATEWAY ENDPOINT CONFIGURED", 48, 424);
      ctx.fillStyle = "#cbd5e1";
      ctx.font = "13px monospace";
      ctx.fillText("Current path: AZ-B/C Workers -> Cross-AZ ($0.01/GB) -> AZ-A NAT Gateway ($0.045/GB) -> Object Storage", 48, 456);
      ctx.fillStyle = "#14f195";
      ctx.fillText("Fix: Attach free VPC Gateway Endpoint -> $0/GB NAT processing + enable mTLS on Ledger :8443", 48, 482);
    },
    localAudit: {
      summary: "Topology map identifies a $4,180/month NAT Gateway hairpin caused by 92 TB/mo of Object Storage ETL traffic crossing AZ-B/C into a single AZ-A NAT without a VPC Gateway Endpoint, alongside a SOC2-failing cleartext HTTP :8080 ledger hop.",
      resilience_score: 46,
      blast_radius_grade: "HIGH",
      estimated_monthly_savings_usd: 3890,
      executive_verdict: "Attach a free VPC Gateway Endpoint for Object Storage immediately (~$3,890/mo instant savings), add per-AZ NAT failover, and enforce mTLS (:8443) on the internal Ledger service.",
      nodes: [
        { id: "nat", label: "AZ-A Single NAT Gateway", layer: "Networking", risk: "critical", visual_evidence: "$4,180/mo NAT Hairpin routing 92 TB/mo across AZs + single-AZ outage risk" },
        { id: "etl", label: "AZ-B Batch ETL Workers", layer: "Compute", risk: "warning", visual_evidence: "Cross-AZ traffic arrow routed into AZ-A NAT instead of local Gateway Endpoint" },
        { id: "ledger", label: "AZ-C Ledger Service", layer: "Core FinTech", risk: "critical", visual_evidence: "Flagged 'HTTP :8080 · CLEARTEXT INTERNAL HOP' failing SOC2 encryption-in-transit" },
        { id: "obj", label: "Object Storage Bucket", layer: "Storage", risk: "healthy", visual_evidence: "92 TB/mo target missing VPC Gateway Endpoint route" }
      ],
      edges: [
        { from: "etl", to: "nat", protocol: "Cross-AZ HTTPS", risk_note: "Double billing: $0.01/GB cross-AZ + $0.045/GB NAT processing" },
        { from: "nat", to: "obj", protocol: "Public Egress", risk_note: "Unnecessary public hairpin eliminated by Gateway Endpoint" },
        { from: "etl", to: "ledger", protocol: "Cleartext HTTP :8080", risk_note: "Violates SOC2 CC6.7 encryption in transit" }
      ],
      visual_findings: [
        { severity: "critical", title: "$4,180/mo NAT Gateway Egress Leak (Missing VPC Gateway Endpoint)", evidence_from_image: "92 TB/mo ETL routed through single AZ-A NAT Gateway at $0.045/GB + cross-AZ transfer", affected_component: "aws_nat_gateway.shared" },
        { severity: "critical", title: "Cleartext HTTP :8080 Hop to FinTech Ledger (SOC2 Failure)", evidence_from_image: "AZ-C Ledger Svc explicitly labeled 'HTTP :8080 · CLEARTEXT INTERNAL HOP'", affected_component: "ledger-svc" },
        { severity: "high", title: "Single-AZ NAT Gateway Creates Multi-AZ Outage Blast Radius", evidence_from_image: "AZ-B and AZ-C both depend on AZ-A single NAT Gateway", affected_component: "vpc-routing" }
      ],
      citations: [
        { query: "VPC Gateway Endpoint S3 eliminate NAT Gateway data processing cost", title: "Gateway Endpoints for Object Storage — Zero Data Processing Fee", url: "https://docs.aws.amazon.com/vpc/latest/privatelink/vpc-endpoints-s3.html", snippet: "Gateway endpoints route private subnet object storage traffic directly on the cloud backbone with zero hourly or per-GB NAT Gateway data processing charges.", score: 0.96 },
        { query: "SOC2 CC6.7 internal microservice mTLS encryption in transit", title: "Enforcing Mutual TLS (mTLS) Between Internal FinTech Services", url: "https://istio.io/latest/docs/tasks/security/authentication/mtls-migration/", snippet: "Enable STRICT mTLS or native TLS 1.3 on internal ledger endpoints so sensitive financial payloads are never transmitted in cleartext across cluster subnets.", score: 0.92 }
      ],
      remediation_plan: [
        { priority: "P0", component: "vpc-routing", action: "Provision a VPC Gateway Endpoint for Object Storage across all private route tables.", impact: "Cuts ~$3,890/month in NAT + cross-AZ egress fees immediately", citation_url: "https://docs.aws.amazon.com/vpc/latest/privatelink/vpc-endpoints-s3.html" },
        { priority: "P0", component: "ledger-svc", action: "Upgrade Ledger service from HTTP :8080 to TLS 1.3 / STRICT mTLS on :8443 and drop plaintext listener.", impact: "Resolves SOC2 CC6.7 audit blocker", citation_url: "https://istio.io/latest/docs/tasks/security/authentication/mtls-migration/" },
        { priority: "P1", component: "aws_nat_gateway.shared", action: "Deploy regional per-AZ NAT gateways for non-storage egress.", impact: "Eliminates AZ-A failure cascading into AZ-B and AZ-C", citation_url: "https://docs.aws.amazon.com/vpc/latest/privatelink/vpc-endpoints-s3.html" }
      ],
      iac_patch_filename: "network-egress-fix.tf.diff",
      iac_patch_diff: `--- a/infra/network.tf
+++ b/infra/network.tf
@@ -1,6 +1,19 @@
+resource "aws_vpc_endpoint" "object_store_gateway" {
+  vpc_id            = aws_vpc.main.id
+  service_name      = "com.amazonaws.\${var.region}.s3"
+  vpc_endpoint_type = "Gateway"
+  route_table_ids   = aws_route_table.private[*].id
+  tags              = { ManagedBy = "SightOps", Savings = "Eliminates-NAT-Hairpin" }
+}
+
 resource "aws_nat_gateway" "shared" {
-  allocation_id = aws_eip.nat.id
-  subnet_id     = aws_subnet.public_az_a.id
-  # All AZ-B & AZ-C S3/Object-Storage traffic hairpins through single NAT!
+  count         = length(aws_subnet.public)
+  allocation_id = aws_eip.nat[count.index].id
+  subnet_id     = aws_subnet.public[count.index].id
 }`,
      runbook_commands: [
        "terraform plan -target=aws_vpc_endpoint.object_store_gateway",
        "terraform apply -target=aws_vpc_endpoint.object_store_gateway",
        "openssl s_client -connect ledger-svc.internal:8443 -tls1_3 < /dev/null"
      ]
    }
  }
];
