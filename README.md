# WhetherBot — Accessible Outdoor Wheelchair Activity & Commute Companion

**WhetherBot** is a browser-based, accessibility-first prototype designed to help manual wheelchair users evaluate live environmental conditions against personal physiological thresholds before departing for a workout or commute.

By integrating real-time weather and air quality telemetry from **Open-Meteo** with a zero-code **`config.json`** rule engine, the application translates raw meteorological metrics into actionable pre-departure gear, route, and schedule recommendations.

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

## 2. How to Launch WhetherBot

The latest build is a **single self-contained `index.html`** with all CSS, capital cities, icons, and JavaScript bundled inline, so it launches cleanly across Chrome, Safari, and Firefox without missing-file errors.

### Option A: Direct Launch (Quickest)
1. Save the single-file prototype as **`index.html`**.
2. Double-click `index.html` to open it directly in your browser.
   *(If your browser blocks live network requests from `file://`, use Option B.)*

### Option B: Local HTTP Server (Recommended)
1. Open a terminal inside the project folder.
2. Start a lightweight local server:
   ```bash
   python3 -m http.server 8000