const STORAGE_KEY = "whetherbot_custom_config_v4";

const BUILTIN_CITIES = [
  { name: "London", country: "United Kingdom", lat: 51.5072, lon: -0.1276 },
  { name: "Nairobi", country: "Kenya", lat: -1.2921, lon: 36.8219 },
  { name: "New Delhi", country: "India", lat: 28.6139, lon: 77.209 },
  { name: "Washington, D.C.", country: "USA", lat: 38.9072, lon: -77.0369 },
  { name: "Paris", country: "France", lat: 48.8566, lon: 2.3522 },
  { name: "Berlin", country: "Germany", lat: 52.52, lon: 13.405 },
  { name: "Tokyo", country: "Japan", lat: 35.6762, lon: 139.6503 },
  { name: "Cairo", country: "Egypt", lat: 30.0444, lon: 31.2357 },
  { name: "Pretoria", country: "South Africa", lat: -25.7479, lon: 28.2293 },
  { name: "Abuja", country: "Nigeria", lat: 9.0765, lon: 7.3986 },
  { name: "Kampala", country: "Uganda", lat: 0.3476, lon: 32.5825 },
  { name: "Kigali", country: "Rwanda", lat: -1.9441, lon: 30.0619 },
  { name: "Addis Ababa", country: "Ethiopia", lat: 9.03, lon: 38.74 }
];

const STATUS_ICONS = {
  safe: `<svg viewBox="0 0 48 48" width="44" height="44" aria-hidden="true"><circle cx="24" cy="24" r="20" fill="#16a34a" stroke="#14532d" stroke-width="2.5"></circle><path d="M14 24.5l7 7 13-14" fill="none" stroke="#ffffff" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"></path></svg>`,
  caution: `<svg viewBox="0 0 48 48" width="44" height="44" aria-hidden="true"><polygon points="24,4 45,42 3,42" fill="#f59e0b" stroke="#78350f" stroke-width="2.5" stroke-linejoin="round"></polygon><line x1="24" y1="16" x2="24" y2="29" stroke="#111827" stroke-width="4" stroke-linecap="round"></line><circle cx="24" cy="35.5" r="2.6" fill="#111827"></circle></svg>`,
  critical: `<svg viewBox="0 0 48 48" width="44" height="44" aria-hidden="true"><polygon points="15,3 33,3 45,15 45,33 33,45 15,45 3,33 3,15" fill="#dc2626" stroke="#7f1d1d" stroke-width="2.5" stroke-linejoin="round"></polygon><line x1="24" y1="13" x2="24" y2="27" stroke="#ffffff" stroke-width="4.5" stroke-linecap="round"></line><circle cx="24" cy="35" r="2.8" fill="#ffffff"></circle></svg>`
};

const FALLBACK_CONFIG = {
  profileName: "David — Manual Wheelchair Profile",
  location: { city: "London", country: "United Kingdom", latitude: 51.5072, longitude: -0.1276 },
  accessibilityDefaults: { highContrast: false, largeText: false },
  allClear: { title: "All Clear", advice: "Conditions are within your configured thresholds." },
  rules: [
    { metric: "temperature_2m", label: "Ambient Temperature", title: "Thermal Load Alert", operator: ">", threshold: 26, unit: "°C", severity: "danger", advice: "High heat impairs thermoregulation; choose shaded routes and carry cooling supplies." },
    { metric: "uv_index", label: "Sun / UV Index", title: "UV Exposure Advisory", operator: ">", threshold: 6, unit: "UV", severity: "caution", advice: "Use tree-lined corridors, SPF, and UV-protective eyewear." },
    { metric: "precipitation", label: "Precipitation", title: "Push-Rim Traction Warning", operator: ">", threshold: 0.1, unit: "mm", severity: "danger", advice: "Wet aluminum push-rims reduce braking grip; use wheel gloves or delay." },
    { metric: "wind_speed_10m", label: "Wind Drag", title: "High Wind Drag", operator: ">", threshold: 15, unit: "km/h", severity: "caution", advice: "Strong winds increase rolling resistance and shoulder strain. Reroute through sheltered streets." },
    { metric: "pm2_5", label: "Air Quality (PM2.5)", title: "Particulate Exposure Alert", operator: ">", threshold: 25, unit: "µg/m³", severity: "danger", advice: "Avoid busy arterial roads; consider indoor or delayed activity." },
    { metric: "delay_recommended", label: "Later Window Check", title: "Delay Departure Recommended", operator: "==", threshold: 1, unit: "flag", severity: "caution", advice: "Conditions are projected to improve within the next 3 hours." },
    { metric: "proceed_earlier_recommended", label: "Approaching Weather Shift", title: "Proceed Earlier Recommended", operator: "==", threshold: 1, unit: "flag", severity: "caution", advice: "Conditions are currently acceptable but expected to worsen soon." }
  ]
};

const OPERATORS = {
  ">": (a, b) => a > b,
  "<": (a, b) => a < b,
  ">=": (a, b) => a >= b,
  "<=": (a, b) => a <= b,
  "==": (a, b) => a === b
};

const PREFERRED_LABELS = { ">": "≤", ">=": "<", "<": "≥", "<=": ">", "==": "≠" };
const SEVERITY_RANK = { danger: 3, caution: 2, safe: 1 };

let cityList = typeof CAPITAL_CITIES !== "undefined" && Array.isArray(CAPITAL_CITIES) ? CAPITAL_CITIES : BUILTIN_CITIES;
let appConfig = JSON.parse(JSON.stringify(FALLBACK_CONFIG));
let liveTelemetry = { temperature_2m: 18, uv_index: 2, precipitation: 0, wind_speed_10m: 12, pm2_5: 10, delay_recommended: 0, proceed_earlier_recommended: 0 };
let rawWeatherData = null;
let activeMetric = null;
let lastTriggeredRules = [];
let userPinnedMetric = false;

function $(id) {
  return document.getElementById(id);
}

function safeGet(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}

function safeSet(key, val) {
  try { localStorage.setItem(key, val); return true; } catch { return false; }
}

function safeRemove(key) {
  try { localStorage.removeItem(key); } catch {}
}

function isValidConfig(cfg) {
  return cfg && typeof cfg === "object" && Array.isArray(cfg.rules) && cfg.location && typeof cfg.location.latitude === "number";
}

function populateCapitalCitiesDropdown() {
  const select = $("location-select");
  if (!select) return;
  select.innerHTML = "";
  cityList.forEach((city, idx) => {
    const opt = document.createElement("option");
    opt.value = String(idx);
    opt.textContent = `${city.name} (${city.country})`;
    select.appendChild(opt);
  });
}

function syncCityDropdownToConfig() {
  const select = $("location-select");
  if (!select || !appConfig?.location) return;
  const idx = cityList.findIndex((c) => c.name.toLowerCase() === String(appConfig.location.city || "").toLowerCase());
  if (idx !== -1) select.value = String(idx);
}

function updateConfigSourceBadge(text) {
  const badge = $("config-source-badge");
  if (badge) badge.textContent = text;
}

function applyTheme(isDark, persist = true) {
  document.documentElement.setAttribute("data-theme", isDark ? "dark" : "light");
  document.body.classList.toggle("high-contrast", isDark);
  document.body.classList.toggle("dark-mode", isDark);

  const toggle = $("theme-toggle");
  if (toggle) {
    toggle.checked = isDark;
    toggle.setAttribute("aria-checked", String(isDark));
  }

  if (persist && appConfig) {
    appConfig.accessibilityDefaults = { ...(appConfig.accessibilityDefaults || {}), highContrast: isDark };
    if (safeSet(STORAGE_KEY, JSON.stringify(appConfig))) {
      updateConfigSourceBadge("[CUSTOMIZED IN BROWSER]");
    }
  }
}

function setLargeText(enabled) {
  document.body.classList.toggle("large-text", enabled);
  const btn = $("toggle-text");
  if (btn) {
    btn.setAttribute("aria-pressed", String(enabled));
    btn.textContent = `Large Text: ${enabled ? "On" : "Off"}`;
  }
}

function renderPreferencesForm() {
  const nameInput = $("pref-profile-name");
  const container = $("pref-rules-container");
  if (!nameInput || !container) return;

  nameInput.value = appConfig.profileName || "Wheelchair Profile";
  container.innerHTML = "";
  appConfig.rules.forEach((rule, index) => {
    if (rule.unit === "flag") return;
    const label = document.createElement("label");
    label.innerHTML = `<span>${rule.label} (${rule.operator} ${rule.unit})</span><input type="number" step="any" data-rule-index="${index}" value="${rule.threshold}" required />`;
    container.appendChild(label);
  });
}

function syncUIWithConfig() {
  applyTheme(Boolean(appConfig.accessibilityDefaults?.highContrast), false);
  setLargeText(Boolean(appConfig.accessibilityDefaults?.largeText));
  syncCityDropdownToConfig();

  const subtitle = $("profile-subtitle");
  if (subtitle) {
    const loc = appConfig.location;
    subtitle.textContent = `${appConfig.profileName} • ${loc.city} (${Number(loc.latitude).toFixed(2)}, ${Number(loc.longitude).toFixed(2)})`;
  }
  renderPreferencesForm();
}

function firstNumber(val, arr, fallback) {
  if (typeof val === "number" && !Number.isNaN(val)) return val;
  if (Array.isArray(arr)) {
    const found = arr.find((v) => typeof v === "number" && !Number.isNaN(v));
    if (found !== undefined) return found;
  }
  return fallback;
}

function computeTimingFlags(current, hourly) {
  const coreRules = appConfig.rules.filter((r) => ["temperature_2m", "uv_index", "precipitation", "wind_speed_10m"].includes(r.metric));
  const hasBreach = (snap) => coreRules.some((r) => typeof snap[r.metric] === "number" && OPERATORS[r.operator]?.(snap[r.metric], r.threshold));
  const nowBreached = hasBreach(current);
  let futureBreached = false;
  let futureClear = false;

  if (hourly && Array.isArray(hourly.time)) {
    for (let i = 1; i < Math.min(hourly.time.length, 4); i++) {
      const slot = {
        temperature_2m: hourly.temperature_2m?.[i],
        uv_index: hourly.uv_index?.[i],
        precipitation: hourly.precipitation?.[i],
        wind_speed_10m: hourly.wind_speed_10m?.[i]
      };
      if (hasBreach(slot)) futureBreached = true;
      else futureClear = true;
    }
  }
  return {
    delay_recommended: nowBreached && futureClear ? 1 : 0,
    proceed_earlier_recommended: !nowBreached && futureBreached ? 1 : 0
  };
}

function syncCautionMarkers(telemetry) {
  const cautionMetrics = new Set();
  for (const rule of appConfig.rules) {
    const val = telemetry[rule.metric];
    if (typeof val === "number" && OPERATORS[rule.operator]?.(val, rule.threshold) && (rule.severity === "caution" || rule.severity === "danger")) {
      cautionMetrics.add(rule.metric);
    }
  }

  document.querySelectorAll(".dim-tile").forEach((tile) => {
    const metric = tile.dataset.metric;
    const hasCaution = cautionMetrics.has(metric);
    const isSelected = metric === activeMetric;
    tile.classList.toggle("is-caution", hasCaution);
    tile.classList.toggle("is-selected", isSelected);
    tile.setAttribute("aria-pressed", String(isSelected));
    const tag = tile.querySelector(".caution-tag");
    if (tag) tag.hidden = !hasCaution;
  });
}

function renderAlertSummary(triggeredRules) {
  const iconEl = $("status-icon");
  const title = $("readiness-title");
  const summary = $("readiness-summary");
  if (!title || !summary) return;

  const isCritical = triggeredRules.length > 2 || triggeredRules.some((r) => r.severity === "danger");
  if (triggeredRules.length === 0) {
    if (iconEl) iconEl.innerHTML = STATUS_ICONS.safe;
    title.textContent = "All Clear: Within Personal Thresholds";
    summary.textContent = appConfig.allClear?.advice || "Conditions are safe for departure.";
  } else if (isCritical) {
    if (iconEl) iconEl.innerHTML = STATUS_ICONS.critical;
    title.textContent = `Critical Alert (${triggeredRules.length} Active)`;
    summary.textContent = "Commute-impacting conditions detected. Review the emergent alert below before departing.";
  } else {
    if (iconEl) iconEl.innerHTML = STATUS_ICONS.caution;
    title.textContent = `Caution: ${triggeredRules.length} Adjustment(s) Needed`;
    summary.textContent = "Conditions require protective gear, a sheltered route, or a schedule shift.";
  }
}

function renderFeaturedDimension(telemetry, triggeredRules) {
  const container = $("featured-dimension-detail");
  if (!container) return;

  if (!activeMetric && triggeredRules.length === 0) {
    container.innerHTML = "";
    return;
  }

  const rule = (activeMetric && appConfig.rules.find((r) => r.metric === activeMetric)) || triggeredRules[0] || appConfig.rules[0];
  if (!rule) return;

  const val = telemetry[rule.metric];
  const isTriggered = typeof val === "number" && OPERATORS[rule.operator]?.(val, rule.threshold);

  if (rule.unit === "flag") {
    container.innerHTML = `<h3>${rule.title}</h3><p>${rule.advice}</p><p class="metric-inline"><span class="${isTriggered ? "metric-live-alert" : "metric-live-safe"}">Forecast: ${val === 1 ? "Shift Detected" : "No Shift"}</span></p>`;
    return;
  }

  const diff = typeof val === "number" ? Number((val - rule.threshold).toFixed(1)) : 0;
  const sign = diff > 0 ? "+" : "";
  container.innerHTML = `
    <h3>${rule.title}</h3>
    <p>${isTriggered ? rule.advice : `${rule.label} is currently within your configured comfort threshold.`}</p>
    <p class="metric-inline">
      <span class="${isTriggered ? "metric-live-alert" : "metric-live-safe"}">Live: ${val} ${rule.unit}</span>
      | Preferred: ${PREFERRED_LABELS[rule.operator] || ""} ${rule.threshold} ${rule.unit}
      | Delta: ${sign}${diff} ${rule.unit}
    </p>`;
}

function renderComparisonTable(telemetry) {
  const tbody = $("comparison-tbody");
  if (!tbody) return;
  tbody.innerHTML = "";

  for (const rule of appConfig.rules) {
    const val = telemetry[rule.metric];
    const isTriggered = typeof val === "number" && OPERATORS[rule.operator]?.(val, rule.threshold);
    let liveDisplay = "N/A";
    let preferredDisplay = "";
    let deltaDisplay = "";

    if (rule.unit === "flag") {
      liveDisplay = val === 1 ? "Shift Detected" : "No Shift";
      preferredDisplay = "No Shift (0)";
      deltaDisplay = val === 1 ? "+1 (Shift)" : "0 (Aligned)";
    } else if (typeof val === "number") {
      const diff = Number((val - rule.threshold).toFixed(1));
      const sign = diff > 0 ? "+" : "";
      preferredDisplay = `${PREFERRED_LABELS[rule.operator] || ""} ${rule.threshold} ${rule.unit}`;
      liveDisplay = `${val} ${rule.unit}`;
      deltaDisplay = isTriggered ? `${sign}${diff} ${rule.unit} (Exceeded)` : `${sign}${diff} ${rule.unit} (Within limit)`;
    }

    const row = document.createElement("tr");
    row.innerHTML = `
      <th scope="row">${rule.label}</th>
      <td><strong>${liveDisplay}</strong></td>
      <td>${preferredDisplay}</td>
      <td class="${isTriggered ? "delta-over" : "delta-safe"}">${deltaDisplay}</td>
      <td><span class="badge">${isTriggered ? `[${rule.severity.toUpperCase()}]` : "[WITHIN LIMIT]"}</span></td>`;
    tbody.appendChild(row);
  }
}

function populateSimulatorInputs(telemetry) {
  if ($("sim-temp")) $("sim-temp").value = telemetry.temperature_2m;
  if ($("sim-uv")) $("sim-uv").value = telemetry.uv_index;
  if ($("sim-precip")) $("sim-precip").value = telemetry.precipitation;
  if ($("sim-wind")) $("sim-wind").value = telemetry.wind_speed_10m;
  if ($("sim-pm25")) $("sim-pm25").value = telemetry.pm2_5;
  if ($("sim-trend")) {
    $("sim-trend").value = telemetry.delay_recommended === 1 ? "improving" : telemetry.proceed_earlier_recommended === 1 ? "worsening" : "steady";
  }
}

function evaluateAndRender(telemetry, sourceLabel) {
  const triggered = appConfig.rules
    .filter((r) => typeof telemetry[r.metric] === "number" && OPERATORS[r.operator]?.(telemetry[r.metric], r.threshold))
    .sort((a, b) => (SEVERITY_RANK[b.severity] || 0) - (SEVERITY_RANK[a.severity] || 0));

  lastTriggeredRules = triggered;
  if (!userPinnedMetric) activeMetric = triggered.length > 0 ? triggered[0].metric : null;

  syncCautionMarkers(telemetry);
  renderAlertSummary(triggered);
  renderFeaturedDimension(telemetry, triggered);
  renderComparisonTable(telemetry);

  const updated = $("last-updated");
  if (updated) updated.textContent = `${sourceLabel} • ${new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`;
}

async function fetchAndRenderLiveWeather() {
  const mainEl = $("main-content");
  if (mainEl) mainEl.setAttribute("aria-busy", "true");

  const { latitude, longitude, city } = appConfig.location;
  const wUrl = `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(latitude)}&longitude=${encodeURIComponent(longitude)}&current=temperature_2m,precipitation,wind_speed_10m,uv_index&hourly=temperature_2m,precipitation,wind_speed_10m,uv_index&forecast_hours=4&timezone=auto`;
  const aUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${encodeURIComponent(latitude)}&longitude=${encodeURIComponent(longitude)}&current=pm2_5&timezone=auto`;

  try {
    const [wRes, aRes] = await Promise.allSettled([fetch(wUrl), fetch(aUrl)]);
    if (wRes.status !== "fulfilled" || !wRes.value.ok) throw new Error("Weather API unreachable");

    rawWeatherData = await wRes.value.json();
    let pm25 = 12;
    if (aRes.status === "fulfilled" && aRes.value.ok) {
      const aData = await aRes.value.json();
      pm25 = firstNumber(aData?.current?.pm2_5, aData?.hourly?.pm2_5, 12);
    }

    const snap = {
      temperature_2m: firstNumber(rawWeatherData?.current?.temperature_2m, rawWeatherData?.hourly?.temperature_2m, 20),
      uv_index: firstNumber(rawWeatherData?.current?.uv_index, rawWeatherData?.hourly?.uv_index, 2),
      precipitation: firstNumber(rawWeatherData?.current?.precipitation, rawWeatherData?.hourly?.precipitation, 0),
      wind_speed_10m: firstNumber(rawWeatherData?.current?.wind_speed_10m, rawWeatherData?.hourly?.wind_speed_10m, 10),
      pm2_5: pm25
    };

    liveTelemetry = { ...snap, ...computeTimingFlags(snap, rawWeatherData?.hourly) };
    populateSimulatorInputs(liveTelemetry);
    evaluateAndRender(liveTelemetry, `Open-Meteo Live (${city})`);
  } catch (err) {
    populateSimulatorInputs(liveTelemetry);
    evaluateAndRender(liveTelemetry, `Offline Fallback (${city})`);
  } finally {
    if (mainEl) mainEl.setAttribute("aria-busy", "false");
  }
}

function setDrawerOpen(open) {
  const drawer = $("menu-drawer");
  const backdrop = $("drawer-backdrop");
  const btn = $("menu-btn");
  if (drawer) drawer.hidden = !open;
  if (backdrop) backdrop.hidden = !open;
  if (btn) btn.setAttribute("aria-expanded", String(open));
}

function bindEvents() {
  $("theme-toggle")?.addEventListener("change", (e) => applyTheme(e.target.checked, true));
  $("menu-btn")?.addEventListener("click", () => setDrawerOpen($("menu-drawer")?.hidden !== false));
  $("close-menu-btn")?.addEventListener("click", () => setDrawerOpen(false));
  $("drawer-backdrop")?.addEventListener("click", () => setDrawerOpen(false));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") setDrawerOpen(false); });

  $("location-select")?.addEventListener("change", (e) => {
    userPinnedMetric = false;
    const cityObj = cityList[Number(e.target.value)];
    if (!cityObj) return;
    appConfig.location = { city: cityObj.name, country: cityObj.country, latitude: cityObj.lat, longitude: cityObj.lon };
    safeSet(STORAGE_KEY, JSON.stringify(appConfig));
    updateConfigSourceBadge("[CUSTOMIZED IN BROWSER]");
    syncUIWithConfig();
    fetchAndRenderLiveWeather();
  });

  document.querySelectorAll(".dim-tile").forEach((tile) => {
    tile.addEventListener("click", () => {
      userPinnedMetric = true;
      activeMetric = tile.dataset.metric;
      syncCautionMarkers(liveTelemetry);
      renderFeaturedDimension(liveTelemetry, lastTriggeredRules);
    });
  });

  $("toggle-text")?.addEventListener("click", () => {
    const next = !document.body.classList.contains("large-text");
    setLargeText(next);
    appConfig.accessibilityDefaults = { ...(appConfig.accessibilityDefaults || {}), largeText: next };
    safeSet(STORAGE_KEY, JSON.stringify(appConfig));
  });

  $("refresh-btn")?.addEventListener("click", () => { userPinnedMetric = false; fetchAndRenderLiveWeather(); });

  $("toggle-sim-btn")?.addEventListener("click", (e) => {
    const panel = $("simulator-panel");
    if (!panel) return;
    panel.hidden = !panel.hidden;
    e.currentTarget.setAttribute("aria-expanded", String(!panel.hidden));
  });

  $("simulator-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    userPinnedMetric = false;
    const trend = $("sim-trend").value;
    evaluateAndRender({
      temperature_2m: parseFloat($("sim-temp").value),
      uv_index: parseFloat($("sim-uv").value),
      precipitation: parseFloat($("sim-precip").value),
      wind_speed_10m: parseFloat($("sim-wind").value),
      pm2_5: parseFloat($("sim-pm25").value),
      delay_recommended: trend === "improving" ? 1 : 0,
      proceed_earlier_recommended: trend === "worsening" ? 1 : 0
    }, "Simulated Override");
  });

  $("reset-sim-btn")?.addEventListener("click", () => {
    userPinnedMetric = false;
    populateSimulatorInputs(liveTelemetry);
    evaluateAndRender(liveTelemetry, `Open-Meteo Live (${appConfig.location.city})`);
  });

  $("preferences-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    appConfig.profileName = $("pref-profile-name").value.trim();
    document.querySelectorAll("#pref-rules-container input[data-rule-index]").forEach((input) => {
      appConfig.rules[Number(input.dataset.ruleIndex)].threshold = parseFloat(input.value);
    });
    safeSet(STORAGE_KEY, JSON.stringify(appConfig));
    updateConfigSourceBadge("[CUSTOMIZED IN BROWSER]");
    syncUIWithConfig();
    evaluateAndRender(liveTelemetry, `Open-Meteo Live (${appConfig.location.city})`);
    setDrawerOpen(false);
  });

  $("export-config-btn")?.addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(appConfig, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "config.json";
    a.click();
    URL.revokeObjectURL(url);
  });

  $("import-config-input")?.addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      if (!isValidConfig(parsed)) throw new Error("Invalid config.json structure.");
      appConfig = parsed;
      safeSet(STORAGE_KEY, JSON.stringify(appConfig));
      updateConfigSourceBadge(`[UPLOADED: ${file.name}]`);
      syncUIWithConfig();
      await fetchAndRenderLiveWeather();
    } catch (err) {
      alert(`Could not load JSON: ${err.message}`);
    } finally {
      e.target.value = "";
    }
  });

  $("reset-config-btn")?.addEventListener("click", async () => {
    safeRemove(STORAGE_KEY);
    appConfig = JSON.parse(JSON.stringify(FALLBACK_CONFIG));
    syncUIWithConfig();
    await fetchAndRenderLiveWeather();
  });
}

async function initApp() {
  populateCapitalCitiesDropdown();
  bindEvents();

  // Paint immediately so the UI is never blank
  syncUIWithConfig();
  evaluateAndRender(liveTelemetry, "Initial View");

  try {
    const saved = safeGet(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (isValidConfig(parsed)) {
        appConfig = parsed;
        updateConfigSourceBadge("[CUSTOMIZED IN BROWSER]");
      }
    } else {
      const res = await fetch(`./config.json?t=${Date.now()}`);
      if (res.ok) {
        const disk = await res.json();
        if (isValidConfig(disk)) {
          appConfig = disk;
          updateConfigSourceBadge("[FILE: config.json]");
        }
      }
    }
  } catch {
    updateConfigSourceBadge("[DEFAULT FALLBACK]");
  }

  syncUIWithConfig();
  await fetchAndRenderLiveWeather();
}

document.addEventListener("DOMContentLoaded", initApp);