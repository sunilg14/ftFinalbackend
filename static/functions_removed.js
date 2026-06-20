function toggleLive(lineId, enabled) {
    if (!actionLines[lineId]) return;

    actionLines[lineId].live = enabled;

    if (enabled) {
        activeLiveLine = lineId;
    } else if (activeLiveLine === lineId) {
        activeLiveLine = null;
    }
}


// Add these functions after other localStorage functions:
function getSavedTime() {
    if (window.wsConfig && window.wsConfig.save_time) {
        return window.wsConfig.save_time;
    }
    
    // Fallback to localStorage using symbol only
    const key = `${savedSymbol}::save_time`;
    return localStorage.getItem(key);
}


function clearSavedTime() {
    const key = `${savedSymbol}::save_time`;
    localStorage.removeItem(key);
    console.log(`🗑️ Cleared saved time for ${savedSymbol}`);
}


// ✅ NEW: Initialize savedTime from URL or localStorage
function initializeCurrentSymbol() {
    // First check URL parameter
    const urlParams = new URLSearchParams(window.location.search);
    const urlSavedSymbol = urlParams.get('symbol');
    
    if (urlSavedSymbol) {
        savedSymbol = decodeURIComponent(urlSavedSymbol);
        console.log(`🔄 2. Initialized save_symbol from URL: ${savedSymbol}`);
        return savedSymbol;
    }
    
    // Then check WebSocket config
    if (window.wsConfig && window.wsConfig.symbol) {
        savedSymbol = window.wsConfig.symbol;
        console.log(`🔄 Initialized symbol from wsConfig: ${savedSymbol}`);
        return savedSymbol;
    }
    
    return null;
}

// ✅ NEW: Generate a unique save_time for new chart sessions
function generateNewSavedTime() {
    const now = new Date();

    // Helper function to pad single digits with a leading zero (e.g., "5" -> "05")
    const pad = (num) => String(num).padStart(2, '0');

    const year      = now.getFullYear();
    const month     = pad(now.getMonth() + 1); // Months are 0-indexed (0-11) in JS
    const day       = pad(now.getDate());
    const hours     = pad(now.getHours());
    const minutes   = pad(now.getMinutes());
    const seconds   = pad(now.getSeconds());

    const formattedDate = `${year}-${month}-${day}_${hours}:${minutes}:${seconds}`;

    console.log(formattedDate); 
    return formattedDate;
}

function stopTimeUpdates() {
    if (timeUpdateInterval) {
        clearInterval(timeUpdateInterval);
        timeUpdateInterval = null;
    }
}

function setRightOffsetInPixels(pixelOffset) {
    const timeScale = chart.timeScale();
    const range = timeScale.getVisibleLogicalRange();

    if (!range) return;

    const visibleBars = range.to - range.from;

    const chartWidth = chart.timeScale().width(); // pixels
    const pixelsPerBar = chartWidth / visibleBars;

    const barOffset = pixelOffset / pixelsPerBar;

    timeScale.applyOptions({
        rightOffset: barOffset
    });
}


function cleanInvalidLines(state) {
    if (!state) return state;

    const cleanedActionLines = {};
    const cleanedLots = {};

    // Clean action actionLines
    if (state.action_lines && typeof state.action_lines === 'object') {
        Object.entries(state.action_lines).forEach(([type, price]) => {
            if (price !== null && price !== undefined) {
                cleanedActionLines[type] = price;

                // keep lots only if line exists
                if (state.lots && state.lots[type] !== undefined) {
                    cleanedLots[type] = state.lots[type];
                } else {
                    cleanedLots[type] = 1;
                }
            }
        });
    }

    state.action_lines = cleanedActionLines;
    state.lots = cleanedLots;

    return state;
}

function applyLoadedState(state) {

    console.log("🔄 Applying loaded state:", state);

    // ✅ FIRST: Verify this state belongs to current symbol AND save_time
    if (state.symbol !== savedSymbol) {
        console.error(`❌ Cannot apply state: Symbol mismatch (${state.symbol} vs ${savedSymbol})`);
        return null;
    }
    
    if (state.save_time && state.save_time !== savedTime) {
        console.error(`❌ Cannot apply state: save_time mismatch (${state.save_time} vs ${savedTime})`);
        return null;
    }
    
    // 1. Update mode if different PAPER OR REAL
    if (state.mode && state.mode !== tradingMode) {
        tradingMode = state.mode.toUpperCase();
        const modeBtn = document.getElementById("modeToggleBtn");
        if (modeBtn) modeBtn.innerText = tradingMode;
    }
    
    // 3. Apply action actionLines
    if (state.lines && Array.isArray(state.lines)) {
        console.log("Applying saved actionLines:", state.lines);

        state.lines.forEach(line => {
            if (!line.isRange) {
                // PRICE LINE

                createPriceLineFromServer({
                    id: line.id,
                    type: line.type,
                    price: line.price,
                    hidden: line.hidden || false,
                    alertEnabled: line.alertEnabled || false,
                    lots: line.lots || 1
                });
            } else {
                // RANGE LINE
                createRangeFromServer({
                    id: line.id,
                    type: line.type || "range",
                    topPrice: line.top,
                    bottomPrice: line.bottom,
                    hidden: line.hidden || false,
                    alertEnabled: line.alertEnabled || false
                });
            }
        });
    } else if (state.action_lines) {
        console.log("Applying action actionLines:", state.action_lines);
        Object.entries(state.action_lines).forEach(([lineType, price]) => {
            if (price !== null && price !== undefined) {
                // Only apply if no local stored value exists
                if (!actionLines[lineType] || !actionLines[lineType].price) {
                    addChartLine(lineType, price);
                } else {
                    console.log(`⛔ Skipping ${lineType} from state (local value exists)`);
                }
            }
        });
    }
    
    // 4. Apply range actionLines
    
    if (state.range_lines && state.range_lines.length > 0) {
        console.log("Applying range actionLines:", state.range_lines);
        // Check if it's an array
        if (Array.isArray(state.range_lines)) {
            state.range_lines.forEach((range, index) => {
                if (Array.isArray(range) && range.length === 3) {
                    addRangeLine(range[0], range[1], range[2]);
                }
            });
        } else {
            console.warn("⚠️ range_lines is not an array:", typeof state.range_lines, state.range_lines);
        }
    }

    // 5. Set alert status
    if (state.alert_lines) {
        console.log("Setting alert status:", state.alert_lines);
        const mDict = normalize_dict(state.alert_lines);
        console.log(typeof state.alert_lines);
        Object.entries(mDict).forEach(([lineType, enabled]) => {
            if (enabled) {
                enableAlert(lineType);
            } else {
                disableAlert(lineType);
            }
        });
    }
    
    // 6. Apply indicators
    console.log("state.indicators:::::>>>>>>",state.indicators);
    const indicators = normalize_dict(state.indicators)
    if (indicators) {
        console.log("Applying indicators:", indicators);
        Object.entries(indicators).forEach(([indicatorName, configs]) => {
            
            if (Array.isArray(configs)) {
                // For indicators stored as arrays (like multiple EMAs)
                configs.forEach(config => {
                    // Handle EMA specially
                    if (indicatorName.toLowerCase() === 'ema') {
                        // Get color based on mode
                        const isDarkMode = document.body.classList.contains('dark-mode') || 
                                          (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
                        
                        // For EMA, we need to handle the color dynamically
                        let emaColor = config.color;
                        if (!emaColor) {
                            // Default colors for different EMA periods
                            if (config.period === 20) emaColor = isDarkMode ? '#FF6B6B' : '#CC0000';
                            else if (config.period === 50) emaColor = isDarkMode ? '#4ECDC4' : '#006666';
                            else if (config.period === 100) emaColor = isDarkMode ? '#FFD166' : '#996600';
                            else emaColor = isDarkMode ? '#FFFFFF' : '#000000';
                        }
                        
                        // Check if it's white/black and needs adjustment
                        if (emaColor.toLowerCase() === '#ffffff' || emaColor.toLowerCase() === 'white') {
                            emaColor = isDarkMode ? '#FFFFFF' : '#333333'; // Use dark gray instead of black
                        } else if (emaColor.toLowerCase() === '#000000' || emaColor.toLowerCase() === 'black') {
                            emaColor = isDarkMode ? '#CCCCCC' : '#000000'; // Use light gray instead of white
                        }
                        
                        addEMAIndicator(config.period, emaColor);
                    } else {
                        // For other array-based indicators
                        addIndicator(indicatorName, config);
                    }
                });
            } else if (typeof configs === 'object') {
                // For indicators stored as single objects (like VWAP)
                
                // Handle VWAP color based on mode
                if (indicatorName.toLowerCase() === 'vwap') {
                    const isDarkMode = document.body.classList.contains('dark-mode') || 
                                      (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
                    
                    vwapColor = isDarkMode ? '#FFFFFF' : '#000000' ;
                    addVWAPIndicator(vwapColor);
                    
                    
                } else if (indicatorName.toLowerCase() === 'daily_vwap'){
                    const isDarkMode = document.body.classList.contains('dark-mode') || 
                                      (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
                    
                    let vwapColor = configs.color;
                    if (!vwapColor) {
                        vwapColor = isDarkMode ? '#d7d7d7' : '#d7d7d7';
                    } else {
                        // Adjust if it's white/black
                        if (vwapColor.toLowerCase() === '#ffffff' || vwapColor.toLowerCase() === 'white') {
                            vwapColor = isDarkMode ? '#d7d7d7' : '#d7d7d7';
                        } else if (vwapColor.toLowerCase() === '#000000' || vwapColor.toLowerCase() === 'black') {
                            vwapColor = isDarkMode ? '#CCCCCC' : '#000000';
                        }
                    }
                    addDAILYVWAPIndicator(vwapColor);
                } else {
                    // For other single indicators
                    addIndicator(indicatorName, configs);
                }
            }

        });
        // Apply lots configuration
        if (state.lots) {
            setTimeout(() => {
                Object.entries(state.lots).forEach(([lineId, lots]) => {
                    updateLotsDisplay(parseInt(lineId), lots);
                });
            }, 500);
        };
    }


    // Apply indicator states after a short delay
    setTimeout(() => {
        loadIndicatorStates();
    }, 1000);
    
    
    console.log("✅ Chart state applied successfully");
    return state;
}


// Helper to safely remove series
function safeRemoveSeries(series) {
    if (!series || !chart) return;
    
    try {
        chart.removeSeries(series);
    } catch (e) {
        console.warn('Error removing series:', e);
    }
}


// Helper to safely remove pane
function safeRemovePane(pane) {
    if (!pane || !chart) return;
    
    try {
        chart.removePane(pane);
    } catch (e) {
        console.warn('Error removing pane:', e);
    }
}



function extractLotsState() {
    const lotsState = {};
    orderButtons.forEach((container, lineId) => {
        const button = container.querySelector('.order-btn');
        if (button) {
            lotsState[lineId] = parseInt(button.dataset.lots) || 1;
        }
    });
    return lotsState;
}

function extractAlertStates() {
    const alertStates = {};
    Object.entries(actionLines).forEach(([type, line]) => {
        if (line && line.alert) {
            alertStates[type] = true;
        }
    });
    return alertStates;
}

function createPriceLineFromSavedState(lineData) {
    const { type, price, hidden = false, alertEnabled = false, lots = 1 } = lineData;

    if (!type || !price) {
        console.warn("⚠️ Invalid line data:", lineData);
        return null;
    }

    let lineObject = null;

    // Create the line on chart if not hidden
    if (!hidden) {
        const priceLine = {
            price: price,
            color: lineColors[type],
            lineWidth: 2,
            lineStyle: LightweightCharts.LineStyle.Dashed,
            axisLabelVisible: true,
            title: lineLabels[type],
        };

        lineObject = candlestickSeries.createPriceLine(priceLine);

        // Store runtime object
        actionLinesRuntime[type] = lineObject;
    }

    // Store only pure data in actionLines dictionary
    actionLines[type] = {
        price: price,
        alert: alertEnabled,
        lots: lots,
        hidden: hidden
    };

    // Add order button if visible
    if (!hidden) {
        addOrderButton({
            id: type,
            type: type,
            price: price,
            isRange: false,
            lots: lots
        });
    }

    return actionLines[type];
}


// Clear old notifications if too many
function cleanupOldNotifications() {
    const notifications = document.querySelectorAll('.order-notification');
    if (notifications.length > MAX_NOTIFICATIONS) {
        notifications[0].remove();
    }
}


function updateOrderButton(line) {
    if (!line || line.isRange) return;
    
    // Get existing container or create new one
    let container = getOrderButtonContainer(line.id);
    
    if (!container) {
        // Create new button if doesn't exist
        addOrderButton(line);
        return;
    }
    
    // Update existing button
    const button = container.querySelector('.order-btn');
    if (!button) return;
    
    // Update button properties
    button.dataset.price = line.price;
    button.dataset.lots = line.lots || 1;
    
    // Update price display
    const priceElement = button.querySelector('.price');
    if (priceElement) {
        priceElement.textContent = `₹${line.price.toFixed(0)}`;
    } else {
        // Create price element if missing
        const priceDiv = document.createElement('div');
        priceDiv.className = 'price';
        priceDiv.textContent = `₹${line.price.toFixed(0)}`;
        button.appendChild(priceDiv);
    }
    
    // Update lots display
    const lotsValue = container.querySelector('.lots-value');
    if (lotsValue) {
        lotsValue.textContent = line.lots || 1;
    }
    
    // Update button state based on line visibility
    if (line.hidden) {
        button.classList.add('disabled');
        button.style.opacity = '0.5';
        button.title = 'Line is hidden - Click "👁️ Show" in actionLines panel to enable';
    } else {
        button.classList.remove('disabled');
        button.style.opacity = '1';
        button.title = `Click to place ${line.type} order`;
    }
}

// INDICATORS===============================================================
// ✅ Store indicators with save_time pattern
function saveIndicatorsToStorage() {
    const indicatorsKey = getStorageKey('indicators');
    const indicatorsToSave = [];
    
    // Get all active indicators from the chart
    // We'll track them by their series references
    indicatorRegistry.forEach((series, name) => {
        const options = series.options();
        indicatorsToSave.push({
            name: name,
            type: getIndicatorTypeFromName(name),
            color: options.color,
            visible: options.visible !== false,
            // Add any other config needed to recreate
        });
    });
    
    localStorage.setItem(indicatorsKey, JSON.stringify(indicatorsToSave));
    console.log(`💾 Saved ${indicatorsToSave.length} indicators for ${savedSymbol} (${savedTime})`);
}

// ✅ Load indicators from storage
function loadIndicatorsFromStorage() {
    const indicatorsKey = getStorageKey('indicators');
    const saved = localStorage.getItem(indicatorsKey);
    
    if (!saved) {
        console.log(`📭 No saved indicators for ${savedSymbol} (${savedTime})`);
        return [];
    }
    
    try {
        return JSON.parse(saved);
    } catch (e) {
        console.error('❌ Error loading indicators:', e);
        return [];
    }
}

// ✅ Scoped indicator registry using save_time
function getIndicatorRegistry() {
    // Create a unique key for this chart session
    const registryKey = `indicatorRegistry_${savedSymbol}_${savedTime}`;
    
    // Initialize if not exists
    if (!window[registryKey]) {
        window[registryKey] = new Map();
        console.log(`📊 Created indicator registry for ${savedSymbol} (${savedTime})`);
    }
    
    return window[registryKey];
}

// Helper to clear registry when symbol/save_time changes
function clearIndicatorRegistry() {
    const oldRegistryKey = `indicatorRegistry_${savedSymbol}_${savedTime}`;
    if (window[oldRegistryKey]) {
        window[oldRegistryKey] = null;
        console.log(`🧹 Cleared indicator registry for ${savedSymbol} (${savedTime})`);
    }
}

// Calculate RSI
function calculateRSI(data, period = 14) {
    if (data.length < period + 1) return [];
    
    let gains = [];
    let losses = [];
    let rsiData = [];
    
    // Calculate gains and losses
    for (let i = 1; i < data.length; i++) {
        const change = data[i].close - data[i - 1].close;
        gains.push(change > 0 ? change : 0);
        losses.push(change < 0 ? Math.abs(change) : 0);
    }
    
    // Calculate first average gains and losses
    let avgGain = gains.slice(0, period).reduce((a, b) => a + b, 0) / period;
    let avgLoss = losses.slice(0, period).reduce((a, b) => a + b, 0) / period;
    
    // Calculate first RSI
    let rs = avgLoss === 0 ? 100 : avgGain / avgLoss;
    let rsi = 100 - (100 / (1 + rs));
    
    rsiData.push({
        time: data[period].time,
        value: rsi
    });
    
    // Calculate subsequent RSI values
    for (let i = period; i < gains.length; i++) {
        avgGain = ((avgGain * (period - 1)) + gains[i]) / period;
        avgLoss = ((avgLoss * (period - 1)) + losses[i]) / period;
        
        rs = avgLoss === 0 ? 100 : avgGain / avgLoss;
        rsi = 100 - (100 / (1 + rs));
        
        rsiData.push({
            time: data[i + 1].time,
            value: rsi
        });
    }
    
    return rsiData;
}

// Extract current actionLines state for sending to server
function extractCurrentLinesState() {
    const state = {
        actionLines: {},
        ranges: {}
    };

    // =========================
    // Action actionLines
    // =========================
    Object.entries(actionLines).forEach(([type, line]) => {
        if (line && line.price) {
            state.lines[type] = {
                price: line.price,
                alert: line.alert || false,
                lots: line.lots || 1,
                hidden: line.hidden || false
            };
        }
    });

    // =========================
    // Range actionLines
    // =========================
    Object.entries(ranges).forEach(([id, range]) => {
        state.ranges[id] = {
            top: range.top,
            bottom: range.bottom,
            alert: range.alert || false,
            hidden: range.hidden || false,
            fillEnabled: range.fillEnabled || false,
            fillColor: range.fillColor || 'red',
            lots: range.lots || 1
        };
    });

    return state;
}


// Trigger an alert
function triggerAlert(line, message) {
    // Show notification
    showAlertNotification(message, 'warning');
    
    // Play alert sound (if user has allowed)
    playAlertSound();
    
    // Log to console
    console.log(`🚨 ALERT33: ${message}`);
    
    // Flash the chart or line (optional visual feedback)
    if (!line.isRange && line.lineObject) {
        flashLine(line);
    }
}

function getPriceFromMousePosition(mouseX, mouseY) {
    // This is a simplified approach
    // In a real implementation, you'd need to map the Y coordinate to price
    // For now, we'll return the current price or null
    if (allCandlestickData && allCandlestickData.length > 0) {
        return allCandlestickData[allCandlestickData.length - 1].close;
    }
    return null;
}


function sendRangeLineUpdated(lineId, topPrice, bottomPrice) {
    const payload = {
        action: "RANGE_LINE_UPDATED",
        key: savedSymbol,
        id: lineId,
        top: topPrice,
        bottom: bottomPrice,
        isRange: true,
        timestamp: Date.now(),
        timeframe: currentTimeframe,
        mode: tradingMode.toLowerCase()
    };
    
    console.log('📤 Sending RANGE_LINE_UPDATED:', payload);
    sendWS(payload);
}


function changeRangeFillColor(rangeId, color) {
    const range = ranges[rangeId];
    const runtime = rangesRuntime[rangeId];

    if (!range) return;

    // Update stored color
    range.fillColor = color;

    // Update overlay color if active
    if (range.fillEnabled && runtime && runtime.fillOverlay) {
        runtime.fillOverlay.style.backgroundColor =
            color === 'green'
                ? 'rgba(38, 166, 154, 0.3)'
                : 'rgba(239, 83, 80, 0.3)';
    }

    saveRangesToStorage();
    updateLinesPanel();
}



function adjustRangePrice(rangeId, isTop, amount) {
    const range = ranges[rangeId];
    const runtime = rangesRuntime[rangeId];

    if (!range) return;

    // Adjust stored price
    if (isTop) {
        range.top += amount;

        // Prevent crossing
        if (range.top <= range.bottom) {
            range.top = range.bottom + 1;
        }
    } else {
        range.bottom += amount;

        // Prevent crossing
        if (range.bottom >= range.top) {
            range.bottom = range.top - 1;
        }
    }

    // Update chart series
    if (runtime && runtime.series && runtime.series.length >= 2) {
        runtime.series[0].setData([
            { time: allCandlestickData[0].time, value: range.bottom },
            { time: allCandlestickData.at(-1).time, value: range.bottom }
        ]);

        runtime.series[1].setData([
            { time: allCandlestickData[0].time, value: range.top },
            { time: allCandlestickData.at(-1).time, value: range.top }
        ]);
    }

    // Update fill overlay if enabled
    if (range.fillEnabled) {
        updateRangeOverlay(rangeId);
    }

    // Save and refresh UI
    saveRangesToStorage();
    updateLinesPanel();
}


function updateRangePriceInput(rangeId, isTop, newPrice) {
    const range = ranges[rangeId];
    const runtime = rangesRuntime[rangeId];

    if (!range) return;

    const price = parseFloat(newPrice);
    if (isNaN(price)) return;

    // Update stored values
    if (isTop) {
        range.top = price;
    } else {
        range.bottom = price;
    }

    // Update chart series
    if (runtime && runtime.series && runtime.series.length >= 2) {
        runtime.series[0].setData([
            { time: allCandlestickData[0].time, value: range.bottom },
            { time: allCandlestickData.at(-1).time, value: range.bottom }
        ]);

        runtime.series[1].setData([
            { time: allCandlestickData[0].time, value: range.top },
            { time: allCandlestickData.at(-1).time, value: range.top }
        ]);
    }

    // Update fill overlay if enabled
    if (range.fillEnabled) {
        updateRangeOverlay(rangeId);
    }

    // Save and refresh UI
    saveRangesToStorage();
    updateLinesPanel();
}

function toggleRangeMode() {
    rangeMode = !rangeMode;
    const btn = document.getElementById('rangeBtn');
    
    if (rangeMode) {
        btn.classList.add('active');
        rangeFirstPrice = null;
        alert('Range Mode: Click on the chart to set the first level');
    } else {
        btn.classList.remove('active');
        rangeFirstPrice = null;
        if (rangeSeries1) {
            chart.removeSeries(rangeSeries1);
            rangeSeries1 = null;
        }
    }
}

// ✅ NEW: Clean up chart states for a specific save_time
function cleanupChartStatesForSavedTime(symbol, oldSavedTime) {
    const pattern = `${symbol}::${oldSavedTime}::`;
    console.log("<*check Double Entry Price Line Label** func cleanupChartStatesForSavedTime>")
    
    for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith(pattern)) {
            localStorage.removeItem(key);
            console.log(`🧹 Cleaned up associated state: ${key}`);
        }
    }
}

















