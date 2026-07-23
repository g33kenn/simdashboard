# Execution (Layer 3)

This directory contains deterministic Python scripts that handle API calls, data processing, file operations, and local HTTP server operations.

## Execution Scripts

### 1. `download_race_csvs.py`
Connects directly to Grafana API endpoint `/api/ds/query` and exports 4 telemetry CSV files for a given race session.

- **Usage**:
  ```bash
  python execution/download_race_csvs.py "<grafana_url>"
  ```
- **Telemetry Channels**:
  - `Acceleration _ Braking-data-{race_id[:8]}.csv`: `created_at`, `Acceleration`, `Braking`
  - `Gear _ RPM-data-{race_id[:8]}.csv`: `created_at`, `Gear`, `RPM`
  - `Speed-data-{race_id[:8]}.csv`: `Speed`, `created_at`
  - `Lap Times-data-{race_id[:8]}.csv`: `Lap`, `Time`
- **Output Directory**: Defaults to user `Downloads` folder, falling back to current working directory.

---

### 2. `server.py`
A lightweight, multi-threaded Python HTTP server that hosts the web app locally and provides a CORS proxy for Grafana queries.

- **Usage**:
  ```bash
  python execution/server.py
  ```
- **Port**: `8080`
- **CORS Proxy Route**: `POST /api/ds/query`
- **Headers Handled**: `Access-Control-Allow-Origin: *`, `X-Grafana-Target`, `X-Grafana-Url`.
