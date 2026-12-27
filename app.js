(() => {
  const scenarios = window.SIGHTOPS_SCENARIOS || [];
  const state = {
    selectedScenarioId: scenarios[0]?.id || null,
    imageDataUrl: "",
    imageLabel: "Built-in Blueprint",
    backendOnline: false,
    backendHealth: null,
    lastReport: null,
  };

  const els = {
    backendStatusPill: document.getElementById("backendStatusPill"),
    backendStatusText: document.getElementById("backendStatusText"),
    toggleKeysBtn: document.getElementById("toggleKeysBtn"),
    closeKeysBtn: document.getElementById("closeKeysBtn"),
    keysDrawer: document.getElementById("keysDrawer"),
    backendUrlInput: document.getElementById("backendUrlInput"),
    nvidiaKeyInput: document.getElementById("nvidiaKeyInput"),
    nebiusKeyInput: document.getElementById("nebiusKeyInput"),
    tavilyKeyInput: document.getElementById("tavilyKeyInput"),
    modeSelect: document.getElementById("modeSelect"),
    recheckBackendBtn: document.getElementById("recheckBackendBtn"),
    exportRfcBtn: document.getElementById("exportRfcBtn"),
    exportJsonBtn: document.getElementById("exportJsonBtn"),
    scenarioPills: document.getElementById("scenarioPills"),
    blueprintCanvas: document.getElementById("blueprintCanvas"),
    previewImage: document.getElementById("previewImage"),
    imageUploadInput: document.getElementById("imageUploadInput"),
    imageMetaText: document.getElementById("imageMetaText"),
    inputBadge: document.getElementById("inputBadge"),
    contextNotesInput: document.getElementById("contextNotesInput"),
    iacInput: document.getElementById("iacInput"),
    runAuditBtn: document.getElementById("runAuditBtn"),
    runModeHint: document.getElementById("runModeHint"),
    auditAlert: document.getElementById("auditAlert"),
    kpiScore: document.getElementById("kpiScore"),
    kpiScoreSub: document.getElementById("kpiScoreSub"),
    kpiBlast: document.getElementById("kpiBlast"),
    kpiFindingsSub: document.getElementById("kpiFindingsSub"),
    kpiSavings: document.getElementById("kpiSavings"),
    kpiHash: document.getElementById("kpiHash"),
    kpiModeSub: document.getElementById("kpiModeSub"),
    verdictText: document.getElementById("verdictText"),
    executionBadge: document.getElementById("executionBadge"),
    topologyGraphBox: document.getElementById("topologyGraphBox"),
    findingsList: document.getElementById("findingsList"),
    patchFilename: document.getElementById("patchFilename"),
    copyPatchBtn: document.getElementById("copyPatchBtn"),
    patchDiffBox: document.getElementById("patchDiffBox"),
    runbookList: document.getElementById("runbookList"),
    citationsList: document.getElementById("citationsList"),
    traceJsonBox: document.getElementById("traceJsonBox"),
    stages: [
      document.getElementById("stage1Card"),
      document.getElementById("stage2Card"),
      document.getElementById("stage3Card"),
      document.getElementById("stage4Card"),
    ],
  };

  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function showAlert(msg, isErr = false) {
    if (!msg) {
      els.auditAlert.classList.add("hidden");
      els.auditAlert.textContent = "";
      return;
    }
    els.auditAlert.textContent = msg;
    els.auditAlert.classList.remove("hidden");
    els.auditAlert.classList.toggle("alert-error", isErr);
  }

  function setStageState(idx, mode) {
    els.stages.forEach((el, i) => {
      el.classList.remove("active", "done");
      if (mode === "done-all" || i < idx) el.classList.add("done");
      else if (i === idx && mode === "active") el.classList.add("active");
    });
  }

  async function sha256Hex(text) {
    const data = new TextEncoder().encode(text);
    const buf = await crypto.subtle.digest("SHA-256", data);
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }

  function getBackendBase() {
    const custom = els.backendUrlInput.value.trim();
    if (custom) return custom.replace(/\/$/, "");
    if (window.location.protocol.startsWith("http") && !window.location.hostname.endsWith("github.io")) {
      return window.location.origin;
    }
    return "";
  }

  async function checkBackendHealth() {
    const base = getBackendBase();
    if (!base) {
      state.backendOnline = false;
      els.backendStatusPill.className = "status-pill status-sim";
      els.backendStatusText.textContent = "Static Studio · Local Preview Ready";
      els.runModeHint.textContent = "Connect a Nebius AI Cloud backend URL in Live API Settings or run Local Verification Preview";
      return;
    }
    try {
      const controller = new AbortController();
      const t = setTimeout(() => controller.abort(), 2500);
      const res = await fetch(`${base}/api/health`, { signal: controller.signal });
      clearTimeout(t);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const health = await res.json();
      state.backendOnline = true;
      state.backendHealth = health;
      const p = health.configured_providers || {};
      const liveReady = p.nebius_token_factory_direct || p.nvidia_nemotron_3_5_super_vl;
      els.backendStatusPill.className = `status-pill ${liveReady ? "status-live" : "status-sim"}`;
      els.backendStatusText.textContent = liveReady
        ? `Nebius AI Cloud Live (${health.cloud_region || "eu-north1"})`
        : `Nebius Backend Connected (Keys Pending)`;
      els.runModeHint.textContent = liveReady
        ? "Live 4-stage cloud inference ready via Nebius AI Cloud + Nemotron 3.5 Super VL + Tavily"
        : "Backend connected — supply API keys in Live API Settings or run Local Verification Preview";
    } catch {
      state.backendOnline = false;
      els.backendStatusPill.className = "status-pill status-sim";
      els.backendStatusText.textContent = "Local Verification Mode";
      els.runModeHint.textContent = "No live backend reachable — using deterministic local verification preview";
    }
  }

  function renderScenarioButtons() {
    els.scenarioPills.innerHTML = scenarios
      .map(
        (s) =>
          `<button class="scenario-btn ${s.id === state.selectedScenarioId ? "active" : ""}" data-id="${esc(s.id)}" type="button">${esc(s.name)}</button>`
      )
      .join("");
    els.scenarioPills.querySelectorAll(".scenario-btn").forEach((btn) => {
      btn.addEventListener("click", () => loadScenario(btn.dataset.id));
    });
  }

  function loadScenario(id) {
    const sc = scenarios.find((s) => s.id === id);
    if (!sc) return;
    state.selectedScenarioId = sc.id;
    renderScenarioButtons();

    const canvas = els.blueprintCanvas;
    const ctx = canvas.getContext("2d");
    sc.renderCanvas(ctx, canvas.width, canvas.height);
    state.imageDataUrl = canvas.toDataURL("image/png");
    state.imageLabel = sc.name;

    els.previewImage.src = state.imageDataUrl;
    els.inputBadge.textContent = sc.badge;
    els.imageMetaText.textContent = `960×540 PNG (${Math.round(state.imageDataUrl.length / 1024)} KB) · Ready for Nemotron 3.5 Super VL`;
    els.contextNotesInput.value = sc.notes;
    els.iacInput.value = sc.iac;
    showAlert("");
  }

  function renderTopologySvg(nodes, edges) {
    if (!nodes || !nodes.length) {
      els.topologyGraphBox.innerHTML = `<div class="empty-state">No visual topology nodes returned.</div>`;
      return;
    }
    const w = 840;
    const h = 235;
    const count = nodes.length;
    const coords = {};

    nodes.forEach((n, idx) => {
      const col = idx % 3;
      const row = Math.floor(idx / 3);
      const x = 135 + col * 285 + (row === 1 && count === 5 ? 110 : 0);
      const y = row === 0 ? 64 : 172;
      coords[n.id] = { x: Math.min(w - 115, x), y };
    });

    const riskColor = (r) => (r === "critical" ? "#ef4444" : r === "warning" ? "#fbbf24" : "#22c55e");
    const riskFill = (r) => (r === "critical" ? "#2b1116" : r === "warning" ? "#261f0e" : "#0f2419");

    const edgeSvg = (edges || [])
      .map((e) => {
        const a = coords[e.from];
        const b = coords[e.to];
        if (!a || !b) return "";
        const mx = (a.x + b.x) / 2;
        const my = (a.y + b.y) / 2;
        const proto = String(e.protocol || "").slice(0, 14);
        const pillW = Math.max(48, proto.length * 6.5 + 12);
        return `
          <line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="rgba(148,163,184,0.48)" stroke-width="2" stroke-dasharray="5 4" />
          ${proto ? `<rect x="${(mx - pillW / 2).toFixed(1)}" y="${(my - 10).toFixed(1)}" width="${pillW.toFixed(1)}" height="18" rx="5" fill="#070b14" stroke="rgba(148,163,184,0.28)" stroke-width="1" />
          <text x="${mx.toFixed(1)}" y="${(my + 2).toFixed(1)}" text-anchor="middle" fill="#cbd5e1" font-size="9.5" font-family="monospace">${esc(proto)}</text>` : ""}
        `;
      })
      .join("");

    const nodeSvg = nodes
      .map((n) => {
        const c = coords[n.id];
        const stroke = riskColor(n.risk);
        const fill = riskFill(n.risk);
        const rawLabel = String(n.label || "");
        const displayLabel = rawLabel.length > 26 ? rawLabel.slice(0, 25) + "…" : rawLabel;
        return `
          <g>
            <rect x="${c.x - 100}" y="${c.y - 30}" width="200" height="60" rx="10" fill="${fill}" stroke="${stroke}" stroke-width="2" />
            <text x="${c.x}" y="${c.y - 6}" text-anchor="middle" fill="#f8fafc" font-size="11.5" font-weight="700" font-family="Segoe UI, sans-serif">${esc(displayLabel)}</text>
            <text x="${c.x}" y="${c.y + 13}" text-anchor="middle" fill="${stroke}" font-size="9.5" font-weight="700" font-family="monospace">${esc((n.layer || "NODE").toUpperCase())} · ${esc((n.risk || "info").toUpperCase())}</text>
          </g>
        `;
      })
      .join("");

    els.topologyGraphBox.innerHTML = `
      <svg viewBox="0 0 ${w} ${h}" role="img" aria-label="Risk-annotated architecture topology">
        ${edgeSvg}
        ${nodeSvg}
      </svg>
    `;
  }

  function renderDiffHtml(diffText) {
    return esc(diffText)
      .split("\n")
      .map((line) => {
        if (line.startsWith("+") && !line.startsWith("+++")) return `<span class="diff-add">${line}</span>`;
        if (line.startsWith("-") && !line.startsWith("---")) return `<span class="diff-del">${line}</span>`;
        return line;
      })
      .join("\n");
  }

  function renderReport(report, isLive) {
    state.lastReport = report;
    const vision = report.vision || {};
    const synth = report.synthesis || {};
    const citations = report.tavily_citations || [];

    const score = Number(synth.resilience_score ?? 50);
    els.kpiScore.textContent = `${score} / 100`;
    els.kpiScore.style.color = score < 50 ? "#ef4444" : score < 75 ? "#fbbf24" : "#22c55e";
    els.kpiScoreSub.textContent = vision.scene_type ? `Scene: ${vision.scene_type}` : "Architecture grade";

    const grade = synth.blast_radius_grade || "HIGH";
    els.kpiBlast.textContent = grade;
    els.kpiBlast.style.color = grade === "CRITICAL" ? "#ef4444" : grade === "HIGH" ? "#fbbf24" : "#22c55e";
    els.kpiFindingsSub.textContent = `${(vision.visual_findings || []).length} visual findings detected`;

    els.kpiSavings.textContent = `$${Number(synth.estimated_monthly_savings_usd || 0).toLocaleString()}/mo`;
    els.kpiHash.textContent = (report.audit_receipt_sha256 || "").slice(0, 14) + "...";
    els.kpiHash.title = report.audit_receipt_sha256 || "";
    els.kpiModeSub.textContent = isLive ? "Live Nebius Cloud" : "Local Verification Preview";

    els.verdictText.textContent = synth.executive_verdict || vision.summary || "Audit completed.";
    els.executionBadge.textContent = isLive ? "LIVE NEBIUS CLOUD + NEMOTRON VL" : "LOCAL DETERMINISTIC PREVIEW";

    renderTopologySvg(vision.nodes || [], vision.edges || []);

    // Findings + Remediation Plan
    const fHtml = (vision.visual_findings || [])
      .map(
        (f) => `
        <div class="finding-card sev-${esc(f.severity)}">
          <div><span class="sev-tag tag-${esc(f.severity)}">${esc(f.severity)}</span><strong>${esc(f.title)}</strong> <span class="muted small mono">(${esc(f.affected_component)})</span></div>
          <p class="muted small" style="margin-top:4px"><strong>Visual Evidence:</strong> ${esc(f.evidence_from_image)}</p>
        </div>`
      )
      .join("");

    const planHtml = (synth.remediation_plan || [])
      .map(
        (p) => `
        <div class="finding-card sev-${esc(p.priority)}">
          <div><span class="sev-tag tag-${esc(p.priority)}">${esc(p.priority)}</span><strong>${esc(p.component)}</strong> — ${esc(p.action)}</div>
          <p class="muted small" style="margin-top:4px"><strong>Impact:</strong> ${esc(p.impact)}</p>
        </div>`
      )
      .join("");

    els.findingsList.innerHTML = `
      <h3>Visual Evidence Findings (Nemotron 3.5 Super VL)</h3>
      ${fHtml || '<div class="empty-state">No findings.</div>'}
      <h3 style="margin-top:10px">Prioritized Remediation Plan (Nebius Token Factory)</h3>
      ${planHtml || '<div class="empty-state">No remediation steps.</div>'}
    `;

    // IaC Patch & Runbook
    els.patchFilename.textContent = synth.iac_patch_filename || "remediation.diff";
    els.patchDiffBox.innerHTML = renderDiffHtml(synth.iac_patch_diff || "// No patch generated");
    els.copyPatchBtn.disabled = !synth.iac_patch_diff;
    els.runbookList.innerHTML = (synth.runbook_commands || [])
      .map((cmd) => `<li>${esc(cmd)}</li>`)
      .join("");

    // Tavily Citations
    els.citationsList.innerHTML = citations.length
      ? citations
          .map(
            (c) => `
          <div class="finding-card">
            <div><strong>${esc(c.title)}</strong> <span class="chip" style="margin-left:6px">score ${esc(c.score)}</span></div>
            <p class="muted small" style="margin:4px 0">${esc(c.snippet)}</p>
            <a class="cite-link" href="${esc(c.url)}" target="_blank" rel="noopener noreferrer">${esc(c.url)}</a>
          </div>`
          )
          .join("")
      : `<div class="empty-state">No external citations returned (supply TAVILY_API_KEY for live web grounding).</div>`;

    // Full Trace & Receipt
    els.traceJsonBox.textContent = JSON.stringify(
      {
        mode: isLive ? "live_nebius_cloud" : "local_deterministic_preview",
        audit_receipt_sha256: report.audit_receipt_sha256,
        audited_at: report.audited_at,
        cloud_region: report.cloud_region,
        pipeline_trace: report.pipeline_trace,
      },
      null,
      2
    );

    els.exportRfcBtn.disabled = false;
    els.exportJsonBtn.disabled = false;
  }

  async function buildLocalPreviewReport() {
    const sc = scenarios.find((s) => s.id === state.selectedScenarioId) || scenarios[0];
    const iacText = els.iacInput.value || "";
    const extraFindings = [];
    if (/0\.0\.0\.0:5432/i.test(iacText) && sc.id !== "checkout-spof") {
      extraFindings.push({
        severity: "critical",
        title: "Detected 0.0.0.0:5432 Public Database Port in Attached IaC",
        evidence_from_image: "Static IaC guard cross-checked against uploaded visual diagram",
        affected_component: "database",
      });
    }
    const base = sc.localAudit;
    const vision = {
      scene_type: sc.sceneType,
      summary: base.summary,
      nodes: base.nodes,
      edges: base.edges,
      visual_findings: [...extraFindings, ...base.visual_findings],
    };
    const synthesis = {
      resilience_score: base.resilience_score,
      blast_radius_grade: base.blast_radius_grade,
      estimated_monthly_savings_usd: base.estimated_monthly_savings_usd,
      executive_verdict: base.executive_verdict,
      remediation_plan: base.remediation_plan,
      iac_patch_filename: base.iac_patch_filename,
      iac_patch_diff: base.iac_patch_diff,
      runbook_commands: base.runbook_commands,
    };
    const imgHash = (await sha256Hex(state.imageDataUrl)).slice(0, 16);
    const payload = {
      audited_at: new Date().toISOString(),
      cloud_region: "local-preview (deploy target: nebius-eu-north1)",
      image_sha256: imgHash,
      vision,
      tavily_citations: base.citations,
      synthesis,
      pipeline_trace: [
        { stage: "1_vision_parse", provider: "Local Preview (Target: NVIDIA Nemotron 3.5 Super VL)", model: "nvidia/nemotron-3.5-super-vl-120b-a12b", status: "preview_deterministic" },
        { stage: "2_tavily_grounding", provider: "Local Preview (Target: Tavily Search API)", citations: base.citations.length, status: "preview_deterministic" },
        { stage: "3_nebius_remediation_synthesis", provider: "Local Preview (Target: Nebius Token Factory Direct API)", endpoint: "https://api.tokenfactory.nebius.com/v1/chat/completions", status: "preview_deterministic" },
      ],
    };
    payload.audit_receipt_sha256 = await sha256Hex(JSON.stringify(payload));
    return payload;
  }

  async function runAudit() {
    if (!state.imageDataUrl) {
      showAlert("Select a built-in blueprint or upload a PNG/JPG diagram first.", true);
      return;
    }
    showAlert("");
    els.runAuditBtn.disabled = true;
    els.runAuditBtn.textContent = "Running 4-Stage Audit...";
    setStageState(0, "active");

    const mode = els.modeSelect.value;
    const base = getBackendBase();
    const hasSessionKeys = Boolean(els.nebiusKeyInput.value.trim() || els.nvidiaKeyInput.value.trim());
    const hasServerKeys = Boolean(
      state.backendHealth?.configured_providers?.nebius_token_factory_direct ||
      state.backendHealth?.configured_providers?.nvidia_nemotron_3_5_super_vl
    );
    const shouldCallLive =
      mode === "live" || (mode === "auto" && state.backendOnline && (hasSessionKeys || hasServerKeys));

    try {
      if (shouldCallLive) {
        if (!base) throw new Error("Set your Nebius AI Cloud Backend URL in Live API Settings first.");
        const res = await fetch(`${base}/api/audit`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            image_data_url: state.imageDataUrl,
            context_notes: els.contextNotesInput.value,
            iac_snippet: els.iacInput.value,
            nebius_api_key: els.nebiusKeyInput.value.trim() || null,
            nvidia_api_key: els.nvidiaKeyInput.value.trim() || null,
            tavily_api_key: els.tavilyKeyInput.value.trim() || null,
          }),
        });
        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.detail || `Backend returned HTTP ${res.status}`);
        }
        const liveReport = await res.json();
        setStageState(4, "done-all");
        renderReport(liveReport, true);
      } else {
        // Quick staged progression for deterministic local verification preview
        for (let i = 0; i < 4; i++) {
          setStageState(i, "active");
          await new Promise((r) => setTimeout(r, 140));
        }
        const preview = await buildLocalPreviewReport();
        setStageState(4, "done-all");
        renderReport(preview, false);
      }
    } catch (err) {
      showAlert(err.message || "Audit failed.", true);
      setStageState(-1, "");
    } finally {
      els.runAuditBtn.disabled = false;
      els.runAuditBtn.textContent = "Run 4-Stage Visual Audit";
    }
  }

  function downloadFile(filename, content, mime) {
    const blob = new Blob([content], { type: mime });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  function exportMarkdownRfc() {
    if (!state.lastReport) return;
    const r = state.lastReport;
    const md = [
      `# SightOps Architecture & Incident Audit RFC`,
      ``,
      `- **Audited At:** ${r.audited_at}`,
      `- **SHA-256 Receipt:** \`${r.audit_receipt_sha256}\``,
      `- **Resilience Score:** ${r.synthesis.resilience_score}/100 (${r.synthesis.blast_radius_grade})`,
      `- **Estimated Monthly Savings:** $${r.synthesis.estimated_monthly_savings_usd}/mo`,
      ``,
      `## Executive Verdict`,
      r.synthesis.executive_verdict,
      ``,
      `## Visual Findings (NVIDIA Nemotron 3.5 Super VL)`,
      ...(r.vision.visual_findings || []).map((f) => `- **[${f.severity.toUpperCase()}] ${f.title}** (${f.affected_component}): ${f.evidence_from_image}`),
      ``,
      `## Remediation Plan (Nebius Token Factory Direct)`,
      ...(r.synthesis.remediation_plan || []).map((p) => `- **${p.priority} · ${p.component}:** ${p.action} — _${p.impact}_`),
      ``,
      `## Executable IaC Patch (\`${r.synthesis.iac_patch_filename}\`)`,
      "```diff",
      r.synthesis.iac_patch_diff,
      "```",
      ``,
      `## Verification Runbook`,
      "```bash",
      ...(r.synthesis.runbook_commands || []),
      "```",
    ].join("\n");
    downloadFile(`sightops-rfc-${Date.now()}.md`, md, "text/markdown");
  }

  // Event wiring
  els.toggleKeysBtn.addEventListener("click", () => els.keysDrawer.classList.toggle("hidden"));
  els.closeKeysBtn.addEventListener("click", () => els.keysDrawer.classList.add("hidden"));
  els.recheckBackendBtn.addEventListener("click", checkBackendHealth);
  els.runAuditBtn.addEventListener("click", runAudit);
  els.exportRfcBtn.addEventListener("click", exportMarkdownRfc);
  els.exportJsonBtn.addEventListener("click", () => {
    if (!state.lastReport) return;
    downloadFile(`sightops-receipt-${Date.now()}.json`, JSON.stringify(state.lastReport, null, 2), "application/json");
  });

  els.copyPatchBtn.addEventListener("click", async () => {
    if (!state.lastReport?.synthesis?.iac_patch_diff) return;
    const orig = els.copyPatchBtn.textContent;
    try {
      await navigator.clipboard.writeText(state.lastReport.synthesis.iac_patch_diff);
      els.copyPatchBtn.textContent = "Copied!";
      setTimeout(() => (els.copyPatchBtn.textContent = orig), 1400);
    } catch {
      els.copyPatchBtn.textContent = "Copy failed";
    }
  });

  document.querySelectorAll(".rtab").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".rtab").forEach((b) => b.classList.toggle("active", b === btn));
      document.querySelectorAll(".rpanel").forEach((p) => p.classList.toggle("active", p.id === `rtab-${btn.dataset.rtab}`));
    });
  });

  els.imageUploadInput.addEventListener("change", (ev) => {
    const file = ev.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      state.imageDataUrl = String(reader.result || "");
      state.imageLabel = file.name;
      els.previewImage.src = state.imageDataUrl;
      els.inputBadge.textContent = "Custom Upload";
      els.imageMetaText.textContent = `${file.name} (${Math.round(file.size / 1024)} KB) · Ready for Nemotron 3.5 Super VL`;
    };
    reader.readAsDataURL(file);
  });

  // Initialize first blueprint + check backend
  window.addEventListener("DOMContentLoaded", async () => {
    if (scenarios.length) loadScenario(scenarios[0].id);
    await checkBackendHealth();
    // Auto-run deterministic initial preview if ?autorun=1 or first load
    await runAudit();
    window.__sightopsReady = true;
  });
})();
