// =============================================
// TV MULTI-LAYOUT VIEW
// =============================================
// Shows all grids from a layout_id in a responsive grid.
// Each cell has a small lightweight chart.
// Click on a cell to go back to single view with that grid.
// =============================================

const rev_tf_map = {
    60: "1m", 180: "3m", 300: "5m", 600: "10m",
    900: "15m", 1800: "30m", 3600: "1h", 14400: "4h",
    86400: "1d", 604800: "1wk"
};

let tvChartCells = {}; // cellIndex -> { chart, series, container }

// ──────────────────────────────────────────────
// GO BACK TO SINGLE VIEW
// ──────────────────────────────────────────────
function goBackToSingle() {
    const lid = window.wsConfig?.layout_id;
    const uid = window.wsConfig?.user_id;
    const lf = window.wsConfig?.layout_format || '1x1';

    // Build URL to go back to chart.html with layout params
    let url = `/layout/${lid}?id=${encodeURIComponent(uid)}&layout_format=${encodeURIComponent(lf)}`;
    const port = window.wsConfig?.port;
    if (port) url += `&port=${encodeURIComponent(port)}`;

    console.log('🔙 Going back to single view:', url);
    window.location.href = url;
}

// ──────────────────────────────────────────────
// GO TO SINGLE VIEW WITH SPECIFIC GRID
// ──────────────────────────────────────────────
function goToSingleGrid(gridNo) {
    const lid = window.wsConfig?.layout_id;
    const uid = window.wsConfig?.user_id;
    const lf = window.wsConfig?.layout_format || '1x1';

    let url = `/layout/${lid}?id=${encodeURIComponent(uid)}&grid_no=${gridNo}&layout_format=${encodeURIComponent(lf)}`;
    const port = window.wsConfig?.port;
    if (port) url += `&port=${encodeURIComponent(port)}`;

    console.log(`🔍 Going to single view grid ${gridNo}:`, url);
    window.location.href = url;
}

// ──────────────────────────────────────────────
// PARSE LAYOUT FORMAT TO ROWS/COLS
// ──────────────────────────────────────────────
function parseLayoutFmt(fmt) {
    if (!fmt || typeof fmt !== 'string') return { rows: 1, cols: 1 };
    const parts = fmt.toLowerCase().split('x');
    return { rows: parseInt(parts[0]) || 1, cols: parseInt(parts[1]) || 1 };
}

// ──────────────────────────────────────────────
// CONVERT TIMEFRAME (standalone version, same logic as chart.js)
// ──────────────────────────────────────────────
function convertTF(data, targetTf) {
    if (!data || data.length === 0 || targetTf === '1m') return data;

    // Map timeframe string to seconds
    const tfMap = {
        '1m': 60, '3m': 180, '5m': 300, '10m': 600,
        '15m': 900, '30m': 1800, '1h': 3600, '4h': 14400,
        '1d': 86400, '1wk': 604800
    };
    const targetSecs = tfMap[targetTf];
    if (!targetSecs) return data;

    // Group 1m candles into target timeframe buckets
    const buckets = new Map();
    for (const c of data) {
        const bucketTime = Math.floor(c.time / targetSecs) * targetSecs;
        if (!buckets.has(bucketTime)) {
            buckets.set(bucketTime, {
                time: bucketTime,
                open: c.open,
                high: c.high,
                low: c.low,
                close: c.close,
                volume: c.volume || 0,
                open_interest: c.open_interest || 0
            });
        } else {
            const b = buckets.get(bucketTime);
            b.high = Math.max(b.high, c.high);
            b.low = Math.min(b.low, c.low);
            b.close = c.close;
            b.volume = (b.volume || 0) + (c.volume || 0);
            b.open_interest = c.open_interest || b.open_interest || 0;
        }
    }
    return Array.from(buckets.values());
}

// ──────────────────────────────────────────────
// INIT MULTI-LAYOUT VIEW
// ──────────────────────────────────────────────
function initTVLayout() {
    const lid = window.wsConfig?.layout_id;
    const uid = window.wsConfig?.user_id;

    if (!lid) {
        document.getElementById('tvLoading').style.display = 'none';
        document.getElementById('tvChartGrid').innerHTML =
            '<div style="color:#ef5350;text-align:center;padding:60px;font-size:14px;">' +
            'Error: Missing layout_id parameter. Please open this page with a valid layout_id.' +
            '</div>';
        return;
    }

    // Show loading
    document.getElementById('tvLoading').style.display = 'flex';

    fetch(`/api/data?layout_id=${encodeURIComponent(lid)}&user_id=${encodeURIComponent(uid)}`, { cache: 'no-store' })
        .then(res => {
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            return res.json();
        })
        .then(data => {
            const states = data.layout_states;
            const gridData = data.grid_data;

            if (!states || states.length === 0) {
                document.getElementById('tvLoading').style.display = 'none';
                return;
            }

            // Parse layout format
            const layoutFmt = states[0]?.layout_format || '1x1';
            const { rows, cols } = parseLayoutFmt(layoutFmt);
            const totalSlots = rows * cols;

            // Setup grid
            const grid = document.getElementById('tvChartGrid');
            grid.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
            grid.style.gridTemplateRows = `repeat(${rows}, 1fr)`;

            // Determine theme
            const isDark = document.body.classList.contains('dark-mode');

            // Create cells for each state
            states.forEach((state, idx) => {
                const gridNo = state.grid_no !== undefined ? state.grid_no : idx;
                const cellData = gridData[idx] || [];
                const tfInt = state.timeframe || 60;
                const tfStr = rev_tf_map[tfInt] || '1m';
                const symbol = state.symbolKey || 'N/A';

                // Create cell
                const cell = document.createElement('div');
                cell.className = 'tv-chart-cell';
                cell.id = `tv-cell-${idx}`;
                cell.dataset.gridNo = gridNo;
                grid.appendChild(cell);

                // Header overlay
                const header = document.createElement('div');
                header.className = 'tv-chart-cell-header';
                const dispSym = symbol.length > 25 ? symbol.substring(0, 22) + '...' : symbol;
                header.innerHTML = `
                    <span class="tv-chart-cell-symbol">${dispSym}</span>
                    <span class="tv-chart-cell-tf">G${gridNo} • ${tfStr}</span>
                `;
                cell.appendChild(header);

                // Convert timeframe
                const candleData = convertTF(cellData, tfStr);

                if (!candleData || candleData.length === 0) {
                    cell.innerHTML += '<div style="display:flex;align-items:center;justify-content:center;height:100%;color:#787B86;font-size:11px;">No data</div>';
                    return;
                }

                // Create lightweight chart
                const theme = isDark ? {
                    layout: { background: { color: 'transparent' }, textColor: '#a0a3b1' },
                    grid: { vertLines: { color: '#2d3241' }, horzLines: { color: '#2d3241' } },
                    crosshair: { color: '#7c7fff' },
                    rightPriceScale: { borderColor: '#2d3241', textColor: '#787B86' },
                    timeScale: { borderColor: '#2d3241', textColor: '#787B86', timeVisible: true, secondsVisible: false },
                } : {
                    layout: { background: { color: 'transparent' }, textColor: '#787B86' },
                    grid: { vertLines: { color: '#f0f3fa' }, horzLines: { color: '#f0f3fa' } },
                    crosshair: { color: '#2962FF' },
                    rightPriceScale: { borderColor: '#e0e3eb', textColor: '#787B86' },
                    timeScale: { borderColor: '#e0e3eb', textColor: '#787B86', timeVisible: true, secondsVisible: false },
                };

                try {
                    const chart = LightweightCharts.createChart(cell, {
                        width: cell.offsetWidth || 300,
                        height: cell.offsetHeight || 200,
                        layout: theme.layout,
                        grid: theme.grid,
                        crosshair: { mode: LightweightCharts.CrosshairMode.Normal, color: theme.crosshair.color },
                        rightPriceScale: theme.rightPriceScale,
                        timeScale: theme.timeScale,
                        handleScroll: false,
                        handleScale: false,
                    });

                    const series = chart.addCandlestickSeries({
                        upColor: '#26a69a',
                        downColor: '#ef5350',
                        borderVisible: false,
                        wickUpColor: '#26a69a',
                        wickDownColor: '#ef5350',
                        priceLineVisible: false,
                        lastValueVisible: false,
                    });

                    series.setData(candleData);
                    chart.timeScale().fitContent();

                    // Add volume
                    const hasVol = candleData.some(c => c.volume !== undefined);
                    if (hasVol) {
                        try {
                            const volSeries = chart.addHistogramSeries({
                                color: '#26a69a',
                                priceFormat: { type: 'volume', precision: 0, minMove: 1 },
                                priceScaleId: 'left',
                                scaleMargins: { top: 0.8, bottom: 0 },
                                visible: true,
                                title: 'Vol',
                            });
                            const volData = candleData.map(c => ({
                                time: c.time,
                                value: c.volume || 0,
                                color: c.close >= c.open ? 'rgba(38,166,154,0.4)' : 'rgba(239,83,80,0.4)',
                            }));
                            volSeries.setData(volData);
                            volSeries.applyOptions({ priceLineVisible: false, lastValueVisible: false });
                        } catch (e) { /* ignore vol error */ }
                    }

                    tvChartCells[idx] = { chart, series, container: cell };

                    // Resize observer
                    if (window.ResizeObserver) {
                        const observer = new ResizeObserver((entries) => {
                            for (const entry of entries) {
                                const { width, height } = entry.contentRect;
                                if (width > 0 && height > 0) {
                                    chart.applyOptions({ width: Math.floor(width), height: Math.floor(height) });
                                }
                            }
                        });
                        observer.observe(cell);
                    }

                } catch (e) {
                    console.error(`TV cell ${idx} error:`, e);
                    cell.innerHTML = '<div style="display:flex;align-items:center;justify-content:center;height:100%;color:#ef5350;font-size:11px;">Chart error</div>';
                }


            });

        // Destroy any previous cells before creating new ones
        Object.values(tvChartCells).forEach(cell => {
            try { cell.chart.remove(); } catch(e) {}
        });
        tvChartCells = {};

        // Fill empty slots
        if (states.length < totalSlots) {
                for (let i = states.length; i < totalSlots; i++) {
                    const empty = document.createElement('div');
                    empty.className = 'tv-chart-empty';
                    empty.textContent = 'Empty Slot';
                    grid.appendChild(empty);
                }
            }

            // Fit content after a short delay
            setTimeout(() => {
                Object.values(tvChartCells).forEach(cell => {
                    try { cell.chart.timeScale().fitContent(); } catch (e) {}
                });
            }, 200);
        })
        .catch(err => {
            console.error('TV layout error:', err);
            document.getElementById('tvChartGrid').innerHTML =
                `<div style="color:#ef5350;text-align:center;padding:40px;grid-column:1/-1;">
                    Error loading chart data: ${err.message}
                </div>`;
        })
        .finally(() => {
            document.getElementById('tvLoading').style.display = 'none';
        });
}

// ──────────────────────────────────────────────
// INIT ON LOAD
// ──────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', initTVLayout);

console.log('📊 TV Multi-Layout view loaded');
