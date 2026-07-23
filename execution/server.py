#!/usr/bin/env python3
"""
Layer 3 Execution Script: Local CORS Proxy & Dashboard Web Server
Serves the dashboard at http://localhost:8080 with CORS proxy for Grafana API.
"""

import http.server
import socketserver
import urllib.request
import urllib.parse
import os
import sys
import json

PORT = 8080
DIRECTORY = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

class CORSProxyHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=DIRECTORY, **kwargs)

    def end_headers(self):
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type, X-Grafana-Target, X-Grafana-Url')
        super().end_headers()

    def do_OPTIONS(self):
        self.send_response(200)
        self.end_headers()

    def do_POST(self):
        if self.path.startswith('/api/ds/query'):
            content_length = int(self.headers.get('Content-Length', 0))
            post_data = self.rfile.read(content_length)

            target = self.headers.get('X-Grafana-Target') or self.headers.get('X-Grafana-Url')
            if not target:
                parsed_path = urllib.parse.urlparse(self.path)
                query_params = urllib.parse.parse_qs(parsed_path.query)
                if 'target' in query_params:
                    target = query_params['target'][0]

            if target:
                p = urllib.parse.urlparse(target)
                target_url = f"{p.scheme}://{p.netloc}/api/ds/query"
            else:
                target_url = os.environ.get('GRAFANA_URL', 'http://192.168.18.10:3000/api/ds/query')

            req = urllib.request.Request(
                target_url,
                data=post_data,
                headers={'Content-Type': 'application/json'}
            )

            try:
                with urllib.request.urlopen(req) as resp:
                    response_data = resp.read()
                    self.send_response(resp.status)
                    self.send_header('Content-Type', 'application/json')
                    self.end_headers()
                    self.wfile.write(response_data)
            except Exception as e:
                self.send_response(500)
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(json.dumps({"error": str(e)}).encode('utf-8'))
        else:
            self.send_response(404)
            self.end_headers()

if __name__ == '__main__':
    print(f"[OK] SimTelemetry Server running at http://localhost:{PORT}")
    print(f"[OK] Serving files from: {DIRECTORY}")
    print(f"[OK] Grafana CORS Proxy enabled at http://localhost:{PORT}/api/ds/query\n")
    
    class ThreadingServer(socketserver.ThreadingMixIn, socketserver.TCPServer):
        daemon_threads = True
        allow_reuse_address = True

    with ThreadingServer(("", PORT), CORSProxyHandler) as httpd:
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\nServer stopped.")
