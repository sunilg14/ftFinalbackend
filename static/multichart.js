// =============================================
// MULTI-CHART VIEW MODE MANAGER
// =============================================
// Handles:
//  - View mode switching (single ↔ multi)
//  - Grid_no dropdown population
//  - Multi-chart grid rendering with ChartCell instances
// =============================================

let viewMode = 'single'; // 'single' | 'multi'
let multiChartCells = {}; // grid_no -> ChartCell

// =============================================
// VIEW MODE SWITCHING
// =============================================

function toggleViewMode(isMulti) {
    if (isMulti) {
        switchViewMode('multi');
    } else {
        switchViewMode('single');
    }
}

function switchViewMode(mode) {
    viewMode = mode;

    const singleContainer = document.getElementById('chart');
    const multiContainer = document.getElementById('multiChartGrid');
    const gridSelect = document.getElementById('gridNoSelect');
    const singleLabel = document.getElementById('singleModeLabel');
    const multiLabel = document.getElementById('multiModeLabel');
    const checkbox = document.getElementById('viewModeCheckbox');

    if (mode === 'single') {
        singleContainer.style.display = 'block';
        multiContainer.style.display = 'none';
        if (gridSelect) gridSelect.style.display = 'inline-block';
        if (singleLabel) { singleLabel.style.fontWeight = '600'; singleLabel.style.color = '#2962FF'; }
        if (multiLabel) { multiLabel.style.fontWeight = '400'; multiLabel.style.color = '#787B86'; }
        if (checkbox) checkbox.checked = false;

        // Hide replay toolbar in multi mode
        const replayBar = document.getElementById('replay-toolbar');
        if (replayBar) replayBar.style.display = 'none';

        // Re-init single chart with current grid_no
        const selectedGrid = parseInt(gridSelect ? gridSelect.value : '0');
        savedGridNo = selectedGrid;
        // Re-initialize the chart with the selected grid
        initChart(currentTimeframe || '1m', savedLayoutID);
    } else {
        singleContainer.style.display = 'none';
        multiContainer.style.display = 'grid';
        if (gridSelect) gridSelect.style.display = 'none';
        if (singleLabel) { singleLabel.style.fontWeight = '400'; singleLabel.style.color = '#787B86'; }
        if (multiLabel) { multiLabel.style.fontWeight = '600'; multiLabel.style.color = '#2962FF'; }
        if (checkbox) checkbox.checked = true;

        // Hide replay toolbar in multi mode
        const replayBar = document.getElementById('replay-toolbar');
        if (replayBar) replayBar.style.display = 'none';

        // Show loading and init multi-chart grid
        showLoading('Loading multi-chart grid...');
        initMultiChartGrid();
    }
}

// =============================================
// GRID NO DROPDOWN HANDLER (for single mode)
// =============================================

function onGridNoChange(gridNo) {
    const newGridNo = parseInt(gridNo);
    if (newGridNo === savedGridNo) return;

    savedGridNo = newGridNo;
    // Store in wsConfig for persistence
    if (window.wsConfig) {
        window.wsConfig.grid_no = newGridNo;
    }

    console.log(`🔄 Switching to grid_no: ${newGridNo}`);

    // Re-initialize the chart with this grid
    showLoading(`Loading Grid ${newGridNo}...`);
    initChart(currentTimeframe || '1m', savedLayoutID);
}

// =============================================
// POPULATE GRID NO DROPDOWN
// =============================================

function populateGridNoDropdown(layoutStates) {
    const gridSelect = document.getElementById('gridNoSelect');
    if (!gridSelect) return;

    // Save current selection
    const currentVal = gridSelect.value;

    gridSelect.innerHTML = '';
    layoutStates.forEach((state, index) => {
        const gridNo = state.grid_no !== undefined ? state.grid_no : index;
        const symbol = state.symbolKey || 'Unknown';
        // Convert integer timeframe to human-readable string
        const tf = (typeof rev_timeframe_map !== 'undefined' && rev_timeframe_map[state.timeframe])
            ? rev_timeframe_map[state.timeframe]
            : (state.timeframe || '?');
        const option = document.createElement('option');
        option.value = gridNo;
        // Truncate long symbolKeys for display
        const displaySymbol = symbol.length > 25 ? symbol.substring(0, 22) + '...' : symbol;
        option.textContent = `Grid ${gridNo}: ${displaySymbol} (${tf})`;
        if (gridNo == currentVal || gridNo == savedGridNo) {
            option.selected = true;
        }
        gridSelect.appendChild(option);
    });
}

// =============================================
// LAYOUT FORMAT PARSER
// =============================================

function parseLayoutFormat(format) {
    if (!format || typeof format !== 'string') return { rows: 1, cols: 1 };
    const parts = format.toLowerCase().split('x');
    const rows = parseInt(parts[0]) || 1;
    const cols = parseInt(parts[1]) || 1;
    return { rows, cols };
}

// =============================================
// INIT MULTI-CHART GRID
// =============================================

let _multiChartDataCache = null; // Cache API response for multi-chart mode

function initMultiChartGrid() {
    const multiContainer = document.getElementById('multiChartGrid');
    if (!multiContainer) return;

    // Clear existing cells
    multiContainer.innerHTML = '';
    multiChartCells = {};

    // Use cached data if available, otherwise fetch
    const dataPromise = _multiChartDataCache
        ? Promise.resolve(_multiChartDataCache)
        : fetch(`/api/data?layout_id=${encodeURIComponent(savedLayoutID)}&user_id=${encodeURIComponent(user_id)}`, { cache: 'no-store' })
            .then(res => {
                if (!res.ok) throw new Error(`HTTP ${res.status}`);
                return res.json();
            })
            .then(data => {
                _multiChartDataCache = data;
                return data;
            });

    dataPromise
        .then(data => {
            const states = data.layout_states;
            const gridData = data.grid_data;

            if (!states || states.length === 0) {
                multiContainer.innerHTML = '<div style="color:#787B86; text-align:center; padding:40px;">No chart data available</div>';
                hideLoading();
                return;
            }

            // Parse layout format
            const layoutFormat = states[0]?.layout_format || '1x1';
            const { rows, cols } = parseLayoutFormat(layoutFormat);
            const totalSlots = rows * cols;

            // Setup the grid container
            multiContainer.style.display = 'grid';
            multiContainer.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
            multiContainer.style.gridTemplateRows = `repeat(${rows}, 1fr)`;

            // Create cells for each state
            states.forEach((state, index) => {
                const gridNo = state.grid_no !== undefined ? state.grid_no : index;
                const cellData = gridData[index] || [];

                // Create cell container
                const cell = document.createElement('div');
                cell.className = 'chart-cell';
                cell.id = `chart-cell-${gridNo}`;
                cell.dataset.gridNo = gridNo;
                multiContainer.appendChild(cell);

                // Create header overlay
                const header = document.createElement('div');
                header.className = 'chart-cell-header';
                const displaySymbol = (state.symbolKey || 'N/A').length > 20
                    ? (state.symbolKey || 'N/A').substring(0, 18) + '…'
                    : (state.symbolKey || 'N/A');
                const tf = rev_timeframe_map[state.timeframe] || state.timeframe || '?';
                header.innerHTML = `
                    <span class="chart-cell-symbol">${displaySymbol}</span>
                    <span class="chart-cell-timeframe">Grid ${gridNo} • ${tf}</span>
                `;
                cell.appendChild(header);

                // Create a ChartCell instance
                const chartCell = new ChartCell(cell.id, gridNo, state, cellData, rows, cols);
                chartCell.init();
                multiChartCells[gridNo] = chartCell;

                // Click handler to switch to single mode with this grid
                cell.addEventListener('click', () => {
                    // Switch to single mode with this cell's grid
                    savedGridNo = gridNo;
                    if (window.wsConfig) window.wsConfig.grid_no = gridNo;

                    // Update dropdown
                    const gridSelect = document.getElementById('gridNoSelect');
                    if (gridSelect) gridSelect.value = gridNo;

                    // Switch to single mode
                    switchViewMode('single');
                });
            });

            // Fill remaining empty slots if fewer states than grid slots
            if (states.length < totalSlots) {
                for (let i = states.length; i < totalSlots; i++) {
                    const emptyCell = document.createElement('div');
                    emptyCell.className = 'chart-cell';
                    emptyCell.style.display = 'flex';
                    emptyCell.style.alignItems = 'center';
                    emptyCell.style.justifyContent = 'center';
                    emptyCell.style.color = '#787B86';
                    emptyCell.style.fontSize = '12px';
                    emptyCell.textContent = 'Empty Slot';
                    multiContainer.appendChild(emptyCell);
                }
            }

            // Fit content after a short delay
            setTimeout(() => {
                Object.values(multiChartCells).forEach(cell => {
                    try {
                        if (cell.chart) cell.chart.timeScale().fitContent();
                    } catch (e) { /* ignore */ }
                });
            }, 100);

            hideLoading();
        })
        .catch(err => {
            console.error('Multi-chart grid error:', err);
            multiContainer.innerHTML = `<div style="color:#ef5350; text-align:center; padding:40px;">Error: ${err.message}</div>`;
            hideLoading();
        });
}

// =============================================
// REFRESH MULTI-CHART GRID DATA
// =============================================

function refreshMultiChartGrid() {
    _multiChartDataCache = null; // Clear cache to force re-fetch
    if (viewMode === 'multi') {
        initMultiChartGrid();
    }
}

// =============================================
// CHART CELL CLASS
// =============================================

class ChartCell {
    constructor(containerId, gridNo, state, rawCandleData, gridRows, gridCols) {
        this.containerId = containerId;
        this.gridNo = gridNo;
        this.state = state || {};
        this.rawCandleData = rawCandleData || [];
        this.gridRows = gridRows || 1;
        this.gridCols = gridCols || 1;

        // Chart objects
        this.chart = null;
        this.candlestickSeries = null;
        this.volumeSeries = null;
        this.openInterestSeries = null;

        // Data
        this.candleData = [];
        this.symbolKey = state.symbolKey || 'N/A';
        this.timeframeInt = state.timeframe || 60; // in seconds
        this.timeframeStr = rev_timeframe_map[this.timeframeInt] || '1m';

        // Determine if dark mode
        this.isDark = document.body.classList.contains('dark-mode');
    }

    init() {
        const container = document.getElementById(this.containerId);
        if (!container) return;

        // Get container dimensions
        const rect = container.getBoundingClientRect();
        const width = rect.width || 300;
        const height = rect.height || 200;

        // Convert timeframe
        this.candleData = this._convertTimeframe(this.rawCandleData, this.timeframeStr);

        // Limit data to prevent rendering issues with too many candles
        if (this.candleData.length > 5000) {
            console.log(`📊 ChartCell ${this.gridNo}: Trimming candle data from ${this.candleData.length} to 5000`);
            this.candleData = this.candleData.slice(-5000);
        }

        if (!this.candleData || this.candleData.length === 0) {
            console.warn(`ChartCell ${this.gridNo}: No candle data`);
            return;
        }

        // Chart theme for small charts
        const theme = this.isDark ? {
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
            // Create lightweight chart
            this.chart = LightweightCharts.createChart(container, {
                width: width,
                height: height,
                layout: theme.layout,
                grid: theme.grid,
                crosshair: { mode: LightweightCharts.CrosshairMode.Normal, color: theme.crosshair.color },
                rightPriceScale: theme.rightPriceScale,
                timeScale: theme.timeScale,
                handleScroll: false,
                handleScale: false,
            });

            // Candlestick series
            this.candlestickSeries = this.chart.addCandlestickSeries({
                upColor: '#26a69a',
                downColor: '#ef5350',
                borderVisible: false,
                wickUpColor: '#26a69a',
                wickDownColor: '#ef5350',
                priceLineVisible: false,
                lastValueVisible: false,
            });

            this.candlestickSeries.setData(this.candleData);

            // Volume / OI
            this._addVolumeAndOI();

            // Fit content
            this.chart.timeScale().fitContent();

            // Handle resize
            this._handleResize();

        } catch (e) {
            console.error(`ChartCell ${this.gridNo} init error:`, e);
        }
    }

    _addVolumeAndOI() {
        const hasVol = this.candleData.some(c => c.volume !== undefined);
        const hasOI = this.candleData.some(c => c.open_interest !== undefined);

        if (hasVol) {
            try {
                this.volumeSeries = this.chart.addHistogramSeries({
                    color: '#26a69a',
                    priceFormat: { type: 'volume', precision: 0, minMove: 1 },
                    priceScaleId: 'left',
                    scaleMargins: { top: 0.8, bottom: 0 },
                    visible: true,
                    title: 'Vol',
                });

                const volData = this.candleData.map(c => ({
                    time: c.time,
                    value: c.volume || 0,
                    color: c.close >= c.open ? 'rgba(38,166,154,0.4)' : 'rgba(239,83,80,0.4)',
                }));

                this.volumeSeries.setData(volData);
                this.volumeSeries.applyOptions({ priceLineVisible: false, lastValueVisible: false });
            } catch (e) { /* ignore volume errors */ }
        }

        if (hasOI) {
            try {
                this.openInterestSeries = this.chart.addHistogramSeries({
                    color: 'rgba(255,255,255,0.4)',
                    priceFormat: { type: 'volume', precision: 0, minMove: 1 },
                    priceScaleId: 'left',
                    scaleMargins: { top: 0.8, bottom: 0 },
                    visible: true,
                    title: 'OI',
                });

                const oiData = this.candleData.map(c => ({
                    time: c.time,
                    value: c.open_interest || 0,
                    color: this.isDark ? 'rgba(255,255,255,0.3)' : 'rgba(0,0,0,0.3)',
                }));

                this.openInterestSeries.setData(oiData);
                this.openInterestSeries.applyOptions({ priceLineVisible: false, lastValueVisible: false });
            } catch (e) { /* ignore OI errors */ }
        }
    }

    _handleResize() {
        const container = document.getElementById(this.containerId);
        if (!container || !this.chart) return;

        // Use a ResizeObserver if available
        if (window.ResizeObserver) {
            const observer = new ResizeObserver((entries) => {
                for (const entry of entries) {
                    const { width, height } = entry.contentRect;
                    if (width > 0 && height > 0) {
                        this.chart.applyOptions({ width: Math.floor(width), height: Math.floor(height) });
                    }
                }
            });
            observer.observe(container);
        }
    }

    _convertTimeframe(data, targetTf) {
        if (!data || data.length === 0) return [];
        if (targetTf === '1m') return data; // No conversion needed

        // Use the global convertTimeframe function from chart.js
        if (typeof convertTimeframe === 'function') {
            return convertTimeframe(data, targetTf);
        }

        // Fallback: return data as-is
        return data;
    }

    destroy() {
        try {
            if (this.chart) {
                this.chart.remove();
                this.chart = null;
            }
        } catch (e) { /* ignore */ }
    }
}

// =============================================
// HOOK INTO EXISTING REFRESH
// =============================================

// Wrap the existing refreshChartData to also refresh multi-chart grid
if (typeof refreshChartData === 'function') {
    const _origRefresh = refreshChartData;
    refreshChartData = function() {
        if (viewMode === 'multi') {
            refreshMultiChartGrid();
        } else {
            _origRefresh();
        }
    };
}

// Wrap initChart to clear the multi-chart cache whenever the single chart
// re-initializes (e.g. timeframe change, grid_no switch, page load).
// This ensures the multi-chart grid always fetches fresh data next time.
if (typeof initChart === 'function') {
    const _origInitChart = initChart;
    initChart = function(timeframe, layout_id, symbol, data_from) {
        _multiChartDataCache = null;
        return _origInitChart.apply(this, arguments);
    };
}

console.log('📊 Multi-chart view mode manager loaded');
