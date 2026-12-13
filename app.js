const STORAGE_KEY = "rollready_custom_config_v1";

let appConfig = null;
let liveTelemetry = null;
let rawWeatherData = null;

const OPERATORS = {
  ">": (a, b) => a > b,
  "<": (a, b) => a < b,
  ">=": (a, b) => a >= b,
  "<=": (a, b) => a <= b,
  "==": (a, b) => a === b
};

const PREFERRED_LABELS = {
  ">": "≤",
  ">=": "<",
  "<": "≥",
  "<=": ">",
  "==": "≠"
};

const SEVERITY_RANK = {
  danger: 3,
  caution: 2,
  safe: 1
};

async function initApp() {
  try {
    const savedConfig = localStorage.getItem(STORAGE_KEY);
    if (savedConfig) {
      appConfig = JSON.parse(savedConfig);
      updateConfigSourceBadge("[CUSTOMIZED IN BROWSER]");
    } else {
      await loadDefaultConfigFromDisk();
    }

    syncUIWithConfig();
    await fetchAndRenderLiveWeather();
  } catch (error) {
    renderError(error.message);
  }
}

async function loadDefaultConfigFromDisk() {
  const configResponse = await fetch(`./config.json?t=${Date.now()}`);
  if (!configResponse.ok) throw new Error("Unable to load config.json");
  appConfig = await configResponse.json();
  updateConfigSourceBadge("[FILE: config.json]");
}

function updateConfigSourceBadge(text) {
  const badge = document.getElementById("config-source-badge");
  if (badge) badge.textContent = text;
}

function syncUIWithConfig() {
  applyAccessibilityDefaults(appConfig.accessibilityDefaults);
  document.getElementById("profile-subtitle").textContent =
    `${appConfig.profileName} • Location: ${appConfig.location.city}`;
  renderPreferencesForm();
}

function applyAccessibilityDefaults(defaults = {}) {
  setToggleState("toggle-contrast", "high-contrast", "High Contrast", Boolean(defaults.highContrast));
  setToggleState("toggle-text", "large-text", "Large Text", Boolean(defaults.largeText));
}

function setToggleState(buttonId, className, label, isEnabled) {
  const btn = document.getElementById(buttonId);
  document.body.classList.toggle(className, isEnabled);
  btn.setAttribute("aria-pressed", String(isEnabled));
  btn.textContent = `${label}: ${isEnabled ? "On" : "Off"}`;
}

function renderPreferencesForm() {
  document.getElementById("pref-profile-name").value = appConfig.profileName;
  const container = document.getElementById("pref-rules-container");
  container.innerHTML = "";

  appConfig.rules.forEach((rule, index) => {
    if (rule.unit === "flag") return;

    const wrapper = document.createElement("label");
    wrapper.innerHTML = `
      <span>${rule.label} (Alert if ${rule.operator} ${rule.unit})</span>
      <input
        type="number"
        step="any"
        data-rule-index="${index}"
        value="${rule.threshold}"
        required
      />
    `;
    container.appendChild(wrapper);
  });
}

async function fetchAndRenderLiveWeather() {
  const mainEl = document.getElementById("main-content");
  mainEl.setAttribute("aria-busy", "true");

  const { latitude, longitude } = appConfig.location;
  const weatherUrl =
    `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}` +
    `&current=temperature_2m,precipitation,wind_speed_10m,uv_index` +
    `&hourly=temperature_2m,precipitation,wind_speed_10m,uv_index&forecast_hours=4`;
  const airQualityUrl =
    `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${latitude}&longitude=${longitude}` +
    `&current=pm2_5`;

  try {
    const [weatherRes, aqRes] = await Promise.all([
      fetch(weatherUrl),
      fetch(airQualityUrl)
    ]);

    if (!weatherRes.ok || !aqRes.ok) {
      throw new Error("Open-Meteo API request failed.");
    }

    rawWeatherData = await weatherRes.json();
    const aqData = await aqRes.json();

    const currentSnapshot = {
      temperature_2m: rawWeatherData.current.temperature_2m,
      uv_index: rawWeatherData.current.uv_index,
      precipitation: rawWeatherData.current.precipitation,
      wind_speed_10m: rawWeatherData.current.wind_speed_10m,
      pm2_5: aqData.current.pm2_5
    };

    recomputeAndRenderLive(currentSnapshot);
  } catch (error) {
    renderError(error.message);
  } finally {
    mainEl.setAttribute("aria-busy", "false");
  }
}

function recomputeAndRenderLive(currentSnapshot) {
  const timingFlags = computeTimingFlags(currentSnapshot, rawWeatherData?.hourly);
  liveTelemetry = {
    ...currentSnapshot,
    ...timingFlags
  };

  populateSimulatorInputs(liveTelemetry);
  evaluateAndRender(liveTelemetry, "Live Open-Meteo Feed + 3h Forecast");
}

function computeTimingFlags(current, hourly) {
  const coreRules = appConfig.rules.filter((r) =>
    ["temperature_2m", "uv_index", "precipitation", "wind_speed_10m"].includes(r.metric)
  );

  const hasBreach = (snapshot) =>
    coreRules.some((rule) => {
      const val = snapshot[rule.metric];
      const op = OPERATORS[rule.operator];
      return typeof val === "number" && op && op(val, rule.threshold);
    });

  const currentBreached = hasBreach(current);
  let futureBreached = false;
  let futureClearFound = false;

  if (hourly && Array.isArray(hourly.time)) {
    for (let i = 1; i < Math.min(hourly.time.length, 4); i++) {
      const futureSlot = {
        temperature_2m: hourly.temperature_2m?.[i],
        uv_index: hourly.uv_index?.[i],
        precipitation: hourly.precipitation?.[i],
        wind_speed_10m: hourly.wind_speed_10m?.[i]
      };
      if (hasBreach(futureSlot)) {
        futureBreached = true;
      } else {
        futureClearFound = true;
      }
    }
  }

  return {
    delay_recommended: currentBreached && futureClearFound ? 1 : 0,
    proceed_earlier_recommended: !currentBreached && futureBreached ? 1 : 0
  };
}

function evaluateAndRender(telemetry, sourceLabel) {
  const triggeredRules = [];

  for (const rule of appConfig.rules) {
    const currentValue = telemetry[rule.metric];
    const comparator = OPERATORS[rule.operator];

    if (typeof currentValue === "number" && comparator && comparator(currentValue, rule.threshold)) {
      triggeredRules.push({
        ...rule,
        actualValue: currentValue
      });
    }
  }

  triggeredRules.sort((a, b) => (SEVERITY_RANK[b.severity] || 0) - (SEVERITY_RANK[a.severity] || 0));

  renderReadinessBanner(triggeredRules);
  renderRecommendations(triggeredRules);
  renderComparisonTable(telemetry);

  const timeString = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  document.getElementById("last-updated").textContent = `Source: ${sourceLabel} • Updated at ${timeString}`;
}

function renderReadinessBanner(triggeredRules) {
  const banner = document.getElementById("readiness-banner");
  const badge = document.getElementById("readiness-badge");
  const title = document.getElementById("readiness-title");
  const summary = document.getElementById("readiness-summary");

  banner.className = "banner";

  if (triggeredRules.length === 0) {
    banner.classList.add("banner-safe");
    badge.textContent = "[ALL CLEAR]";
    title.textContent = appConfig.allClear.title;
    summary.textContent = appConfig.allClear.advice;
    return;
  }

  const highestSeverity = triggeredRules[0].severity;
  if (highestSeverity === "danger") {
    banner.classList.add("banner-danger");
    badge.textContent = "[HIGH ALERT]";
    title.textContent = `${triggeredRules.length} Environmental Precaution(s) Required`;
    summary.textContent = "Critical personal thresholds exceeded. Review route, gear, and timing adjustments below.";
  } else {
    banner.classList.add("banner-caution");
    badge.textContent = "[CAUTION]";
    title.textContent = `${triggeredRules.length} Route, Gear, or Timing Adjustment(s)`;
    summary.textContent = "Conditions require protective gear, a shaded/sheltered route, or a schedule shift.";
  }
}

function renderRecommendations(triggeredRules) {
  const container = document.getElementById("recommendations-list");
  container.innerHTML = "";

  if (triggeredRules.length === 0) {
    const card = document.createElement("article");
    card.className = "card card-safe";
    card.innerHTML = `
      <div class="card-header">
        <strong>${appConfig.allClear.title}</strong>
        <span class="badge">[SAFE]</span>
      </div>
      <p>${appConfig.allClear.advice}</p>
    `;
    container.appendChild(card);
    return;
  }

  for (const item of triggeredRules) {
    const isFlag = item.unit === "flag";
    const diff = !isFlag ? Number((item.actualValue - item.threshold).toFixed(1)) : 0;
    const sign = diff > 0 ? "+" : "";
    const metricDetails = isFlag
      ? "Triggered by 3-hour forecast comparison against your personal thresholds."
      : `Live: <strong>${item.actualValue} ${item.unit}</strong> | Preferred: ${PREFERRED_LABELS[item.operator] || ""} ${item.threshold} ${item.unit} | Delta: <strong>${sign}${diff} ${item.unit}</strong>`;

    const card = document.createElement("article");
    card.className = `card card-${item.severity}`;
    card.innerHTML = `
      <div class="card-header">
        <strong>${item.title}</strong>
        <span class="badge">[${item.severity.toUpperCase()}]</span>
      </div>
      <p>${item.advice}</p>
      <p class="meta-text">${metricDetails}</p>
    `;
    container.appendChild(card);
  }
}

function renderComparisonTable(telemetry) {
  const tbody = document.getElementById("comparison-tbody");
  tbody.innerHTML = "";

  for (const rule of appConfig.rules) {
    const val = telemetry[rule.metric];
    const isTriggered = typeof val === "number" && OPERATORS[rule.operator](val, rule.threshold);
    const isFlag = rule.unit === "flag";

    let liveDisplay = "N/A";
    let preferredDisplay = "";
    let deltaDisplay = "";

    if (isFlag) {
      liveDisplay = val === 1 ? "Shift Detected" : "No Shift";
      preferredDisplay = "No Shift (0)";
      deltaDisplay = val === 1 ? "Forecast Shift (+1)" : "0 (Aligned)";
    } else if (typeof val === "number") {
      const diff = Number((val - rule.threshold).toFixed(1));
      const sign = diff > 0 ? "+" : "";
      const preferredOp = PREFERRED_LABELS[rule.operator] || "";

      liveDisplay = `${val} ${rule.unit}`;
      preferredDisplay = `${preferredOp} ${rule.threshold} ${rule.unit}`;
      deltaDisplay = isTriggered
        ? `${sign}${diff} ${rule.unit} (Exceeded)`
        : `${sign}${diff} ${rule.unit} (Within limit)`;
    }

    const row = document.createElement("tr");
    if (isTriggered) {
      row.className = rule.severity === "danger" ? "row-danger" : "row-triggered";
    }

    row.innerHTML = `
      <th scope="row">${rule.label}</th>
      <td><strong>${liveDisplay}</strong></td>
      <td>${preferredDisplay}</td>
      <td class="${isTriggered ? "delta-over" : "delta-safe"}">${deltaDisplay}</td>
      <td><span class="badge">${isTriggered ? `[${rule.severity.toUpperCase()}]` : "[WITHIN LIMIT]"}</span></td>
    `;
    tbody.appendChild(row);
  }
}

function populateSimulatorInputs(telemetry) {
  document.getElementById("sim-temp").value = telemetry.temperature_2m;
  document.getElementById("sim-uv").value = telemetry.uv_index;
  document.getElementById("sim-precip").value = telemetry.precipitation;
  document.getElementById("sim-wind").value = telemetry.wind_speed_10m;
  document.getElementById("sim-pm25").value = telemetry.pm2_5;

  const trendSelect = document.getElementById("sim-trend");
  if (telemetry.delay_recommended === 1) {
    trendSelect.value = "improving";
  } else if (telemetry.proceed_earlier_recommended === 1) {
    trendSelect.value = "worsening";
  } else {
    trendSelect.value = "steady";
  }
}

function renderError(message) {
  const banner = document.getElementById("readiness-banner");
  banner.className = "banner banner-danger";
  document.getElementById("readiness-badge").textContent = "[ERROR]";
  document.getElementById("readiness-title").textContent = "Configuration or Telemetry Error";
  document.getElementById("readiness-summary").textContent =
    `${message} Ensure you are running this app through a local web server (e.g., VS Code Live Server or 'python3 -m http.server').`;
}

// --- Preferences Drawer Event Listeners ---

document.getElementById("toggle-prefs-btn").addEventListener("click", (e) => {
  const panel = document.getElementById("preferences-panel");
  const isHidden = panel.hasAttribute("hidden");
  if (isHidden) {
    panel.removeAttribute("hidden");
    e.currentTarget.setAttribute("aria-expanded", "true");
    e.currentTarget.textContent = "Close Preferences";
  } else {
    panel.setAttribute("hidden", "");
    e.currentTarget.setAttribute("aria-expanded", "false");
    e.currentTarget.textContent = "Change Preferences";
  }
});

document.getElementById("preferences-form").addEventListener("submit", (e) => {
  e.preventDefault();

  appConfig.profileName = document.getElementById("pref-profile-name").value.trim();

  const inputs = document.querySelectorAll("#pref-rules-container input[data-rule-index]");
  inputs.forEach((input) => {
    const idx = parseInt(input.getAttribute("data-rule-index"), 10);
    appConfig.rules[idx].threshold = parseFloat(input.value);
  });

  appConfig.accessibilityDefaults = {
    highContrast: document.body.classList.contains("high-contrast"),
    largeText: document.body.classList.contains("large-text")
  };

  localStorage.setItem(STORAGE_KEY, JSON.stringify(appConfig));
  updateConfigSourceBadge("[CUSTOMIZED IN BROWSER]");
  syncUIWithConfig();

  if (liveTelemetry) {
    const { temperature_2m, uv_index, precipitation, wind_speed_10m, pm2_5 } = liveTelemetry;
    recomputeAndRenderLive({ temperature_2m, uv_index, precipitation, wind_speed_10m, pm2_5 });
  }
});

document.getElementById("export-config-btn").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(appConfig, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "config.json";
  a.click();
  URL.revokeObjectURL(url);
});

document.getElementById("import-config-input").addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;

  try {
    const text = await file.text();
    const parsed = JSON.parse(text);
    if (!parsed.rules || !parsed.location) {
      throw new Error("Invalid config.json structure: missing 'rules' or 'location'.");
    }
    appConfig = parsed;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(appConfig));
    updateConfigSourceBadge(`[UPLOADED: ${file.name}]`);
    syncUIWithConfig();
    await fetchAndRenderLiveWeather();
  } catch (err) {
    alert(`Could not load JSON file: ${err.message}`);
  } finally {
    e.target.value = "";
  }
});

document.getElementById("reset-config-btn").addEventListener("click", async () => {
  localStorage.removeItem(STORAGE_KEY);
  await loadDefaultConfigFromDisk();
  syncUIWithConfig();
  await fetchAndRenderLiveWeather();
});

// --- Accessibility & Simulator Event Listeners ---

document.getElementById("toggle-contrast").addEventListener("click", (e) => {
  const next = e.currentTarget.getAttribute("aria-pressed") !== "true";
  setToggleState("toggle-contrast", "high-contrast", "High Contrast", next);
});

document.getElementById("toggle-text").addEventListener("click", (e) => {
  const next = e.currentTarget.getAttribute("aria-pressed") !== "true";
  setToggleState("toggle-text", "large-text", "Large Text", next);
});

document.getElementById("refresh-btn").addEventListener("click", () => {
  fetchAndRenderLiveWeather();
});

document.getElementById("simulator-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const trend = document.getElementById("sim-trend").value;
  const simulated = {
    temperature_2m: parseFloat(document.getElementById("sim-temp").value),
    uv_index: parseFloat(document.getElementById("sim-uv").value),
    precipitation: parseFloat(document.getElementById("sim-precip").value),
    wind_speed_10m: parseFloat(document.getElementById("sim-wind").value),
    pm2_5: parseFloat(document.getElementById("sim-pm25").value),
    delay_recommended: trend === "improving" ? 1 : 0,
    proceed_earlier_recommended: trend === "worsening" ? 1 : 0
  };
  evaluateAndRender(simulated, "Simulated Override");
});

document.getElementById("reset-sim-btn").addEventListener("click", () => {
  if (liveTelemetry) {
    populateSimulatorInputs(liveTelemetry);
    evaluateAndRender(liveTelemetry, "Live Open-Meteo Feed + 3h Forecast");
  }
});

initApp();