/**
 * Sim Racing Telemetry Analytics - Application Engine
 * Direct CSV Downloader with Auto CORS Proxy Fallback
 */

document.addEventListener('DOMContentLoaded', () => {
    // State Container
    const state = {
        datasets: {
            speed: [],
            accelBrake: [],
            gearRpm: [],
            lapTimes: []
        },
        charts: {},
        syncCrosshair: true,
        useDecimation: true,
        sessionSource: 'none'
    };

    // UI Elements
    const elements = {
        ingestionSection: document.getElementById('ingestion-section'),
        btnToggleInput: document.getElementById('btn-toggle-input'),
        btnLoadSample: document.getElementById('btn-load-sample'),
        btnGenerateLinks: document.getElementById('btn-generate-links'),
        grafanaUrlInput: document.getElementById('grafana-url'),
        generatedLinksContainer: document.getElementById('generated-links-container'),
        statusBanner: document.getElementById('connection-status'),
        dropzone: document.getElementById('dropzone'),
        csvFileInput: document.getElementById('csv-file-input'),
        uploadedFilesStatus: document.getElementById('uploaded-files-status'),
        sessionSummary: document.getElementById('session-summary'),
        dashboardContent: document.getElementById('dashboard-content'),
        toggleSyncCursor: document.getElementById('toggle-sync-cursor'),
        toggleDecimation: document.getElementById('toggle-decimation'),
        metricsTableBody: document.querySelector('#metrics-table tbody'),
        // Scrub Values
        valSpeed: document.getElementById('val-speed'),
        valAccel: document.getElementById('val-accel'),
        valBrake: document.getElementById('val-brake'),
        valGear: document.getElementById('val-gear'),
        valRpm: document.getElementById('val-rpm'),
        valLaptime: document.getElementById('val-laptime'),
        // Summary Stats
        statRaceId: document.getElementById('stat-race-id'),
        statDataPoints: document.getElementById('stat-data-points'),
        statTopSpeed: document.getElementById('stat-top-speed'),
        statMaxRpm: document.getElementById('stat-max-rpm'),
        statPeakBraking: document.getElementById('stat-peak-braking'),
        statDuration: document.getElementById('stat-duration'),
        // Download Buttons
        btnDownloadAccel: document.getElementById('btn-download-accel'),
        btnDownloadGear: document.getElementById('btn-download-gear'),
        btnDownloadSpeed: document.getElementById('btn-download-speed'),
        btnDownloadLaptimes: document.getElementById('btn-download-laptimes'),
        // Zoom Controls
        btnZoomIn: document.getElementById('btn-zoom-in'),
        btnZoomOut: document.getElementById('btn-zoom-out'),
        btnResetZoom: document.getElementById('btn-reset-zoom')
    };

    // --------------------------------------------------------------------------
    // Event Listeners Initialization
    // --------------------------------------------------------------------------
    initTabs();
    initDragAndDrop();
    
    elements.btnToggleInput.addEventListener('click', () => {
        elements.ingestionSection.classList.toggle('hidden');
    });

    elements.btnLoadSample.addEventListener('click', () => {
        loadDemoSession();
    });

    elements.btnGenerateLinks.addEventListener('click', () => {
        handleGenerateGrafanaLinks();
    });

    elements.toggleSyncCursor.addEventListener('change', (e) => {
        state.syncCrosshair = e.target.checked;
    });

    elements.toggleDecimation.addEventListener('change', (e) => {
        state.useDecimation = e.target.checked;
        renderDashboardCharts();
    });

    // Zoom Controls Click Handlers
    if (elements.btnZoomIn) {
        elements.btnZoomIn.addEventListener('click', () => zoomTelemetry(1.25));
    }
    if (elements.btnZoomOut) {
        elements.btnZoomOut.addEventListener('click', () => zoomTelemetry(0.8));
    }
    if (elements.btnResetZoom) {
        elements.btnResetZoom.addEventListener('click', () => resetAllTelemetryZoom());
    }

    // 4 Channel Direct Download Button Click Handlers
    elements.btnDownloadAccel.addEventListener('click', () => triggerChannelDownload('accelBrake'));
    elements.btnDownloadGear.addEventListener('click', () => triggerChannelDownload('gearRpm'));
    elements.btnDownloadSpeed.addEventListener('click', () => triggerChannelDownload('speed'));
    elements.btnDownloadLaptimes.addEventListener('click', () => triggerChannelDownload('lapTimes'));

    // Auto-setup on initial page load if URL is set
    if (elements.grafanaUrlInput.value.trim()) {
        handleGenerateGrafanaLinks();
    }

    // --------------------------------------------------------------------------
    // Tab & Drag/Drop Handling
    // --------------------------------------------------------------------------
    function initTabs() {
        const tabBtns = document.querySelectorAll('.tab-btn');
        tabBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                tabBtns.forEach(b => b.classList.remove('active'));
                document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
                
                btn.classList.add('active');
                const targetTab = btn.getAttribute('data-tab');
                document.getElementById(targetTab).classList.add('active');
            });
        });
    }

    function initDragAndDrop() {
        const dropzone = elements.dropzone;
        const fileInput = elements.csvFileInput;

        ['dragenter', 'dragover'].forEach(eventName => {
            dropzone.addEventListener(eventName, (e) => {
                e.preventDefault();
                dropzone.classList.add('dragover');
            }, false);
        });

        ['dragleave', 'drop'].forEach(eventName => {
            dropzone.addEventListener(eventName, (e) => {
                e.preventDefault();
                dropzone.classList.remove('dragover');
            }, false);
        });

        dropzone.addEventListener('drop', (e) => {
            const files = Array.from(e.dataTransfer.files);
            handleCSVFiles(files);
        });

        fileInput.addEventListener('change', (e) => {
            const files = Array.from(e.target.files);
            handleCSVFiles(files);
        });
    }

    // --------------------------------------------------------------------------
    // Direct Grafana CSV Downloader Engine
    // --------------------------------------------------------------------------
    async function handleGenerateGrafanaLinks() {
        const rawUrl = elements.grafanaUrlInput.value.trim();
        if (!rawUrl) {
            showStatus('Please enter a Grafana dashboard URL.', 'error');
            return;
        }

        try {
            elements.generatedLinksContainer.classList.remove('hidden');
            showStatus('Generating and downloading 4 telemetry CSV files...', 'info');

            const channels = ['accelBrake', 'gearRpm', 'speed', 'lapTimes'];
            for (let i = 0; i < channels.length; i++) {
                await triggerChannelDownload(channels[i]);
                await new Promise(r => setTimeout(r, 350));
            }
            showStatus('✓ All 4 CSV files generated and downloaded to your Downloads folder!', 'success');
        } catch (e) {
            showStatus('Invalid Grafana URL format or connection error.', 'error');
        }
    }

    async function triggerChannelDownload(channelKey) {
        const rawUrl = elements.grafanaUrlInput.value.trim();
        if (!rawUrl) return;

        try {
            const urlObj = new URL(rawUrl);
            const raceParam = urlObj.searchParams.get('var-race') || '80a636db-e507-4912-9ed5-4930bf5490b6';
            const fromParam = parseTimestampMs(urlObj.searchParams.get('from'), '0');
            const toParam = parseTimestampMs(urlObj.searchParams.get('to'), '2500000000000');
            const shortRace = raceParam.substring(0, 8);

            const channelDefs = {
                accelBrake: {
                    filename: `Acceleration _ Braking-data-${shortRace}.csv`,
                    headers: ['created_at', 'Acceleration', 'Braking'],
                    sql: `SELECT created_at, accel / 255.0 * 100 as "Acceleration", brake / 255.0 * 100 as "Braking" FROM points WHERE race = '${raceParam}' ORDER BY created_at ASC`
                },
                gearRpm: {
                    filename: `Gear _ RPM-data-${shortRace}.csv`,
                    headers: ['created_at', 'Gear', 'RPM'],
                    sql: `SELECT created_at, gear AS "Gear", engine_current_rpm AS "RPM" FROM points WHERE race = '${raceParam}' ORDER BY created_at ASC`
                },
                speed: {
                    filename: `Speed-data-${shortRace}.csv`,
                    headers: ['Speed', 'created_at'],
                    sql: `SELECT speed * 3.6 as "Speed", created_at FROM points WHERE race = '${raceParam}' ORDER BY created_at ASC`
                },
                lapTimes: {
                    filename: `Lap Times-data-${shortRace}.csv`,
                    headers: ['Lap', 'Time'],
                    sql: `SELECT lap_number + 1 as "Lap", MAX(current_lap) * 1000 as "Time" FROM points WHERE race = '${raceParam}' GROUP BY lap_number ORDER BY lap_number`
                }
            };

            const ch = channelDefs[channelKey];
            if (!ch) return;

            showStatus(`Downloading ${ch.filename}...`, 'info');

            // Attempt fetch via CORS proxy or direct
            const csvText = await fetchGrafanaCSVWithProxy(urlObj.origin, ch.sql, ch.headers, fromParam, toParam);
            
            if (csvText !== null) {
                triggerBrowserDownload(csvText, ch.filename);
                showStatus(`✓ Downloaded ${ch.filename}!`, 'success');
            } else {
                showStatus(`❌ Failed to fetch ${ch.filename}. Make sure server.py is running.`, 'error');
            }

        } catch (err) {
            console.error(err);
            showStatus(`❌ Error processing download for ${channelKey}: ${err.message}`, 'error');
        }
    }

    function parseTimestampMs(strVal, defaultVal) {
        if (!strVal) return defaultVal;
        if (/^\d+$/.test(strVal)) return strVal;
        const parsed = Date.parse(strVal);
        return isNaN(parsed) ? defaultVal : String(parsed);
    }

    async function fetchGrafanaCSVWithProxy(origin, sqlQuery, headers, fromMs, toMs) {
        // Try local server proxy endpoint first (relative and absolute), then direct origin
        const endpoints = [
            `http://localhost:8080/api/ds/query?target=${encodeURIComponent(origin)}`,
            `/api/ds/query?target=${encodeURIComponent(origin)}`,
            `${origin}/api/ds/query`
        ];

        for (const endpoint of endpoints) {
            try {
                const payload = {
                    queries: [
                        {
                            datasource: { type: 'grafana-postgresql-datasource', uid: 'PB75371D3CF09B6A8' },
                            rawSql: sqlQuery,
                            format: 'table',
                            refId: 'A'
                        }
                    ],
                    from: fromMs || '0',
                    to: toMs || '2500000000000'
                };

                const response = await fetch(endpoint, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'X-Grafana-Target': origin
                    },
                    body: JSON.stringify(payload)
                });

                if (response.ok) {
                    const resData = await response.json();
                    const frames = resData?.results?.A?.frames;
                    
                    const headerLine = headers.map(h => `"${h}"`).join(',');
                    if (!frames || frames.length === 0) {
                        return headerLine;
                    }

                    const values = frames[0]?.data?.values;
                    if (!values || values.length === 0 || !values[0] || values[0].length === 0) {
                        return headerLine;
                    }

                    const numRows = values[0].length;
                    const numCols = values.length;

                    const lines = [headerLine];

                    for (let r = 0; r < numRows; r++) {
                        const rowVals = [];
                        for (let c = 0; c < numCols; c++) {
                            let rawVal = values[c][r];
                            if (typeof rawVal === 'string' && rawVal.includes('T')) {
                                rowVals.push(`"${rawVal.replace('T', ' ').substring(0, 19)}"`);
                            } else if (typeof rawVal === 'number') {
                                rowVals.push(rawVal);
                            } else {
                                rowVals.push(rawVal !== null && rawVal !== undefined ? `"${rawVal}"` : '""');
                            }
                        }
                        lines.push(rowVals.join(','));
                    }

                    return lines.join('\n');
                }
            } catch (e) {
                // Ignore and try next endpoint
            }
        }
        return null;
    }

    function triggerBrowserDownload(csvContent, filename) {
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.style.display = 'none';
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        setTimeout(() => {
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
        }, 100);
    }

    // --------------------------------------------------------------------------
    // Real CSV Parsing Engine
    // --------------------------------------------------------------------------
    function handleCSVFiles(files) {
        showStatus('Processing uploaded CSV files...', 'info');
        let processedCount = 0;

        files.forEach(file => {
            Papa.parse(file, {
                header: true,
                dynamicTyping: false,
                skipEmptyLines: true,
                complete: (results) => {
                    parseAndStoreCSVChannel(file.name, results.data);
                    processedCount++;
                    if (processedCount === files.length) {
                        renderIngestedSession('Uploaded CSV Files');
                    }
                }
            });
        });
    }

    function parseAndStoreCSVChannel(fileName, rawData) {
        if (!rawData || rawData.length === 0) return;

        const sampleRow = rawData[0];
        const rawHeaders = Object.keys(sampleRow);
        const headers = rawHeaders.map(h => h.trim().replace(/^["']|["']$/g, ''));

        if (headers.includes('Acceleration') || headers.includes('Braking')) {
            state.datasets.accelBrake = rawData.map(row => {
                const time = getRowValue(row, rawHeaders, ['created_at', 'time', 'Time']);
                const accelStr = getRowValue(row, rawHeaders, ['Acceleration', 'acceleration']);
                const brakeStr = getRowValue(row, rawHeaders, ['Braking', 'braking']);
                return {
                    time: formatTimestamp(time),
                    accel: cleanNumeric(accelStr),
                    brake: cleanNumeric(brakeStr)
                };
            }).filter(p => p.time !== null);
            addFileBadge('Acceleration / Braking CSV', fileName, state.datasets.accelBrake.length);

        } else if (headers.includes('Gear') || headers.includes('RPM')) {
            state.datasets.gearRpm = rawData.map(row => {
                const time = getRowValue(row, rawHeaders, ['created_at', 'time', 'Time']);
                const gearStr = getRowValue(row, rawHeaders, ['Gear', 'gear']);
                const rpmStr = getRowValue(row, rawHeaders, ['RPM', 'rpm']);
                return {
                    time: formatTimestamp(time),
                    gear: Math.round(cleanNumeric(gearStr)),
                    rpm: Math.round(cleanNumeric(rpmStr))
                };
            }).filter(p => p.time !== null);
            addFileBadge('Gear / RPM CSV', fileName, state.datasets.gearRpm.length);

        } else if (headers.includes('Speed')) {
            state.datasets.speed = rawData.map(row => {
                const time = getRowValue(row, rawHeaders, ['created_at', 'time', 'Time']);
                const speedStr = getRowValue(row, rawHeaders, ['Speed', 'speed']);
                return {
                    time: formatTimestamp(time),
                    speed: cleanNumeric(speedStr)
                };
            }).filter(p => p.time !== null);
            addFileBadge('Speed CSV', fileName, state.datasets.speed.length);

        } else if (headers.includes('Lap') || headers.includes('Time') || headers.includes('LapTime')) {
            state.datasets.lapTimes = rawData.map(row => {
                const lapStr = getRowValue(row, rawHeaders, ['Lap', 'lap']);
                const timeStr = getRowValue(row, rawHeaders, ['Time', 'time', 'LapTime']);
                const sec = parseLapTimeString(timeStr);
                return {
                    lap: parseInt(lapStr, 10) || 1,
                    time: formatLapTime(sec),
                    seconds: sec
                };
            });
            addFileBadge('Lap Times CSV', fileName, state.datasets.lapTimes.length);
        }
    }

    function getRowValue(row, keys, possibleNames) {
        for (const k of keys) {
            const cleanK = k.trim().replace(/^["']|["']$/g, '');
            if (possibleNames.includes(cleanK)) {
                return row[k];
            }
        }
        return '';
    }

    function cleanNumeric(val) {
        if (val === null || val === undefined) return 0;
        const str = val.toString().trim().replace(/%/g, '').replace(/rpm/gi, '').replace(/km\/h/gi, '');
        const num = parseFloat(str);
        return isNaN(num) ? 0 : num;
    }

    function formatTimestamp(timeStr) {
        if (!timeStr) return null;
        const str = timeStr.toString().trim();
        
        // Handle Unix epoch timestamps (ms or sec, e.g. 1784586086735)
        if (/^\d{10,13}$/.test(str)) {
            const num = parseInt(str, 10);
            const ms = num < 1e11 ? num * 1000 : num;
            const d = new Date(ms);
            if (!isNaN(d.getTime())) {
                const hh = String(d.getHours()).padStart(2, '0');
                const mm = String(d.getMinutes()).padStart(2, '0');
                const ss = String(d.getSeconds()).padStart(2, '0');
                return `${hh}:${mm}:${ss}`;
            }
        }
        
        if (str.includes('T')) {
            const timePart = str.split('T')[1];
            if (timePart) {
                return timePart.substring(0, 8);
            }
        }

        if (str.includes(' ')) {
            const timePart = str.split(' ')[1];
            return timePart.substring(0, 8);
        }

        return str;
    }

    function parseLapTimeString(timeStr) {
        if (!timeStr) return 0;
        const str = timeStr.toString().trim();
        
        if (str.includes('m') || str.includes('s')) {
            const mMatch = str.match(/(\d+)\s*m/i);
            const sMatch = str.match(/([\d.]+)\s*s/i);
            const m = mMatch ? parseFloat(mMatch[1]) : 0;
            const s = sMatch ? parseFloat(sMatch[1]) : 0;
            return m * 60 + s;
        }
        if (str.includes(':')) {
            const parts = str.split(':');
            return parseFloat(parts[0]) * 60 + parseFloat(parts[1]);
        }
        let num = parseFloat(str) || 0;
        if (num > 1000) {
            num = num / 1000;
        }
        return num;
    }

    function formatLapTime(secVal) {
        if (secVal === null || secVal === undefined || isNaN(secVal) || secVal === 0) return '--';
        let totalSec = parseFloat(secVal);
        if (totalSec > 1000) totalSec /= 1000;
        
        const mins = Math.floor(totalSec / 60);
        const remSec = totalSec % 60;
        const secStr = (remSec < 10 && mins > 0 ? '0' : '') + remSec.toFixed(3);
        
        return mins > 0 ? `${mins}m${secStr}s` : `${secStr}s`;
    }

    function addFileBadge(channel, fileName, rowsCount) {
        const badge = document.createElement('div');
        badge.className = 'file-badge loaded';
        badge.innerHTML = `<span>✓</span> <strong>${channel}:</strong> ${fileName} (${rowsCount.toLocaleString()} rows)`;
        elements.uploadedFilesStatus.appendChild(badge);
    }

    function showStatus(message, type) {
        elements.statusBanner.className = `status-banner ${type}`;
        elements.statusBanner.textContent = message;
        elements.statusBanner.classList.remove('hidden');
    }

    // --------------------------------------------------------------------------
    // Render Ingested Session (Real Ingested Data)
    // --------------------------------------------------------------------------
    function renderIngestedSession(sourceName) {
        state.sessionSource = sourceName;

        let totalDataPoints = 0;
        let topSpeed = 0;
        let maxRpm = 0;
        let peakBrake = 0;

        if (state.datasets.speed.length > 0) {
            totalDataPoints += state.datasets.speed.length;
            topSpeed = Math.max(...state.datasets.speed.map(p => p.speed));
        }

        if (state.datasets.gearRpm.length > 0) {
            totalDataPoints += state.datasets.gearRpm.length;
            maxRpm = Math.max(...state.datasets.gearRpm.map(p => p.rpm));
        }

        if (state.datasets.accelBrake.length > 0) {
            totalDataPoints += state.datasets.accelBrake.length;
            peakBrake = Math.max(...state.datasets.accelBrake.map(p => p.brake));
        }

        elements.statRaceId.textContent = sourceName;
        elements.statDataPoints.textContent = totalDataPoints.toLocaleString();
        elements.statTopSpeed.textContent = topSpeed > 0 ? `${Math.round(topSpeed)} km/h` : '--';
        elements.statMaxRpm.textContent = maxRpm > 0 ? `${Math.round(maxRpm).toLocaleString()} RPM` : '--';
        elements.statPeakBraking.textContent = peakBrake > 0 ? `${Math.round(peakBrake)}%` : '--';

        const times = [
            ...state.datasets.speed.map(p => p.time),
            ...state.datasets.accelBrake.map(p => p.time),
            ...state.datasets.gearRpm.map(p => p.time)
        ].filter(Boolean);

        if (times.length > 0) {
            elements.statDuration.textContent = `${times[0]} - ${times[times.length - 1]}`;
        }

        renderDashboardCharts();
        renderAnalysisTable();

        elements.sessionSummary.classList.remove('hidden');
        elements.dashboardContent.classList.remove('hidden');
        showStatus(`Loaded telemetry from: ${sourceName}`, 'success');
    }

    // --------------------------------------------------------------------------
    // Synchronized Zoom & Pan Engine for Telemetry Charts
    // --------------------------------------------------------------------------
    let isSyncingZoom = false;

    function syncZoomPan(sourceChart) {
        if (isSyncingZoom || !sourceChart) return;
        isSyncingZoom = true;

        try {
            const sourceScale = sourceChart.scales?.x;
            if (!sourceScale) return;

            const sourceMin = sourceScale.min;
            const sourceMax = sourceScale.max;
            const sourceTotal = sourceChart.data?.labels?.length || 1;

            const minRatio = sourceMin / sourceTotal;
            const maxRatio = sourceMax / sourceTotal;

            const telemetryCharts = [state.charts.speed, state.charts.accelBrake, state.charts.gearRpm];

            telemetryCharts.forEach(chart => {
                if (chart && chart !== sourceChart && chart.scales && chart.scales.x) {
                    const targetTotal = chart.data?.labels?.length || 1;
                    const targetMin = Math.max(0, Math.floor(minRatio * targetTotal));
                    const targetMax = Math.min(targetTotal - 1, Math.ceil(maxRatio * targetTotal));

                    chart.options.scales.x.min = targetMin;
                    chart.options.scales.x.max = targetMax;
                    chart.update('none');
                }
            });
        } catch (err) {
            console.error('Error in zoom sync:', err);
        } finally {
            isSyncingZoom = false;
        }
    }

    function resetAllTelemetryZoom() {
        isSyncingZoom = true;
        try {
            const telemetryCharts = [state.charts.speed, state.charts.accelBrake, state.charts.gearRpm];
            telemetryCharts.forEach(chart => {
                if (chart) {
                    if (typeof chart.resetZoom === 'function') {
                        chart.resetZoom('none');
                    }
                    if (chart.options?.scales?.x) {
                        delete chart.options.scales.x.min;
                        delete chart.options.scales.x.max;
                    }
                    chart.update();
                }
            });
        } finally {
            isSyncingZoom = false;
        }
    }

    function zoomTelemetry(direction) {
        const activeChart = state.charts.speed || state.charts.accelBrake || state.charts.gearRpm;
        if (!activeChart) return;

        if (typeof activeChart.zoom === 'function') {
            activeChart.zoom(direction);
            syncZoomPan(activeChart);
        } else {
            const scale = activeChart.scales.x;
            if (!scale) return;
            const currentMin = scale.min;
            const currentMax = scale.max;
            const range = currentMax - currentMin;
            const center = currentMin + range / 2;
            const newRange = range / direction;

            const total = activeChart.data?.labels?.length || 1;
            const newMin = Math.max(0, Math.round(center - newRange / 2));
            const newMax = Math.min(total - 1, Math.round(center + newRange / 2));

            activeChart.options.scales.x.min = newMin;
            activeChart.options.scales.x.max = newMax;
            activeChart.update('none');
            syncZoomPan(activeChart);
        }
    }

    // --------------------------------------------------------------------------
    // GPU-Accelerated Chart.js Visualization Engine (Timestamp Matched)
    // --------------------------------------------------------------------------
    function renderDashboardCharts() {
        const commonOptions = {
            responsive: true,
            maintainAspectRatio: false,
            animation: false,
            interaction: {
                mode: 'index',
                intersect: false,
            },
            plugins: {
                legend: { display: false },
                tooltip: {
                    enabled: true,
                    backgroundColor: '#121824',
                    titleColor: '#06b6d4',
                    bodyColor: '#f8fafc',
                    borderColor: '#1e293b',
                    borderWidth: 1,
                },
                decimation: {
                    enabled: state.useDecimation,
                    algorithm: 'min-max',
                },
                zoom: {
                    zoom: {
                        wheel: { enabled: true, speed: 0.08 },
                        pinch: { enabled: true },
                        mode: 'x',
                        onZoom: ({ chart }) => syncZoomPan(chart),
                        onZoomComplete: ({ chart }) => syncZoomPan(chart)
                    },
                    pan: {
                        enabled: true,
                        mode: 'x',
                        onPan: ({ chart }) => syncZoomPan(chart),
                        onPanComplete: ({ chart }) => syncZoomPan(chart)
                    }
                }
            },
            scales: {
                x: {
                    grid: { color: '#1e293b' },
                    ticks: { color: '#64748b', maxTicksLimit: 14, font: { family: 'JetBrains Mono' } }
                },
                y: {
                    grid: { color: '#1e293b' },
                    ticks: { color: '#94a3b8', font: { family: 'JetBrains Mono' } }
                }
            }
        };

        // 1. Vehicle Speed Chart
        destroyChart('speed');
        if (state.datasets.speed.length > 0) {
            const ctxSpeed = document.getElementById('chart-speed').getContext('2d');
            ctxSpeed.canvas.addEventListener('dblclick', resetAllTelemetryZoom);
            state.charts.speed = new Chart(ctxSpeed, {
                type: 'line',
                data: {
                    labels: state.datasets.speed.map(p => p.time),
                    datasets: [{
                        label: 'Speed (km/h)',
                        data: state.datasets.speed.map(p => p.speed),
                        borderColor: '#06b6d4',
                        borderWidth: 1.8,
                        pointRadius: 0
                    }]
                },
                options: {
                    ...commonOptions,
                    plugins: {
                        ...commonOptions.plugins,
                        tooltip: {
                            ...commonOptions.plugins.tooltip,
                            callbacks: {
                                label: (context) => `Speed: ${Math.round(context.raw)} km/h`
                            }
                        }
                    },
                    onHover: (e, activeElements) => {
                        if (state.syncCrosshair && activeElements.length > 0) {
                            const p = state.datasets.speed[activeElements[0].index];
                            if (p) elements.valSpeed.textContent = `${Math.round(p.speed)} km/h (${p.time})`;
                        }
                    }
                }
            });
        }

        // 2. Throttle & Braking Chart
        destroyChart('accelBrake');
        if (state.datasets.accelBrake.length > 0) {
            const ctxAccelBrake = document.getElementById('chart-accel-brake').getContext('2d');
            ctxAccelBrake.canvas.addEventListener('dblclick', resetAllTelemetryZoom);
            state.charts.accelBrake = new Chart(ctxAccelBrake, {
                type: 'line',
                data: {
                    labels: state.datasets.accelBrake.map(p => p.time),
                    datasets: [
                        {
                            label: 'Throttle (%)',
                            data: state.datasets.accelBrake.map(p => p.accel),
                            borderColor: '#22c55e',
                            borderWidth: 1.5,
                            pointRadius: 0,
                            fill: { target: 'origin', above: 'rgba(34, 197, 94, 0.1)' }
                        },
                        {
                            label: 'Braking (%)',
                            data: state.datasets.accelBrake.map(p => p.brake),
                            borderColor: '#ef4444',
                            borderWidth: 1.5,
                            pointRadius: 0,
                            fill: { target: 'origin', above: 'rgba(239, 68, 68, 0.15)' }
                        }
                    ]
                },
                options: {
                    ...commonOptions,
                    plugins: {
                        ...commonOptions.plugins,
                        tooltip: {
                            ...commonOptions.plugins.tooltip,
                            callbacks: {
                                label: (context) => `${context.dataset.label}: ${Math.round(context.raw)}%`
                            }
                        }
                    },
                    onHover: (e, activeElements) => {
                        if (state.syncCrosshair && activeElements.length > 0) {
                            const p = state.datasets.accelBrake[activeElements[0].index];
                            if (p) {
                                elements.valAccel.textContent = `T: ${Math.round(p.accel)}%`;
                                elements.valBrake.textContent = `B: ${Math.round(p.brake)}%`;
                            }
                        }
                    }
                }
            });
        }

        // 3. Gear & RPM Chart
        destroyChart('gearRpm');
        if (state.datasets.gearRpm.length > 0) {
            const ctxGearRpm = document.getElementById('chart-gear-rpm').getContext('2d');
            ctxGearRpm.canvas.addEventListener('dblclick', resetAllTelemetryZoom);
            state.charts.gearRpm = new Chart(ctxGearRpm, {
                type: 'line',
                data: {
                    labels: state.datasets.gearRpm.map(p => p.time),
                    datasets: [
                        {
                            label: 'Engine RPM',
                            data: state.datasets.gearRpm.map(p => p.rpm),
                            borderColor: '#f59e0b',
                            borderWidth: 1.8,
                            pointRadius: 0,
                            yAxisID: 'y'
                        },
                        {
                            label: 'Gear',
                            data: state.datasets.gearRpm.map(p => p.gear),
                            borderColor: '#ffffff',
                            borderWidth: 2,
                            pointRadius: 0,
                            stepped: true,
                            yAxisID: 'y1'
                        }
                    ]
                },
                options: {
                    ...commonOptions,
                    plugins: {
                        ...commonOptions.plugins,
                        tooltip: {
                            ...commonOptions.plugins.tooltip,
                            callbacks: {
                                label: (context) => {
                                    if (context.dataset.label === 'Engine RPM') {
                                        return `Engine RPM: ${Math.round(context.raw).toLocaleString()} RPM`;
                                    }
                                    return `${context.dataset.label}: ${context.raw}`;
                                }
                            }
                        }
                    },
                    scales: {
                        ...commonOptions.scales,
                        y: {
                            position: 'left',
                            grid: { color: '#1e293b' },
                            ticks: {
                                color: '#f59e0b',
                                font: { family: 'JetBrains Mono' },
                                callback: (val) => Math.round(val).toLocaleString()
                            }
                        },
                        y1: {
                            position: 'right',
                            min: 1, max: 8,
                            grid: { drawOnChartArea: false },
                            ticks: { color: '#ffffff', stepSize: 1, font: { family: 'JetBrains Mono' } }
                        }
                    },
                    onHover: (e, activeElements) => {
                        if (state.syncCrosshair && activeElements.length > 0) {
                            const p = state.datasets.gearRpm[activeElements[0].index];
                            if (p) {
                                elements.valGear.textContent = `Gear: ${p.gear}`;
                                elements.valRpm.textContent = `${Math.round(p.rpm).toLocaleString()} RPM`;
                            }
                        }
                    }
                }
            });
        }

        // 4. Lap Times Chart (Static, Zoom Disabled)
        destroyChart('laptimes');
        if (state.datasets.lapTimes.length > 0) {
            const ctxLaptimes = document.getElementById('chart-laptimes').getContext('2d');
            state.charts.laptimes = new Chart(ctxLaptimes, {
                type: 'bar',
                data: {
                    labels: state.datasets.lapTimes.map(l => `Lap ${l.lap}`),
                    datasets: [{
                        label: 'Lap Time',
                        data: state.datasets.lapTimes.map(l => l.seconds),
                        backgroundColor: '#a855f7',
                        borderRadius: 6
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: { display: false },
                        tooltip: {
                            backgroundColor: '#121824',
                            titleColor: '#a855f7',
                            bodyColor: '#f8fafc',
                            borderColor: '#1e293b',
                            borderWidth: 1,
                            callbacks: {
                                label: (context) => `Lap Time: ${formatLapTime(context.raw)}`
                            }
                        },
                        zoom: {
                            zoom: { wheel: { enabled: false }, pinch: { enabled: false } },
                            pan: { enabled: false }
                        }
                    },
                    scales: {
                        x: { grid: { color: '#1e293b' }, ticks: { color: '#94a3b8' } },
                        y: {
                            grid: { color: '#1e293b' },
                            ticks: {
                                color: '#94a3b8',
                                callback: (val) => formatLapTime(val)
                            }
                        }
                    },
                    onHover: (e, activeElements) => {
                        if (activeElements.length > 0) {
                            const l = state.datasets.lapTimes[activeElements[0].index];
                            if (l) elements.valLaptime.textContent = `Lap ${l.lap}: ${formatLapTime(l.seconds)}`;
                        }
                    }
                }
            });
        }
    }

    function destroyChart(name) {
        if (state.charts[name]) {
            state.charts[name].destroy();
        }
    }

    // --------------------------------------------------------------------------
    // Demo Session Generator
    // --------------------------------------------------------------------------
    function loadDemoSession() {
        showStatus('Loading demo session...', 'info');

        const demoSpeed = [];
        const demoAccelBrake = [];
        const demoGearRpm = [];

        const totalDurationSec = 180;
        const freqHz = 20;
        const totalSamples = totalDurationSec * freqHz;

        for (let i = 0; i < totalSamples; i++) {
            const timeSec = i / freqHz;
            const timeStr = formatTimeSeconds(timeSec);
            const phase = (timeSec / 45) * Math.PI * 4;

            let speed = 140 + Math.sin(phase) * 75 + Math.cos(phase * 0.5) * 20;
            speed = Math.max(55, Math.min(265, speed));

            let throttle = 0;
            let brake = 0;
            if (Math.sin(phase) > 0) {
                throttle = Math.min(100, (Math.sin(phase) * 115));
            } else {
                brake = Math.min(100, Math.abs(Math.sin(phase)) * 120);
            }

            const gear = Math.min(6, Math.max(1, Math.floor(speed / 42) + 1));
            const rpm = 3200 + (speed % 42) * 130 + (throttle * 15);

            demoSpeed.push({ time: timeStr, speed: parseFloat(speed.toFixed(1)) });
            demoAccelBrake.push({ time: timeStr, accel: Math.round(throttle), brake: Math.round(brake) });
            demoGearRpm.push({ time: timeStr, gear, rpm: Math.round(rpm) });
        }

        state.datasets.speed = demoSpeed;
        state.datasets.accelBrake = demoAccelBrake;
        state.datasets.gearRpm = demoGearRpm;
        state.datasets.lapTimes = [
            { lap: 1, time: '1m08.194s', seconds: 68.194 },
            { lap: 2, time: '1m02.954s', seconds: 62.954 },
            { lap: 3, time: '1m02.641s', seconds: 62.641 },
            { lap: 4, time: '1m01.910s', seconds: 61.910 }
        ];

        renderIngestedSession('Demo Simulated Session');
    }

    // --------------------------------------------------------------------------
    // Driver Analysis Table Generator
    // --------------------------------------------------------------------------
    function renderAnalysisTable() {
        if (state.datasets.speed.length === 0 && state.datasets.accelBrake.length === 0) return;

        const speeds = state.datasets.speed.map(p => p.speed);
        const rpms = state.datasets.gearRpm.map(p => p.rpm);
        const brakes = state.datasets.accelBrake.map(p => p.brake);
        const throttles = state.datasets.accelBrake.map(p => p.accel);

        const avgSpeed = speeds.length > 0 ? Math.round(speeds.reduce((a, b) => a + b, 0) / speeds.length) : '--';
        const maxSpeed = speeds.length > 0 ? Math.round(Math.max(...speeds)) : '--';
        const minSpeed = speeds.length > 0 ? Math.round(Math.min(...speeds)) : '--';

        const maxRpm = rpms.length > 0 ? Math.round(Math.max(...rpms)) : '--';
        const peakBrake = brakes.length > 0 ? Math.round(Math.max(...brakes)) : '--';
        const fullThrottlePct = throttles.length > 0 ? Math.round((throttles.filter(t => t > 95).length / throttles.length) * 100) : '--';

        elements.metricsTableBody.innerHTML = `
            <tr>
                <td><strong>Vehicle Speed</strong></td>
                <td>${minSpeed} km/h</td>
                <td class="text-cyan">${maxSpeed} km/h</td>
                <td>${avgSpeed} km/h</td>
                <td><span class="text-green">Direct Speed telemetry parsed from dataset timestamps.</span></td>
            </tr>
            <tr>
                <td><strong>Engine RPM & Gearing</strong></td>
                <td>--</td>
                <td class="text-amber">${typeof maxRpm === 'number' ? maxRpm.toLocaleString() : maxRpm} RPM</td>
                <td>--</td>
                <td>Direct RPM and Gearing trace aligned by time.</td>
            </tr>
            <tr>
                <td><strong>Braking Application</strong></td>
                <td>0%</td>
                <td class="text-red">${peakBrake}%</td>
                <td>--</td>
                <td>Braking trace mapped to dataset created_at timestamps.</td>
            </tr>
            <tr>
                <td><strong>Full Throttle Commitment</strong></td>
                <td>--</td>
                <td class="text-green">${fullThrottlePct}% duration</td>
                <td>--</td>
                <td>Throttle percentage calculated from dataset trace.</td>
            </tr>
        `;
    }

    function formatTimeSeconds(seconds) {
        const mins = Math.floor(seconds / 60);
        const secs = (seconds % 60).toFixed(1);
        return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
    }
});
