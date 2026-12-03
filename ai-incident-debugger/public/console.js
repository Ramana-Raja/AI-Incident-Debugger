const byId = (id) => document.getElementById(id);
const apiBase = "/agents/incident-agent/incident-desk";
const scenarioList = byId("scenarios");
const description = byId("description");
const views = [...document.querySelectorAll("[data-view]")];
const nav = [...document.querySelectorAll("nav a")];
const steps = [...byId("steps").children];

let workspace = null;
let selected = "";
let busy = false;
let sending = false;
let connected = false;
let refreshTimer;
let refreshVersion = 0;
let previousResult = "";
let previousHistory = "";
let previousMessages = "";

function element(tag, value, className) {
  const node = document.createElement(tag);
  if (value !== undefined) node.textContent = value;
  if (className) node.className = className;
  return node;
}

async function api(endpoint, body) {
  const options = body === undefined ? {} : {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  };
  const response = await fetch(`${apiBase}/${endpoint}`, options);
  const result = await response.json().catch(() => null);
  if (!response.ok || !result) throw new Error(result?.error || "The local debugger is unavailable.");
  return result;
}

function showView() {
  if (location.hash === "#content") return;
  const page = views.find((view) => `#${view.dataset.view}` === location.hash) ?? views[0];
  views.forEach((view) => { view.hidden = view !== page; });
  nav.forEach((link) => {
    if (link.hash === `#${page.dataset.view}`) {
      link.setAttribute("aria-current", "page");
      byId("page-label").textContent = link.textContent.trim();
    } else link.removeAttribute("aria-current");
  });
}

function notice(message = "", reconnect = false) {
  byId("notice-text").textContent = message;
  byId("notice").hidden = !message;
  byId("retry").hidden = !reconnect;
}

function activeInvestigation() {
  const current = workspace?.currentInvestigation;
  return current && current.status !== "failed";
}

function renderControls() {
  const locked = busy || !!activeInvestigation() || !connected;
  for (const button of scenarioList.querySelectorAll("button")) button.disabled = locked;
  description.disabled = locked;
  byId("start").disabled = locked;
  byId("approve").disabled = busy || !connected;
  byId("reject").disabled = busy || !connected;
  byId("chat-service").disabled = sending || !connected;
  byId("chat-input").disabled = sending || !connected;
  byId("send").disabled = sending || !connected;
  byId("send").textContent = sending ? "Checking…" : "Send";
}

function chooseScenario(scenario) {
  selected = scenario.service;
  byId("selected-service").textContent = selected;
  description.value = scenario.description;
  byId("chat-service").value = selected;
  for (const button of scenarioList.querySelectorAll("button")) {
    button.setAttribute("aria-pressed", String(button.dataset.service === selected));
  }
}

function renderScenarios(scenarios) {
  const buttons = scenarios.map((scenario) => {
    const button = element("button", undefined, "scenario");
    button.type = "button";
    button.dataset.service = scenario.service;
    const heading = element("span", undefined, "scenario-top");
    const radio = element("span", undefined, "radio");
    radio.setAttribute("aria-hidden", "true");
    heading.append(radio, element("span", scenario.title, "scenario-title"));
    const metric = element("span", undefined, "scenario-metric");
    const [latest] = scenario.errorRates;
    const bars = element("span", undefined, "bars");
    bars.setAttribute("aria-hidden", "true");
    for (const value of [...scenario.errorRates].reverse()) {
      const bar = element("i");
      bar.style.height = `${Math.max(8, value * 150)}%`;
      bars.append(bar);
    }
    metric.append(element("span", latest === undefined ? "Unavailable" : `${Math.round(latest * 100)}% errors`), bars);
    button.append(heading, element("span", scenario.service, "scenario-name"), metric);
    button.addEventListener("click", () => chooseScenario(scenario));
    return button;
  });
  scenarioList.replaceChildren(...buttons);
  byId("chat-service").replaceChildren(...scenarios.map(({ service }) => {
    const option = element("option", service);
    option.value = service;
    return option;
  }));
  chooseScenario(scenarios.find(({ service }) => service === workspace.currentInvestigation?.service) ?? scenarios[0]);
}

function renderProgress(current, latest) {
  const states = {
    collecting: ["Collecting", "active", 0],
    diagnosing: ["Analyzing", "active", 1],
    review: ["Needs approval", "review", 2],
    finishing: ["Saving report", "active", 3],
    failed: ["Failed", "failed", 0],
    complete: ["Complete", "complete", 4],
    idle: ["Ready", "", 0],
  };
  const [label, tone, active] = states[current?.status ?? (latest ? "complete" : "idle")] ?? states.idle;
  const pill = byId("workflow-status");
  if (pill.textContent !== label) pill.textContent = label;
  pill.dataset.tone = tone;
  byId("workflow-caption").textContent = current?.service ?? latest?.service ?? "Run a scenario to track its progress here.";
  steps.forEach((step, index) => {
    const done = index < active;
    const running = !!current && current.status !== "failed" && index === active;
    step.dataset.status = done ? "done" : "pending";
    if (running) step.setAttribute("aria-current", "step");
    else step.removeAttribute("aria-current");
    step.querySelector(".step-dot").textContent = done ? "✓" : "";
    step.querySelector("small").textContent = done ? "Done" : running ? "Current" : "";
  });
}

function findings(record) {
  const grid = element("div", undefined, "result-grid");
  const parts = [
    ["Reported symptoms", record.description],
    ["Diagnosis", record.diagnosis],
    ["Proposed remediation", record.remediation],
    ["Evidence", record.evidence],
    ["Outcome", record.remediationResult ?? (record.decision === "rejected" ? "Remediation rejected. No action was applied." : "")],
  ];
  for (const [heading, content] of parts) {
    if (!content?.length) continue;
    const section = element("section", undefined, "finding");
    section.append(element("h3", heading));
    if (Array.isArray(content)) {
      const list = element("ul");
      list.append(...content.map((line) => element("li", line)));
      section.append(list);
    } else section.append(element("p", content));
    grid.append(section);
  }
  return grid;
}

function renderResult(current, latest) {
  const review = current?.status === "review";
  const failed = current?.status === "failed";
  const finished = !current && latest;
  const result = byId("result");
  result.hidden = !(review || failed || finished);
  byId("decision-actions").hidden = !review;
  byId("view-history").hidden = !finished;
  if (result.hidden) return;
  const record = current ?? latest;
  const key = `${record.instanceId ?? record.id}:${current?.status ?? latest.decision}`;
  if (key === previousResult) return;
  previousResult = key;
  byId("result-title").textContent = review ? "Review remediation" : failed ? "Investigation failed" : "Investigation report";
  byId("result-caption").textContent = review
    ? `${record.service} · Workflow paused for your decision`
    : failed ? "The workflow stopped before producing a report. Run the investigation again."
    : `${record.service} · ${record.decision === "approved" ? "Approved" : "Rejected"}`;
  byId("result-content").replaceChildren(findings(record));
  if (review && !views[0].hidden) result.scrollIntoView({ block: "nearest" });
}

function renderHistory(incidents) {
  const key = incidents.map(({ id }) => id).join();
  if (key === previousHistory && byId("history-list").childElementCount) return;
  previousHistory = key;
  const entries = incidents.map((incident) => {
    const entry = element("details", undefined, "card history-entry");
    const summary = element("summary");
    const info = element("span");
    const time = element("time", new Date(incident.timestamp).toLocaleString());
    time.dateTime = incident.timestamp;
    const badge = element("span", incident.decision === "approved" ? "Approved" : "Rejected", "pill");
    badge.dataset.tone = incident.decision === "approved" ? "complete" : "failed";
    info.append(element("strong", incident.service), badge, time);
    summary.append(info);
    entry.append(summary, findings(incident));
    return entry;
  });
  byId("history-list").replaceChildren(...(entries.length
    ? entries
    : [element("p", "Completed investigations will appear here.", "card muted")]));
}

function renderMessages(messages = []) {
  const key = JSON.stringify(messages);
  if (key === previousMessages) return;
  previousMessages = key;
  const log = byId("messages");
  const bubbles = messages.map(({ role, content }) => {
    const bubble = element("div", undefined, `message ${role}`);
    bubble.append(element("strong", role === "user" ? "You" : "Assistant"), element("p", content));
    return bubble;
  });
  log.replaceChildren(...(bubbles.length
    ? bubbles
    : [element("p", "Ask about the symptoms, logs, or recent deployments for a sample service.", "muted")]));
  log.scrollTop = log.scrollHeight;
}

async function refresh() {
  clearTimeout(refreshTimer);
  const version = ++refreshVersion;
  try {
    const data = await api("state");
    if (version !== refreshVersion) return;
    workspace = data;
    connected = true;
    if (!byId("retry").hidden) notice();
    byId("mode").dataset.tone = "connected";
    byId("mode-label").textContent = data.demo ? "Local simulation" : "Workers AI";
    byId("assistant-caption").textContent = data.demo
      ? "Local simulation summarizes the selected scenario using sample evidence."
      : "Ask Workers AI about the evidence for a simulated service.";
    if (!selected) renderScenarios(data.scenarios);
    const [latest] = data.incidents;
    renderProgress(data.currentInvestigation, latest);
    renderResult(data.currentInvestigation, latest);
    renderHistory(data.incidents);
    renderMessages(data.messages);
    if (activeInvestigation()) refreshTimer = setTimeout(refresh, 1200);
  } catch (error) {
    if (version !== refreshVersion) return;
    connected = false;
    byId("mode").dataset.tone = "offline";
    byId("mode-label").textContent = "Offline";
    notice(error.message, true);
    if (activeInvestigation()) refreshTimer = setTimeout(refresh, 3000);
  }
  renderControls();
}

async function update(endpoint, data) {
  busy = true;
  notice();
  renderControls();
  try {
    await api(endpoint, data);
    await refresh();
  } catch (error) {
    await refresh();
    if (connected) notice(error.message);
  } finally {
    busy = false;
    renderControls();
  }
}

byId("start-form").addEventListener("submit", (event) => {
  event.preventDefault();
  if (!selected || busy || activeInvestigation() || !connected) return;
  update("investigations", { service: selected, description: description.value.trim() });
});

for (const approved of [true, false]) {
  byId(approved ? "approve" : "reject").addEventListener("click", () => {
    if (busy || !connected || workspace.currentInvestigation?.status !== "review") return;
    update("decisions", { instanceId: workspace.currentInvestigation.instanceId, approved });
  });
}

byId("chat-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const input = byId("chat-input");
  const message = input.value.trim();
  if (!message || sending || !connected) return;
  sending = true;
  notice();
  renderControls();
  try {
    const { messages } = await api("chat", { service: byId("chat-service").value, message });
    input.value = "";
    renderMessages(messages);
    await refresh();
  } catch (error) {
    notice(error.message);
  } finally {
    sending = false;
    renderControls();
    if (!views[2].hidden) input.focus();
  }
});

byId("retry").addEventListener("click", refresh);
window.addEventListener("hashchange", showView);
showView();
refresh();
