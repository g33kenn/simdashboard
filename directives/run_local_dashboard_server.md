# SOP: Run Local Dashboard Web Server & CORS Proxy

This directive defines the standard operating procedure for serving the SimTelemetry Pro dashboard locally with CORS proxy capabilities.

## Goal
Host the web dashboard at `http://localhost:8080` while proxying POST queries to Grafana endpoints (`/api/ds/query`) to eliminate cross-origin request errors.

## Execution Tool
- Script: `execution/server.py`
- Port: `8080` (TCP)
- Requirements: Python 3.x standard library (`http.server`, `socketserver`, `urllib`).

## Endpoints Provided
1. Static File Server: Serves `index.html`, `app.js`, `styles.css`, and static assets from repository root.
2. CORS Proxy Endpoint: `POST http://localhost:8080/api/ds/query`
   - Proxies JSON query payloads to Grafana API specified in request header `X-Grafana-Target` or query string parameter `target`.
   - Fallback target: `GRAFANA_URL` environment variable or `http://192.168.18.10:3000/api/ds/query`.

## Command Execution
```powershell
python execution/server.py
```

## Verification
- Open `http://localhost:8080` in Chrome / Edge.
- Verify status output in terminal:
  `[OK] SimTelemetry Server running at http://localhost:8080`
  `[OK] Grafana CORS Proxy enabled at http://localhost:8080/api/ds/query`
