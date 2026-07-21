# Sim Racing Telemetry Analytics Dashboard

A high-performance, GPU-accelerated web application for sim racing telemetry correlation and deep session analysis. Designed for hosting on **GitHub Pages** and optimized for both **Windows 11 (Chrome)** and **Android (Chrome)**.

![Sim Racing Telemetry Dashboard](https://img.shields.io/badge/Platform-GitHub%20Pages-blue)
![GPU Accelerated](https://img.shields.io/badge/Render-GPU%20Decimated-green)

---

## 🌟 Key Features

1. **Grafana URL Connection**:
   - Ingests standard Grafana dashboard URLs (e.g. `http://localhost:3000/d/your-dashboard-id/race?orgId=1&kiosk=1&var-race=...`).
   - Automatically extracts session UUID (`var-race`), timestamp bounds (`from`, `to`), and Grafana dashboard UID.

2. **Drag & Drop CSV Ingestion**:
   - Seamlessly drag & drop or upload exported Grafana CSV files (*Acceleration / Braking*, *Gear / RPM*, *Speed*, *Lap Times*).
   - Instant header auto-detection and timestamp alignment.

3. **Multi-Channel Data Correlation Engine**:
   - Aligns high-frequency telemetry timestamps across speed, throttle, braking, gear, RPM, and lap times into unified telemetry frames.
   - Computes driver metrics: top speed, max RPM, peak braking pressure, full-throttle commitment %, and lap time deltas.

4. **GPU-Accelerated & Synchronized Interactive Visuals**:
   - Built with **Chart.js v4** (Canvas 2D context with GPU decimation) for 60fps smooth pan, zoom, and scrubbers.
   - **Synchronized Crosshairs**: Moving your mouse or touch cursor on any telemetry chart highlights the exact time/location across all 4 channels simultaneously.
   - **Lap Comparison Overlay**: Compare telemetry lines across different laps to pinpoint time gained or lost.

5. **Responsive for Windows 11 & Android Chrome**:
   - Touch-friendly controls, responsive layout, glassmorphism dark aesthetic, and optimized touch target sizes.

---

## 🚀 How to Host on GitHub Pages

1. Push this repository to GitHub:
   ```bash
   git add .
   git commit -m "Initial Sim Racing Telemetry Dashboard"
   git push origin main
   ```

2. Enable GitHub Pages:
   - Go to your repository **Settings** -> **Pages**.
   - Under **Build and deployment** -> **Source**, select **Deploy from a branch**.
   - Choose `main` branch and root `/` directory.
   - Click **Save**.

3. Your dashboard will be live at:
   `https://<your-username>.github.io/SimDashboard/`

---

## 💻 Local Testing & Usage

You can launch a local HTTP dev server in powershell:

```powershell
npx http-server -p 8080
```

Open `http://localhost:8080` in Chrome to test.

---

## 🛠️ Built With
- **HTML5 / CSS3** (Vanilla CSS Design System with dark mode tokens & glassmorphism)
- **JavaScript (ES6+)**
- **Chart.js 4.4** (GPU-accelerated Canvas Decimation)
- **PapaParse 5.4** (Fast in-browser CSV parsing)
