# Directives (Layer 1)

This directory contains standard operating procedure (SOP) files in Markdown format.
Directives define goals, inputs, execution steps, expected outputs, and edge case handling for tasks.

## Available Directives

- **[fetch_grafana_telemetry.md](file:///z:/Antigravity/SimDashboard/directives/fetch_grafana_telemetry.md)**: SOP for connecting to Grafana API, running PostgreSQL telemetry queries, and exporting the 4 channel CSV files using `execution/download_race_csvs.py`.
- **[run_local_dashboard_server.md](file:///z:/Antigravity/SimDashboard/directives/run_local_dashboard_server.md)**: SOP for launching the local web server and CORS proxy at `http://localhost:8080` using `execution/server.py`.
