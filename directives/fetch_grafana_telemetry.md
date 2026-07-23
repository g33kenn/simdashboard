# SOP: Fetch Grafana Race Telemetry CSVs

This directive defines the standard operating procedure for querying Grafana PostgreSQL telemetry datasources and exporting race telemetry CSV files.

## Goal
Extract session telemetry for a specific race from Grafana into 4 channel CSV files compatible with the SimTelemetry Pro dashboard.

## Execution Tool
- Script: `execution/download_race_csvs.py`
- Environment Requirements: Python 3.x (uses standard library `urllib`, `json`, `csv`, `os`, `sys`).

## Inputs
- `grafana_url` (required): Full Grafana dashboard URL. Example:
  `http://localhost:3000/d/your-dashboard-id/race?orgId=1&kiosk=1&var-race=80a636db-e507-4912-9ed5-4930bf5490b6&from=2026-07-20T22:21:26.734Z&to=2026-07-20T22:42:16.656Z&timezone=browser`
- `output_dir` (optional): Target directory for exported CSV files (defaults to `~/Downloads` or current working directory).

## Step-by-Step Procedure
1. Parse `grafana_url` to extract:
   - Grafana origin (e.g. `http://localhost:3000`)
   - Race session UUID (`var-race` query param)
   - Time bounds (`from`, `to` ISO timestamp query params)
2. Execute POST query payloads against Grafana API endpoint `${origin}/api/ds/query`.
3. Export the 4 distinct CSV files:
   - `Acceleration _ Braking-data-{race_id[:8]}.csv`: `created_at`, `Acceleration`, `Braking`
   - `Gear _ RPM-data-{race_id[:8]}.csv`: `created_at`, `Gear`, `RPM`
   - `Speed-data-{race_id[:8]}.csv`: `Speed`, `created_at`
   - `Lap Times-data-{race_id[:8]}.csv`: `Lap`, `Time`

## Command Execution
```powershell
python execution/download_race_csvs.py "<grafana_url>"
```

## Edge Cases & Limitations
- **CORS Constraints**: Direct browser requests to Grafana require CORS headers or passing requests through `execution/server.py`.
- **Datasource UID**: Default datasource UID is `PB75371D3CF09B6A8` (PostgreSQL). If Grafana uses a different UID, update the script.
- **Empty Query Results**: If Grafana returns empty frame values, verify `var-race` exists in PostgreSQL database table `points`.
