# RollReady — Accessible Outdoor Wheelchair Activity & Commute Companion

**RollReady** is a browser-based, accessibility-first prototype designed to help manual wheelchair users evaluate live environmental conditions against personal physiological thresholds before departing for a workout or commute.

By integrating real-time weather and air quality telemetry from **Open-Meteo** with a decoupled **`config.json`** rule engine, the application translates raw meteorological metrics into actionable pre-departure gear, route, and schedule recommendations without requiring any code modifications.

---

## 1. Problem Context & User Personas

Standard weather apps report generic conditions tailored to able-bodied pedestrians, overlooking critical safety factors for manual wheelchair propulsion:
* **Thermoregulation:** Spinal cord injuries frequently impair sweating below the lesion level, making moderate heat a high-risk safety issue.
* **Push-Rim Traction:** Even light drizzle makes aluminum push-rims slippery and increases downhill braking distances.
* **Aerodynamic Drag:** Headwinds disproportionately fatigue upper-body muscles compared to walking.
* **Ground-Level Air Quality:** Seated posture places users closer to vehicular exhaust during aerobic exertion.

### Target Personas
1. **David (Primary — Everyday Wheelchair Athlete, 32):** Uses an active rigid-frame manual wheelchair (T6 SCI). Needs strict heat (`≤ 26°C`) and precipitation (`≤ 0.1 mm`) alerts, shaded/sheltered route adjustments, and **High Contrast Mode** for outdoor screen visibility.
2. **Amina (Secondary — Caregiver & Co-Planner, 41):** Coordinates weekend outdoor sessions for her teenage son who uses a manual wheelchair and has mild exercise-induced asthma. Requires tighter particulate limits (`PM2.5 ≤ 25 µg/m³`), **Large Text Mode**, and clear go/delay/leave-earlier guidance.

---

## 2. Core Features

* **Live Telemetry & 3-Hour Forecast Integration (Open-Meteo):**
  * Fetches `temperature_2m`, `uv_index`, `precipitation`, and `wind_speed_10m` via the Open-Meteo Forecast API, plus `pm2_5` via the Open-Meteo Air Quality API in parallel (`Promise.all`).
  * Evaluates a 3-hour lookahead window to automatically recommend **delaying departure** (if current thresholds are breached but calmer conditions follow) or **proceeding earlier** (if conditions are currently safe but worsening soon).
* **Zero-Code Reconfiguration via `config.json`:**
  * All location coordinates, accessibility defaults, rule operators (`>`, `<`, `>=`, `<=`, `==`), thresholds, severity rankings, and advice templates live in `config.json`.
  * Includes an in-browser **Change Preferences** drawer allowing users or evaluators to modify thresholds live, **Export** an updated `config.json`, **Load** a custom JSON profile from disk, or **Reset** to defaults.
* **Dimension Comparison & Delta ($\Delta$) Analysis:**
  * Displays a structured comparison table contrasting **Live Readings**, **Preferred Limits**, and the exact **Delta ($\Delta$)** (margin within limit vs. amount exceeded).
* **Built-In Accessibility (WCAG 2.1 AA+):**
  * Semantic HTML5 landmarks (`<header>`, `<main>`, `<section>`, `<table>`), skip-navigation link, visible `:focus-visible` outlines, and `48px` minimum touch targets.
  * `role="status"` and `aria-live="polite"` regions announce status updates to screen readers.
  * Non-color-dependent status badges (`[ALL CLEAR]`, `[CAUTION]`, `[HIGH ALERT]`) paired with one-click **High Contrast** and **Large Text (125%)** toggles.
* **Interactive Weather & Forecast Simulator:**
  * Collapsible demo override panel to test wind drag, rain, high UV, and forecast timing shifts on demand.

---

## 3. Project Structure

```text
accessible-wheelchair-tracker/
├── index.html      # Semantic UI, ARIA live regions, comparison table, and simulator
├── styles.css      # Responsive layout, High Contrast theme, and scalable typography
├── app.js          # Generic rule-evaluation engine and Open-Meteo API client
├── config.json     # User thresholds, location coordinates, and advice templates
└── README.md       # Project documentation and setup guide
```

---

## 4. How to Run Locally

Because the application uses `fetch('./config.json')`, it must be served over HTTP rather than opened directly via `file://` (to comply with browser CORS policies).

1. Open a terminal in the `accessible-wheelchair-tracker/` directory.
2. Start a lightweight local server using Python (or VS Code Live Server):
   ```bash
   python3 -m http.server 8000
   ```
3. Navigate to **`http://localhost:8000`** in your browser.

---

## 5. Demonstrating Zero-Code Reconfiguration

You can verify that system behavior is controlled entirely by `config.json` in two ways:

### Method A: Direct File Edit
1. Open `config.json` in any text editor.
2. Modify `"profileName"`, lower a `"threshold"` (e.g., change `temperature_2m` from `26` to `18`), set `"highContrast": true`, or add a new rule object to the `"rules"` array.
3. Reload `http://localhost:8000` — the UI, comparison table, and recommendations update automatically with zero changes to `app.js`.

### Method B: In-App Preferences Interface
1. Click **Change Preferences** in the top navigation bar.
2. Adjust any threshold and click **Apply Preferences** to see immediate rule re-evaluation against live API data.
3. Click **Export `config.json`** to download the newly generated JSON configuration file, or use **Load `config.json` File** to switch between different user profiles.

---

## 6. External APIs Used

* **Open-Meteo Weather Forecast API** (No API key required): `https://api.open-meteo.com/v1/forecast`
* **Open-Meteo Air Quality API** (No API key required): `https://air-quality-api.open-meteo.com/v1/air-quality`