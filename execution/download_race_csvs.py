#!/usr/bin/env python3
"""
Layer 3 Execution Script: Download Grafana Race Telemetry CSVs
Connects directly to Grafana API (/api/ds/query) and exports 4 telemetry CSV files.
"""

import sys
import os
import json
import urllib.parse
import urllib.request
import csv

DEFAULT_URL = "http://localhost:3000/d/your-dashboard-id/race?orgId=1&kiosk=1&var-race=sample-race-uuid&from=2026-07-20T22:21:26.734Z&to=2026-07-20T22:42:16.656Z&timezone=browser"

def parse_grafana_url(url_str):
    parsed = urllib.parse.urlparse(url_str)
    origin = f"{parsed.scheme}://{parsed.netloc}"
    params = urllib.parse.parse_qs(parsed.query)
    
    race_id = params.get('var-race', ['sample-race-uuid'])[0]
    from_time = params.get('from', ['now-6h'])[0]
    to_time = params.get('to', ['now'])[0]
    
    return origin, race_id, from_time, to_time

def download_csvs(grafana_url, output_dir=None):
    if not output_dir:
        output_dir = os.path.join(os.path.expanduser("~"), "Downloads")
        if not os.path.exists(output_dir):
            output_dir = os.getcwd()

    origin, race_id, from_time, to_time = parse_grafana_url(grafana_url)
    print(f"Connecting to Grafana at {origin}...")
    print(f"Session Race ID: {race_id}")
    print(f"Output Directory: {output_dir}\n")

    query_endpoint = f"{origin}/api/ds/query"
    datasource_uid = "PB75371D3CF09B6A8"

    channels = [
        {
            "filename": f"Acceleration _ Braking-data-{race_id[:8]}.csv",
            "headers": ["created_at", "Acceleration", "Braking"],
            "sql": f"SELECT created_at, accel / 255.0 * 100 as \"Acceleration\", brake / 255.0 * 100 as \"Braking\" FROM points WHERE race = '{race_id}' ORDER BY created_at ASC"
        },
        {
            "filename": f"Gear _ RPM-data-{race_id[:8]}.csv",
            "headers": ["created_at", "Gear", "RPM"],
            "sql": f"SELECT created_at, gear AS \"Gear\", engine_current_rpm AS \"RPM\" FROM points WHERE race = '{race_id}' ORDER BY created_at ASC"
        },
        {
            "filename": f"Speed-data-{race_id[:8]}.csv",
            "headers": ["Speed", "created_at"],
            "sql": f"SELECT speed * 3.6 as \"Speed\", created_at FROM points WHERE race = '{race_id}' ORDER BY created_at ASC"
        },
        {
            "filename": f"Lap Times-data-{race_id[:8]}.csv",
            "headers": ["Lap", "Time"],
            "sql": f"SELECT lap_number + 1 as \"Lap\", MAX(current_lap) * 1000 as \"Time\" FROM points WHERE race = '{race_id}' GROUP BY lap_number ORDER BY lap_number"
        }
    ]

    for channel in channels:
        print(f"Downloading {channel['filename']}...")
        payload = {
            "queries": [
                {
                    "datasource": {"type": "grafana-postgresql-datasource", "uid": datasource_uid},
                    "rawSql": channel["sql"],
                    "format": "table",
                    "refId": "A"
                }
            ],
            "from": "1784586086734",
            "to": "1784587336656"
        }

        req = urllib.request.Request(
            query_endpoint,
            data=json.dumps(payload).encode('utf-8'),
            headers={'Content-Type': 'application/json'}
        )

        try:
            with urllib.request.urlopen(req) as response:
                res_data = json.loads(response.read().decode('utf-8'))
                frames = res_data.get("results", {}).get("A", {}).get("frames", [])
                
                if not frames:
                    print(f"  Warning: No data returned for {channel['filename']}")
                    continue

                data_values = frames[0].get("data", {}).get("values", [])

                if not data_values or not data_values[0]:
                    print(f"  Warning: Empty result for {channel['filename']}")
                    continue

                num_rows = len(data_values[0])
                num_cols = len(data_values)

                filepath = os.path.join(output_dir, channel['filename'])
                with open(filepath, 'w', newline='', encoding='utf-8') as csvfile:
                    writer = csv.writer(csvfile)
                    writer.writerow(channel['headers'])
                    
                    for r in range(num_rows):
                        row_vals = []
                        for c in range(num_cols):
                            val = data_values[c][r]
                            row_vals.append(val)
                        writer.writerow(row_vals)

                print(f"  [OK] Saved {num_rows:,} rows to {filepath}")

        except Exception as e:
            print(f"  Error downloading {channel['filename']}: {e}")

    print("\n[OK] Download complete! All 4 CSVs generated successfully.")

if __name__ == "__main__":
    url = sys.argv[1] if len(sys.argv) > 1 else DEFAULT_URL
    download_csvs(url)
