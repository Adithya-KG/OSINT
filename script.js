const state = {
  activeTool: "username",
  searchCount: 0,
  results: {
    username: [],
    domain: [],
    email: []
  },
  summaries: {
    username: [],
    domain: [],
    email: []
  },
  lastTargets: {
    username: "northline_ops",
    domain: "northline-research.net",
    email: "ops.recovery@example.com"
  }
};

const toolConfig = {
  username: {
    title: "Username Search",
    input: "#usernameInput",
    quickPlaceholder: "username or handle"
  },
  domain: {
    title: "Domain Lookup",
    input: "#domainInput",
    quickPlaceholder: "example.com"
  },
  email: {
    title: "Email Breach Checker",
    input: "#emailInput",
    quickPlaceholder: "name@example.com"
  }
};

const fallbackIconPaths = {
  copy: '<rect x="8" y="8" width="11" height="11" rx="2"></rect><path d="M5 16H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>',
  download: '<path d="M12 3v12"></path><path d="m7 10 5 5 5-5"></path><path d="M5 21h14"></path>',
  "file-down": '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><path d="M14 2v6h6"></path><path d="M12 11v6"></path><path d="m9 14 3 3 3-3"></path>',
  "globe-2": '<circle cx="12" cy="12" r="9"></circle><path d="M3 12h18"></path><path d="M12 3a14 14 0 0 1 0 18"></path><path d="M12 3a14 14 0 0 0 0 18"></path>',
  moon: '<path d="M21 14.5A8.5 8.5 0 0 1 9.5 3a7 7 0 1 0 11.5 11.5z"></path>',
  play: '<path d="M8 5v14l11-7z"></path>',
  radar: '<path d="M19 11a7 7 0 1 1-6-6"></path><path d="M12 12 21 3"></path><circle cx="12" cy="12" r="2"></circle><path d="M17 7a7 7 0 0 1 2 5"></path>',
  "scan-search": '<path d="M7 3H5a2 2 0 0 0-2 2v2"></path><path d="M17 3h2a2 2 0 0 1 2 2v2"></path><path d="M21 17v2a2 2 0 0 1-2 2h-2"></path><path d="M7 21H5a2 2 0 0 1-2-2v-2"></path><circle cx="11" cy="11" r="3"></circle><path d="m13 13 4 4"></path>',
  search: '<circle cx="11" cy="11" r="7"></circle><path d="m16 16 5 5"></path>',
  "shield-alert": '<path d="M20 13c0 5-3.5 7.5-8 9-4.5-1.5-8-4-8-9V5l8-3 8 3z"></path><path d="M12 8v4"></path><path d="M12 16h.01"></path>',
  "user-round-search": '<circle cx="10" cy="8" r="4"></circle><path d="M2 21a8 8 0 0 1 12-7"></path><circle cx="17" cy="17" r="3"></circle><path d="m19 19 3 3"></path>'
};

const qs = (selector) => document.querySelector(selector);
const qsa = (selector) => Array.from(document.querySelectorAll(selector));

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function hashValue(value) {
  return Array.from(value).reduce((hash, char) => (hash * 31 + char.charCodeAt(0)) % 9973, 17);
}

function selectedValues(name) {
  return qsa(`input[name="${name}"]:checked`).map((input) => input.value);
}

function iconRefresh() {
  if (window.lucide) {
    window.lucide.createIcons();
    return;
  }

  qsa("i[data-lucide]").forEach((node) => {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "2");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.innerHTML = fallbackIconPaths[node.dataset.lucide] || fallbackIconPaths.search;
    node.replaceWith(svg);
  });
}

function setTool(tool) {
  state.activeTool = tool;
  qsa("[data-tool-panel]").forEach((panel) => {
    panel.classList.toggle("active", panel.id === `${tool}Tool`);
  });
  qsa(".nav-item").forEach((button) => {
    button.classList.toggle("active", button.dataset.tool === tool);
  });

  const config = toolConfig[tool];
  const input = qs(config.input);
  qs("#toolTitle").textContent = config.title;
  qs("#quickTarget").placeholder = config.quickPlaceholder;
  qs("#quickTarget").value = input.value;

  if (tool === "domain") {
    requestAnimationFrame(drawDomainCanvas);
  }
}

function setLastScan(message) {
  const formatter = new Intl.DateTimeFormat(undefined, {
    hour: "2-digit",
    minute: "2-digit"
  });
  qs("#lastScan").textContent = `${message} - ${formatter.format(new Date())}`;
}

function updateSliderLabel(sliderId, labelId) {
  qs(labelId).textContent = `${qs(sliderId).value}%`;
}

function updateMetrics() {
  qs("#searchCount").textContent = state.searchCount;
  qs("#usernameHits").textContent = state.results.username.filter((item) => item.status === "Match").length;
  qs("#domainSignals").textContent = state.results.domain.length;
  qs("#breachFlags").textContent = state.results.email.filter((item) => item.severity !== "Low").length;
}

function renderResultList(containerId, results) {
  const container = qs(containerId);
  if (!results.length) {
    container.innerHTML = `
      <article class="empty-state">
        <strong>No results yet</strong>
        <p>Run a lookup to populate this panel.</p>
      </article>
    `;
    return;
  }

  container.innerHTML = results
    .map(
      (item) => `
      <article class="result-row">
        <div class="row-top">
          <strong>${escapeHtml(item.title)}</strong>
          <span class="severity ${item.severity}">${escapeHtml(item.severity)}</span>
        </div>
        <p>${escapeHtml(item.detail)}</p>
        <div class="row-meta">
          <span>${escapeHtml(item.source)}</span>
          <span>${escapeHtml(item.status)} - ${item.confidence}%</span>
        </div>
      </article>
    `
    )
    .join("");
}

function renderSummary(containerId, rows) {
  qs(containerId).innerHTML = rows
    .map(
      (row) => `
      <div class="summary-row">
        <span>${escapeHtml(row.label)}</span>
        <strong>${escapeHtml(row.value)}</strong>
      </div>
    `
    )
    .join("");
}

function platformUrl(platform, username) {
  const clean = encodeURIComponent(username.replace(/^@/, ""));
  const urls = {
    GitHub: `https://github.com/${clean}`,
    X: `https://x.com/${clean}`,
    Reddit: `https://www.reddit.com/user/${clean}`,
    Instagram: `https://www.instagram.com/${clean}/`,
    TikTok: `https://www.tiktok.com/@${clean}`,
    Medium: `https://medium.com/@${clean}`
  };
  return urls[platform] || `https://example.com/${clean}`;
}

function runUsernameSearch(rawUsername) {
  const username = rawUsername.trim().replace(/^@/, "") || "unknown_user";
  const platforms = selectedValues("platform");
  const depth = Number(qs("#usernameDepth").value);
  const base = hashValue(username);

  const results = platforms.map((platform, index) => {
    const confidence = Math.min(98, Math.max(35, (base + index * 17 + depth) % 100));
    const matched = confidence >= 52 || index === 0;
    return {
      title: `${platform} / @${username}`,
      detail: matched
        ? `Profile pattern found at ${platformUrl(platform, username)}`
        : "No strong profile pattern in the selected source set.",
      source: platform,
      status: matched ? "Match" : "Weak",
      severity: matched ? (confidence > 78 ? "High" : "Medium") : "Low",
      confidence
    };
  });

  state.lastTargets.username = username;
  state.results.username = results;
  state.summaries.username = [
    { label: "Username", value: `@${username}` },
    { label: "Platforms checked", value: String(platforms.length) },
    { label: "Matches", value: String(results.filter((item) => item.status === "Match").length) },
    { label: "Highest confidence", value: `${Math.max(...results.map((item) => item.confidence), 0)}%` }
  ];

  renderResultList("#usernameResults", results);
  renderSummary("#usernameSummary", state.summaries.username);
  completeLookup("Username search");
}

function cleanDomain(rawDomain) {
  return rawDomain
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/^www\./i, "")
    .split("/")[0]
    .toLowerCase();
}

function runDomainLookup(rawDomain) {
  const domain = cleanDomain(rawDomain) || "example.com";
  const scopes = selectedValues("domainScope");
  const depth = Number(qs("#domainDepth").value);
  const base = hashValue(domain);
  const tld = domain.split(".").pop() || "com";
  const domainRoot = domain.split(".")[0] || "example";

  const candidates = [
    {
      scope: "DNS",
      title: "A record",
      detail: `198.51.100.${(base % 180) + 10}`,
      severity: "Medium"
    },
    {
      scope: "WHOIS",
      title: "Registrar",
      detail: `${domainRoot.toUpperCase()} Registry Services - privacy protected`,
      severity: "Low"
    },
    {
      scope: "SSL",
      title: "Certificate",
      detail: `Issued for *.${domain}; expires in ${(base % 270) + 30} days`,
      severity: base % 4 === 0 ? "High" : "Medium"
    },
    {
      scope: "Subdomains",
      title: "Subdomain candidates",
      detail: `api.${domain}, login.${domain}, cdn.${domain}`,
      severity: depth > 70 ? "High" : "Medium"
    },
    {
      scope: "Headers",
      title: "HTTP headers",
      detail: "Security headers partially present; CSP review recommended.",
      severity: "Medium"
    },
    {
      scope: "Reputation",
      title: "Reputation",
      detail: `${tld.toUpperCase()} zone activity is stable with no current blocklist signal.`,
      severity: "Low"
    }
  ];

  const results = candidates
    .filter((item) => scopes.includes(item.scope))
    .map((item, index) => ({
      title: item.title,
      detail: item.detail,
      source: item.scope,
      status: "Signal",
      severity: item.severity,
      confidence: Math.min(98, Math.max(48, (base + depth + index * 11) % 100))
    }));

  state.lastTargets.domain = domain;
  state.results.domain = results;
  state.summaries.domain = [
    { label: "Domain", value: domain },
    { label: "Scopes checked", value: String(scopes.length) },
    { label: "Signals", value: String(results.length) },
    { label: "Highest severity", value: highestSeverity(results) }
  ];

  renderResultList("#domainResults", results);
  renderSummary("#domainSummary", state.summaries.domain);
  drawDomainCanvas();
  completeLookup("Domain lookup");
}

function runEmailCheck(rawEmail) {
  const email = rawEmail.trim().toLowerCase() || "unknown@example.com";
  const scopes = selectedValues("breachScope");
  const sensitivity = Number(qs("#emailDepth").value);
  const base = hashValue(email);
  const localPart = email.split("@")[0] || "unknown";
  const domain = email.split("@")[1] || "example.com";

  const candidates = [
    {
      scope: "Breaches",
      title: "Historical breach corpus",
      detail: `${localPart} appears in an account exposure index linked to ${domain}.`,
      severity: base % 3 === 0 ? "Critical" : "High"
    },
    {
      scope: "Pastes",
      title: "Paste references",
      detail: "One low-confidence text dump reference matches the address pattern.",
      severity: "Medium"
    },
    {
      scope: "Credentials",
      title: "Credential exposure",
      detail: base % 2 === 0 ? "Credential pair indicator detected without displaying secrets." : "No credential pair indicator in the local sample set.",
      severity: base % 2 === 0 ? "Critical" : "Low"
    },
    {
      scope: "Metadata",
      title: "Metadata reuse",
      detail: "Email domain and username pattern overlap with public profile metadata.",
      severity: sensitivity > 70 ? "High" : "Medium"
    }
  ];

  const results = candidates
    .filter((item) => scopes.includes(item.scope))
    .map((item, index) => ({
      title: item.title,
      detail: item.detail,
      source: item.scope,
      status: item.severity === "Low" ? "Clean" : "Flagged",
      severity: item.severity,
      confidence: Math.min(99, Math.max(42, (base + sensitivity + index * 13) % 100))
    }));

  const riskScore = Math.min(
    99,
    results.reduce((score, item) => score + (item.severity === "Critical" ? 28 : item.severity === "High" ? 18 : item.severity === "Medium" ? 10 : 3), 8)
  );

  state.lastTargets.email = email;
  state.results.email = results;
  state.summaries.email = [
    { label: "Email", value: email },
    { label: "Scopes checked", value: String(scopes.length) },
    { label: "Flags", value: String(results.filter((item) => item.status === "Flagged").length) },
    { label: "Exposure score", value: `${riskScore}/100` }
  ];

  qs("#breachGauge").textContent = riskScore;
  renderResultList("#emailResults", results);
  renderSummary("#emailSummary", state.summaries.email);
  completeLookup("Email check");
}

function highestSeverity(results) {
  const order = ["Critical", "High", "Medium", "Low"];
  return order.find((severity) => results.some((item) => item.severity === severity)) || "Low";
}

function completeLookup(label) {
  state.searchCount += 1;
  updateMetrics();
  setLastScan(label);
  renderReport();
}

function runActiveTool(target) {
  if (state.activeTool === "username") {
    qs("#usernameInput").value = target;
    runUsernameSearch(target);
  }
  if (state.activeTool === "domain") {
    qs("#domainInput").value = target;
    runDomainLookup(target);
  }
  if (state.activeTool === "email") {
    qs("#emailInput").value = target;
    runEmailCheck(target);
  }
}

function resultText(tool) {
  const config = toolConfig[tool];
  const lines = [`${config.title}: ${state.lastTargets[tool]}`];
  state.results[tool].forEach((item) => {
    lines.push(`- ${item.title}: ${item.status}, ${item.severity}, ${item.confidence}%`);
    lines.push(`  ${item.detail}`);
  });
  return lines.join("\n");
}

function reportText() {
  return `OSINT Lookup Report
Generated: ${new Date().toLocaleString()}

${resultText("username")}

${resultText("domain")}

${resultText("email")}`;
}

function renderReport() {
  qs("#reportPreview").textContent = reportText();
}

function downloadFile(filename, content, type = "text/plain") {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

async function copyText(button, text) {
  const original = button.innerHTML;
  try {
    if (!navigator.clipboard?.writeText) {
      throw new Error("Clipboard unavailable");
    }
    await navigator.clipboard.writeText(text);
    button.textContent = "Copied";
  } catch (error) {
    button.textContent = "Copy failed";
  }
  setTimeout(() => {
    button.innerHTML = original;
    iconRefresh();
  }, 1200);
}

function canvasSize(canvas) {
  const rect = canvas.getBoundingClientRect();
  const ratio = window.devicePixelRatio || 1;
  canvas.width = Math.max(1, Math.round(rect.width * ratio));
  canvas.height = Math.max(1, Math.round(rect.height * ratio));
  const context = canvas.getContext("2d");
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  return { width: rect.width, height: rect.height, context };
}

function drawDomainCanvas() {
  const canvas = qs("#domainCanvas");
  if (!canvas) return;
  const { width, height, context } = canvasSize(canvas);
  const domain = state.lastTargets.domain;
  const nodes = [
    { label: domain, x: 0.5, y: 0.48, color: "#0f8b8d" },
    { label: "DNS", x: 0.22, y: 0.28, color: "#3467b8" },
    { label: "WHOIS", x: 0.76, y: 0.3, color: "#c98312" },
    { label: "SSL", x: 0.3, y: 0.74, color: "#2f8f5b" },
    { label: "Subs", x: 0.72, y: 0.72, color: "#c94343" }
  ];

  context.clearRect(0, 0, width, height);
  context.lineCap = "round";
  nodes.slice(1).forEach((node) => {
    context.beginPath();
    context.moveTo(nodes[0].x * width, nodes[0].y * height);
    context.lineTo(node.x * width, node.y * height);
    context.strokeStyle = "rgba(98, 107, 121, 0.34)";
    context.lineWidth = 2;
    context.stroke();
  });

  nodes.forEach((node, index) => {
    const x = node.x * width;
    const y = node.y * height;
    const radius = index === 0 ? 22 : 16;
    context.beginPath();
    context.arc(x, y, radius + 8, 0, Math.PI * 2);
    context.fillStyle = `${node.color}22`;
    context.fill();
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fillStyle = node.color;
    context.fill();
    context.fillStyle = document.body.classList.contains("dark") ? "#f3f5f8" : "#171b22";
    context.font = "800 12px system-ui";
    context.textAlign = "center";
    context.fillText(node.label.length > 20 ? `${node.label.slice(0, 18)}...` : node.label, x, y + radius + 18);
  });
}

function bindEvents() {
  qsa(".nav-item").forEach((button) => {
    button.addEventListener("click", () => setTool(button.dataset.tool));
  });

  qs("#quickSearchForm").addEventListener("submit", (event) => {
    event.preventDefault();
    runActiveTool(qs("#quickTarget").value);
  });

  qs("#usernameForm").addEventListener("submit", (event) => {
    event.preventDefault();
    runUsernameSearch(qs("#usernameInput").value);
    qs("#quickTarget").value = qs("#usernameInput").value;
  });

  qs("#domainForm").addEventListener("submit", (event) => {
    event.preventDefault();
    runDomainLookup(qs("#domainInput").value);
    qs("#quickTarget").value = qs("#domainInput").value;
  });

  qs("#emailForm").addEventListener("submit", (event) => {
    event.preventDefault();
    runEmailCheck(qs("#emailInput").value);
    qs("#quickTarget").value = qs("#emailInput").value;
  });

  qsa("input[type='range']").forEach((range) => {
    range.addEventListener("input", () => {
      updateSliderLabel("#usernameDepth", "#usernameDepthValue");
      updateSliderLabel("#domainDepth", "#domainDepthValue");
      updateSliderLabel("#emailDepth", "#emailDepthValue");
    });
  });

  qsa("[data-copy]").forEach((button) => {
    button.addEventListener("click", () => copyText(button, resultText(button.dataset.copy)));
  });

  qs("#copyReport").addEventListener("click", () => {
    copyText(qs("#copyReport"), qs("#reportPreview").textContent);
  });

  qs("#downloadReport").addEventListener("click", () => {
    downloadFile("osint-lookup-report.txt", qs("#reportPreview").textContent);
  });

  qs("#downloadJson").addEventListener("click", () => {
    downloadFile("osint-lookup-results.json", JSON.stringify(state, null, 2), "application/json");
  });

  qs("#themeToggle").addEventListener("click", () => {
    document.body.classList.toggle("dark");
    localStorage.setItem("osint-toolkit-theme", document.body.classList.contains("dark") ? "dark" : "light");
    drawDomainCanvas();
  });

  window.addEventListener("resize", drawDomainCanvas);
}

function init() {
  if (localStorage.getItem("osint-toolkit-theme") === "dark") {
    document.body.classList.add("dark");
  }

  updateSliderLabel("#usernameDepth", "#usernameDepthValue");
  updateSliderLabel("#domainDepth", "#domainDepthValue");
  updateSliderLabel("#emailDepth", "#emailDepthValue");
  bindEvents();
  runUsernameSearch(qs("#usernameInput").value);
  runDomainLookup(qs("#domainInput").value);
  runEmailCheck(qs("#emailInput").value);
  state.searchCount = 0;
  updateMetrics();
  setTool("username");
  setLastScan("Ready");
  renderReport();
  iconRefresh();
}

document.addEventListener("DOMContentLoaded", init);
