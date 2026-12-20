# WhetherBot — Accessible Outdoor Wheelchair Activity & Commute Companion

**WhetherBot** is a browser-based, accessibility-first prototype designed to help manual wheelchair users evaluate live environmental conditions against personal physiological thresholds before departing for a workout or commute.

By integrating real-time weather and air quality telemetry from **Open-Meteo** with a decoupled **`config.json`** rule engine, the application translates raw meteorological metrics into actionable pre-departure gear, route, and schedule recommendations without requiring code modifications.

---

## 1. Problem Context & Target Personas

Standard weather apps report generic conditions tailored to able-bodied pedestrians, overlooking critical safety factors for manual wheelchair propulsion:
* **Thermoregulation:** Spinal cord injuries frequently impair sweating below the lesion level, making moderate heat a high-risk safety issue.
* **Push-Rim Traction:** Light drizzle makes aluminum push-rims slippery and increases downhill braking distances.
* **Aerodynamic Drag:** Headwinds disproportionately fatigue upper-body muscles compared to walking.
* **Ground-Level Air Quality:** Seated posture places users closer to vehicular exhaust during aerobic exertion.

### Target Personas
1. **David (Primary — Day-to-Day Manual Wheelchair User):** Active rigid-frame manual wheelchair user with a spinal cord injury. Needs strict heat (`≤ 26°C`) and precipitation (`≤ 0.1 mm`) alerts, shaded or sheltered route adjustments, delta visibility, and **High Contrast Mode** for outdoor screen readability.
2. **Amina (Secondary — Caregiver & Weekend Co-Planner):** Coordinates weekend outdoor sessions for her teenage son who uses a wheelchair and has mild exercise-induced asthma. Needs tighter particulate (`PM2.5`) limits, **Large Text Mode**, and clear go, delay, or leave-earlier timing cues.

---

## 2. Hi-Fi Landing Page & Core Features

The landing page follows the Hi-Fi layout specification:
* **Top Header Bar:** Bold **WhetherBot** wordmark, a **Sun / Moon Light–Dark (High Contrast)** pill toggle, and a **Hamburger Menu (`≡`)** opening the slide-out drawer for **Change Preferences (`config.json`)**, **Large Text**, **Refresh Live Data**, **Export/Import JSON**, and **Reset to Disk Default**.
* **Location Selector Row:** Map-pin indicator paired with a location dropdown (e.g., **London**, **Nairobi**) that updates coordinates and re-fetches Open-Meteo data.
* **Two-Column Workspace:**
  * **Left Rail (Interactive Dimension Selector):** Vertical tiles for **UV Exposure**, **Air Quality**, **Wind Speed**, and **Precipitation**. Selecting a tile highlights it (red focus frame in default light mode) and surfaces its guidance inside the alert card.
  * **Right Column:**
    * **Alert & Action Card:** Warning indicator, summary status, featured dimension guidance with inline `Live | Preferred | Delta`, and the expandable **Demo Override: Simulate Weather & Forecast Shifts** trigger.
    * **Comparison Table:** Contrasts every configured dimension's **Live / Simulated** reading, **Preferred Limit**, **Delta ($\Delta$)**, and status badge.
* **3-Hour Forecast Lookahead:** Fetches `temperature_2m`, `uv_index`, `precipitation`, and `wind_speed_10m` (plus `pm2_5` from Open-Meteo Air Quality in parallel) to flag **delaying departure** or **proceeding earlier**.
* **Accessibility (WCAG 2.1 AA+):** Semantic landmarks, skip link, `:focus-visible` outlines, `role="status"` / `aria-live="polite"` regions, and non-color-dependent status badges.

---

## 3. Project Structure

```text
accessible-wheelchair-tracker/
├── index.html      # Hi-Fi layout, left dimension rail, alert card, table, drawer, simulator
├── styles.css      # Glassmorphic backdrop, high-contrast dark theme, large-text scaling
├── app.js          # Open-Meteo client, 3h lookahead, rule engine, localStorage/JSON I/O
├── config.json     # User thresholds, location coordinates, accessibility defaults, advice
└── README.md       # Project documentation and setup guide
```

---

## 4. How to Run Locally

Because the application fetches `./config.json`, serve it over HTTP rather than opening `index.html` via `file://`:

1. Open a terminal inside the project folder.
2. Start a local server:
   ```bash
   python3 -m http.server 8000
   ```
3. Open **`http://localhost:8000`** in your browser.

---

## 5. Demonstrating Zero-Code Reconfiguration

* **In-App Drawer (Recommended for Demos):** Open the **Hamburger Menu (`≡`)**, edit the profile name or rule thresholds under **Personalize Thresholds (`config.json`)**, and click **Apply Preferences**. Changes persist in `localStorage` (`whetherbot_custom_config_v2`) and can be exported via **Export `config.json`**, loaded from disk via **Load `config.json`**, or cleared via **Reset Default**.
* **Direct File Edit:** Update `config.json` on disk (with no `localStorage` override active, or after clicking **Reset Default**) and reload the page to confirm zero-code reconfiguration.
* **Weather & Forecast Override:** Expand **Demo Override: Simulate Weather & Forecast Shifts** inside the alert card to test thresholds and timing flags on demand.

---

## 6. External APIs Used

* **Open-Meteo Weather Forecast API** (no API key required): `https://api.open-meteo.com/v1/forecast`
* **Open-Meteo Air Quality API** (no API key required): `https://air-quality-api.open-meteo.com/v1/air-quality`