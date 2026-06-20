// GLOBAL STATE (from params)
// let chartState = {
//     key: null,
//     layout_id: null,
//     action_lines: { buy: null, sell: null, ss: null, sl: null, target: null },
//     alert_lines: { buy: false, sell: false, ss: false, sl: false, target: false },
//     lots:{"buy":1,"sell":1,"ss":1,"sl":1,"target":1},
//     range_lines: [{ t: null, b: null, alert: null }],    
//     indicators: {
//         vwap: { color: ["#000", "#000"], period: null },
//         dvwap: { color: ["#000", "#000"], period: null },
//         ema_20_: { color:["#000","#000"] },
//         ema_50_: { color:["#000","#000"] }
//     }
// };

// runtime objects
// let chartObjects = {
//     lines: {},
//     alert: {},
//     lots: {},
//     ranges: [],
//     indicators: {},    🔓🔓 🎯 🛑 🟥 🔴 🟢 ▶ ✅ ⏩ ⏪ ⚠ 🔕 🔔
// }; 💡 📊 ⚖️ 🧠 📈 🔥 🚀 ❌ 👉 ✖ 📦 🔄 ⏳ ⏰ 📤 👁️ 📍 💬 🗪  🗨


let chartMarkers = [];
let isChartInitializing = false;
let trading_tips = {};
let tipSignals = {
    buy: null,
    sell: null,
    target: null,
    sl: null
};
let lot_size = 1;

let ranges = {};     // id -> range object  // { id: { top, bottom, alert } }
let rangesRuntime = {}; // Object
let rangeMode = false;
let rangeCounter = 0;
let isRangeDrawing = false;
let rangeFirstPrice = null;
let rangeSeries1 = null;
let rangeSeries2 = null;
let liveRangePart = 'top'; // 'top' or 'bottom' for range boxes
let wheelStopTimer = null;

let chart;
//let currentSymbol = 'NIFTY';
let lastCandleTime = null;
let candlestickSeries;
let baseCandles = [];

let ema20Series;
let ema50Series;
let allCandlestickData;
let allEma20Data;
let allEma50Data;
let tooltipEnabled = true;
let actionLines = { buy: null, sell: null, ss: null, sl: null, target: null };
let hideAllLines = false;

let indicators = {};
let actionLinesRuntime = {};

let indicatorsRuntime = [];

let currentTimeframe = '1m';
const timeframe_map = {
                "1m": 60,
                "3m": 180,
                "5m": 300,
                "10m": 600,
                "15m": 900,
                "30m": 30 * 60,
                "1h": 60 * 60,
                "4h": 60 * 60 * 4,
                "1d": 60 * 60 * 24,
                "1wk": 60 * 60 * 24 * 7
            };

const rev_timeframe_map = {
            60: "1m",
            180: "3m",
            300: "5m",
            600: "10m",
            900: "15m",
            1800: "30m",
            3600: "1h",
            14400: "4h",
            86400: "1d",
            604800: "1wk",
        };

let activeLiveLine = null;
let isLiveMode = false;
let isMousePressed = false;

let isDarkMode = true;
// Simple debounced overlay update function
let overlayUpdateTimeout = null;
let alertCheckInterval = null;
let alertSound = null;
let ws = null;
let tradingMode = "PAPER";  // default mode
let appliedIndicators = {};   // store applied indicators locally
let allTicks = []
let timeUpdateInterval = null;
// Add this with other global variables
let notificationQueue = [];
let isNotificationShowing = false;
const MAX_NOTIFICATIONS = 8;


// ========================
// ORDER PANEL VARIABLES
// ========================
let isOrderPanelDragging = false;
let isOrderPanelResizing = false;
let orderPanelDragOffsetX = 0;
let orderPanelDragOffsetY = 0;
let orderPanelStartWidth = 0;
let orderPanelStartHeight = 0;
let orderPanelResizeStartX = 0;
let orderPanelResizeStartY = 0;
let orderPanelMinimized = false;
let orderButtons = new Map(); // Map to track order buttons by line ID

let rsiSeries;
let volumeSeries;
let openInterestSeries;
let allRSIData = [];
let allVolumeData = [];
let allOpenInterestData = [];
let volumeVisible = true;
let openInterestVisible = true;
let rsiVisible = true;

//let chart_state_layout_id = null;

let mouseDownX = null;
let mouseDownY = null;
let isMouseDown = false;

let lastBarIndex = null;

// Add these with your other global variables
let lastRefreshTime = 0;
const REFRESH_COOLDOWN_MS = 40000; // 40 seconds
let refreshTimerInterval = null;

let indicatorsPanelVisible = false;

// Add version/timestamp to avoid conflicts|| Race Condition Consideration
let version = 0;
let trades = null;

let undoStack = [];
let redoStack = [];
const MAX_HISTORY = 50;

// ─────────────────────────────────────────────────────────────────────────────
// VERTICAL LINE  (time-axis marker)
// ─────────────────────────────────────────────────────────────────────────────
let vlineEnabled      = false;   // toggle on/off
let vlineTime         = null;    // stored candle timestamp (epoch seconds)
let verticalLinePrimitive = null;


// =====================================
// REPLAY STATE
// =====================================
let replayRunning = false;
let replayInterval = null;
let replayCurrentIndex = 0;


let savedLayoutFormat  = "1x1";
let savedGridNo  = 0;
let symbolKey = null;
let token = null;

// =====================================
// REPLAY SPEED
// =====================================
const replaySpeeds = [0.3, 0.5, 0.7, 1, 2, 3, 5];
let replaySpeedIndex = 3; // default = 1x
let replaySpeed = replaySpeeds[replaySpeedIndex];
// ─────────────────────────────────────────────────────────────────────────────


// Extract from URL
const urlParams = new URLSearchParams(window.location.search);
const user_id = decodeURIComponent(urlParams.get('id'));
const savedLayoutID =  window.wsConfig?.layout_id || null;



const lineColors = {
    'buy': '#26a69a',
    'sell': '#ef5350',
    'sl': '#ff9800',
    'target': '#4caf50'
};

const lineLabels = {
    'buy': '🟢 Buy',
    'sell': '🔴 Sell',
    'ss': '🟥 SS',
    'sl': '🛑 SL',
    'target': '🎯 Target'
};



function showTopLeftMessage(msg = "", type = "info") {
    let container = document.getElementById("topLeftToastContainer");

    // Create container if not exists
    if (!container) {
        container = document.createElement("div");
        container.id = "topLeftToastContainer";
        container.style.position = "fixed";
        container.style.top = "0%";
        container.style.left = "50%";
        container.style.transform = "translate(-50%, -0%)";
        container.style.zIndex = "9999";
        container.style.display = "flex";
        container.style.flexDirection = "column";
        container.style.gap = "6px";
        document.body.appendChild(container);
    }

    const toast = document.createElement("div");
    toast.innerText = msg || "Message";

    // Style
    toast.style.padding = "8px 12px";
    toast.style.borderRadius = "6px";
    toast.style.color = "#fff";
    toast.style.fontSize = "13px";
    toast.style.minWidth = "220px";
    toast.style.boxShadow = "0 2px 6px rgba(0,0,0,0.2)";
    toast.style.opacity = "0";
    toast.style.transition = "opacity 0.3s ease";

    // Color based on type
    if (type === "error") toast.style.background = "#e53935";
    else if (type === "success") toast.style.background = "#43a047";
    else toast.style.background = "#333";

    container.appendChild(toast);

    // Fade in
    setTimeout(() => {
        toast.style.opacity = "1";
    }, 50);

    // Auto remove
    setTimeout(() => {
        toast.style.opacity = "0";
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}


// =====================================
// UPDATE PLAY BUTTON UI
// =====================================

function updateReplayPlayButton() {

    const btn =
        document.getElementById(
            "replay-start-btn"
        );

    if (!btn) return;

    // PLAYING
    if (replayRunning) {

        btn.innerHTML = "||";

        btn.title = "Pause Replay";
    }

    // PAUSED
    else {

        btn.innerHTML = "▶";

        btn.title = "Start Replay";
    }
}

// =====================================
// TOGGLE REPLAY PLAY/PAUSE
// =====================================

function toggleReplayPlayPause() {

    // =====================================
    // START REPLAY
    // =====================================

    if (!replayRunning) {

        replayRunning = true;

        updateReplayPlayButton();

        startReplay();

        console.log("▶ Replay Started");
    }

    // =====================================
    // PAUSE REPLAY
    // =====================================

    else {

        replayRunning = false;

        updateReplayPlayButton();

        pauseReplay();

        console.log("|| Replay Paused");
    }
}


// =====================================
// START REPLAY ENGINE
// =====================================

function startReplay() {

    // clear old interval
    if (replayInterval) {

        clearInterval(replayInterval);
    }

    // speed-based delay
    const replayDelay =
        1000 / replaySpeed;

    replayInterval = setInterval(() => {

        // stopped externally
        if (!replayRunning) {

            clearInterval(replayInterval);

            replayInterval = null;

            return;
        }

        // out of candles
        if (
            replayCurrentIndex >=
            allCandlestickData.length
        ) {

            replayRunning = false;

            updateReplayPlayButton();

            clearInterval(replayInterval);

            replayInterval = null;

            console.log(
                "✅ Replay Finished"
            );

            return;
        }

        // current candle
        const candle =
            allCandlestickData[
                replayCurrentIndex
            ];

        // move vertical line
        updateReplayVLine(
            candle.time
        );

        replayCurrentIndex++;

    }, replayDelay);
}

// =====================================
// PAUSE REPLAY
// =====================================

function pauseReplay() {

    if (replayInterval) {

        clearInterval(replayInterval);

        replayInterval = null;
    }
}

// =====================================
// MOVE REPLAY VLINE
// =====================================

function updateReplayVLine(time) {

    if (!window.vLineSeries) return;

    const priceRange =
        getVisiblePriceScaleRange();

    window.vLineSeries.setData([
        {
            time: time,
            value: priceRange.lowestPrice
        },
        {
            time: time,
            value: priceRange.highestPrice
        }
    ]);

    vlineTime = time;
}


// =====================================
// UPDATE REPLAY SPEED TEXT
// =====================================

function updateReplaySpeedUI() {

    const speedText =
        document.getElementById("replay-speed-text");

    if (!speedText) return;

    const increaseBtn =
        document.getElementById(
            "replay-increase-speed-btn"
        );

    const reduceBtn =
        document.getElementById(
            "replay-reduce-speed-btn"
        );

    speedText.innerText = `${replaySpeed}x`;

    reduceBtn.disabled = replaySpeedIndex === 0;

    increaseBtn.disabled =
        replaySpeedIndex ===
        replaySpeeds.length - 1;
}

// =====================================
// INCREASE SPEED
// =====================================

function increaseReplaySpeed() {

    if (replaySpeedIndex <
        replaySpeeds.length - 1) {

        replaySpeedIndex++;
    }

    replaySpeed =
        replaySpeeds[replaySpeedIndex];

    updateReplaySpeedUI();

    console.log(
        "⏩ Replay Speed:",
        replaySpeed
    );
}

// =====================================
// REDUCE SPEED
// =====================================

function reduceReplaySpeed() {

    if (replaySpeedIndex > 0) {

        replaySpeedIndex--;
    }

    replaySpeed =
        replaySpeeds[replaySpeedIndex];

    updateReplaySpeedUI();

    console.log(
        "⏪ Replay Speed:",
        replaySpeed
    );
}

function openTradingViewChart() {
    if (!symbolKey) {
        showTopLeftMessage("Symbol not found!", "error");
        return;
    }
    // sendWS({
    //     action_type: "OPEN_TRADINGVIEW_CHART",
    // })
    const parts = symbolKey.split("|").map(p => p.trim().toLowerCase());

    // ✅ Allow only CASH symbolKey
    if (!parts.includes("cash")) {
        showTopLeftMessage(
            "⚠ FNO SYMBOLS NOT ALLOWED",
            "error"
        );
        return;
    }

    fetch(`/open_tradingview?symbol=${encodeURIComponent(symbolKey)}&exchange=NSE`)
        .then(res => res.json())
        .then(data => {
            if (data.status === "success") {
                showTopLeftMessage("Opening TradingView chart...", "success");
            } else {
                showTopLeftMessage(
                    data.msg || "Unable to open TradingView chart.",
                    "error"
                );
            }
        })
        .catch(err => {
            showTopLeftMessage("Error opening TradingView chart.", "error");
        });
}


function convertFtloggerTimeToEpoch(dtStr) {
    // Convert "YYYY-MM-DD HH:MM:SS" → ISO format
    const isoStr = dtStr.replace(" ", "T") + "Z"; // treat as UTC

    // Create Date object
    const date = new Date(isoStr);

    // Add 5 hours 30 minutes (IST offset)
    const istOffsetMs = (5 * 60 + 30) * 60 * 1000;
    const istDate = new Date(date.getTime() + istOffsetMs);

    // Return epoch (seconds)
    return Math.floor(istDate.getTime() / 1000);
}


function loadTradingTips(data) {

    document.getElementById("tipStock").innerText = data.stock_name;
    document.getElementById("tipType").innerText = data.action_type.toUpperCase();

    document.getElementById("tipEntry").innerText =
        `${data.recommended_price_from} - ${data.recommended_price_to}`;

    document.getElementById("tipTarget").innerText = data.target_price;
    document.getElementById("tipSL").innerText = data.sltp_price;

    calculateTipsPnL(data);
}

// document.getElementById("tipQty").addEventListener("input", () => {
//     if (window.currentTipData) {
//         calculateTipsPnL(window.currentTipData);
//     }
// });

function getLineLabel(artist_id) {
    console.log("🔔🔔🔔 artist_id Entry:::",artist_id)
    const label = lineLabels[artist_id];
    if (!label) {
        console.log("🔔🔔🔔 artist_id !label:::",artist_id)
        return artist_id; // Fallback
    } 
    const isAlert = actionLines[artist_id]?.alert;
    console.log("🔔🔔🔔 artist_id isAlert:::",isAlert)
    if (isAlert) {
        const parts = label.split(' ');
        const text = parts[1] || artist_id; // Fallback if no space
        console.log("🔔🔔🔔 Type Entry isAlert true:::",`🔔 ${text}`)
        return `🔔 ${text}`;
    }
    console.log("🔔🔔🔔 label Finally:::",label)

    return label;
}

function calculateTipsPnL(data) {

    const qty = Number(document.getElementById("tipQty").value);

    const entry = (Number(data.recommended_price_from) + Number(data.recommended_price_to)) / 2;
    const target = Number(data.target_price);
    const sl = Number(data.sltp_price);

    let profit = 0;
    let loss = 0;

    if (data.action_type === "buy") {
        profit = (target - entry) * qty;
        loss = (entry - sl) * qty;
    } else {
        profit = (entry - target) * qty;
        loss = (sl - entry) * qty;
    }

    document.getElementById("tipProfit").innerText = profit.toFixed(2);
    document.getElementById("tipLoss").innerText = loss.toFixed(2);
}


function CloseTradingTips() {
    const overlay = document.getElementById("tradingTipsOverlay");
    if (overlay) overlay.remove();
    // ✅ ENABLE BUTTON AGAIN
    const btn = document.getElementById("toggleTradingTipsBtn");
    if (btn) btn.disabled = false;
}

function is_action_lines_pnl_visible() {
    const s = getTradeScenario();
    const exit = s.hasSell || s.hasSS || s.hasSL || s.hasTarget;
    const exit2 = s.hasSL || s.hasTarget;

    if (s.hasBuy && exit) return true;
    if (s.hasSS && exit2) return true;
    if (s.hasSell && exit2) return true;

    if (!s.hasBuy && !s.hasSell && !s.hasSS) return false;
    return false;
}

function showTipsOverlay() {
    const overlay = document.createElement("div");
    overlay.className = "tips-overlay";
    overlay.id="tradingTipsOverlay"
    overlay.innerHTML = `
        <div class="tips-box" >
            <div class="tips-header">
                <span>💡 Trading Tips</span>
                <button onclick="CloseTradingTips()" class="tips-close">✖</button>
            </div>
        
            <div class="tips-content" id="tipsContent">
                <ul>
                    <li>📊 Trade with trend, not against it</li>
                    <li>🎯 Always define Stop Loss before entry</li>
                    <li>⚖️ Risk only 1–2% per trade</li>
                    <li>🧠 Avoid overtrading</li>
                    <li>📈 Follow volume confirmation</li>
                </ul>
            </div>
        </div>
    `;
    document.body.appendChild(overlay);
    const btn = document.getElementById("toggleTradingTipsBtn");
    if (btn) btn.disabled = true;
}


function syncTradingOverlay() {
    if (!document.getElementById("tradingTipsOverlay")) return;

    const trades = evaluateActionLineTrade();

    trades.forEach((t, i) => {

        const qtyEl    = document.getElementById(`tipQty_${i}`);
        const profitEl = document.getElementById(`tipProfit_${i}`);
        const lossEl   = document.getElementById(`tipLoss_${i}`);

        const entryEl  = document.getElementById(`tipEntry_${i}`);
        const exitEl   = document.getElementById(`tipExit_${i}`);
        const slEl     = document.getElementById(`tipSL_${i}`);

        const marginEl = document.getElementById(`tipMargin_${i}`);

        if (marginEl) {
            marginEl.innerText =
                t.capital_used != null ? t.capital_used.toLocaleString() : '-';
        }

        // ✅ Qty
        if (qtyEl) {
            qtyEl.innerText = `${t.entryQty}/${t.exitQty}/${t.slQty}`;
        }

        // ✅ Entry / Exit / SL (NEW 🔥)
        if (entryEl) entryEl.innerText = t.entry ?? '-';
        if (exitEl)  exitEl.innerText  = t.exit ?? '-';
        if (slEl)    slEl.innerText    = t.sl ?? '-';

        // ✅ Profit / Loss
        if (profitEl) {
            profitEl.innerText =
                t.profit != null ? t.profit.toLocaleString() : '-';
        }

        if (lossEl) {
            lossEl.innerText =
                t.loss != null ? t.loss.toLocaleString() : '-';
        }
    });
}

function toggleTradingTips() {
    const isPNLVisible = is_action_lines_pnl_visible();
    console.log("🎯🎯🎯 isPNLVisible:::",isPNLVisible)
    const s = getTradeScenario();

    console.log("🎯🎯🎯 isValidTrade:::",Object.keys(trading_tips).length)

    if (!isPNLVisible && Object.keys(trading_tips).length === 0) {
        showTipsOverlay();        
    }
    else if (Object.keys(trading_tips).length > 0) {
        showCalculationMode();
    }
    else if (isPNLVisible) {
        showTradingOverlay();
    }
    const btn = document.getElementById("toggleTradingTipsBtn");
    if (btn) btn.disabled = true;
}


function showTradingOverlay() {
    console.log("📊 📊 📊 considering showTradingOverlay")

    trades = evaluateActionLineTrade();
    console.log("📊 📊 📊 considering showTradingOverlay",trades.length)

    if (!trades.length) {
        showTipsOverlay();
        return;
    }

    let html = `
    <div class="tips-overlay" id="tradingTipsOverlay">
        <div class="tips-box">

            <div class="tips-header">
                <span>📊 Trade Summary</span>
                <button onclick="CloseTradingTips()" class="tips-close">✖</button>
            </div>

            <div class="tips-content">
    `;

    trades.forEach((t, i) => {

        html += `
        <div style="margin-bottom:20px; border-bottom:1px solid #444; padding-bottom:10px;">
            
            <div><b>Case : ${t.type}</b></div>
            <div>Margin : ₹ <span id="tipMargin_${i}">
                ${t.capital_used !== null ? t.capital_used.toLocaleString() : '-'}
            </span></div>
            <div>
                Qty (E/X/SL) : 
                <span id="tipQty_${i}">
                    ${t.entryQty}/${t.exitQty}/${t.slQty}
                </span>
            </div>

            <div>Entry : <span id="tipEntry_${i}">${t.entry ?? '-'}</span></div>
            <div>Target : <span id="tipExit_${i}">${t.exit ?? '-'}</span></div>
            <div>SL : <span id="tipSL_${i}">${t.sl ?? '-'}</span></div>

            <div style="color:green;">
                Notional Profit : ₹ <span id="tipProfit_${i}">
                    ${t.profit !== null ? t.profit.toLocaleString() : '-'}
                </span>
            </div>

            <div style="color:red;">
                Notional Loss : ₹ <span id="tipLoss_${i}">
                    ${t.loss !== null ? t.loss.toLocaleString() : '-'}
                </span>
            </div>

            <!-- ✅ BUTTON -->
            <button 
                style="margin-top:10px; padding:6px 12px; cursor:pointer;"
                onclick='placeOrderFromOverlay(${i})'>
                🚀 Place Order
            </button>

        </div>
        `;
    });

    html += `
            </div>
        </div>
    </div>
    `;

    document.body.insertAdjacentHTML("beforeend", html);
}

function formatCurrency(val) {
    if (val == null || isNaN(val)) return '-';
    return Number(val).toLocaleString('en-IN', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
}

function showOrderConfirmPopup(trade) {

    // Remove existing popup if any
    let old = document.getElementById("tradingTipsOverlay");
    if (old) old.remove();
    old = document.getElementById("orderConfirmOverlay");
    if (old) old.remove();

    const overlay = document.createElement("div");
    overlay.className = "alert-overlay";
    overlay.id = "orderConfirmOverlay";

    overlay.innerHTML = `
        <div class="alert-modal">

            <h3>⚠️ Confirm Order</h3>

            <div style="margin-bottom:10px;">
                <b>Type:</b> ${trade.type}
            </div>

            <div>Entry: ₹ ${trade.entry}</div>
            <div>Target: ₹ ${trade.exit ?? '-'}</div>
            <div>SL: ₹ ${trade.sl ?? '-'}</div>
            <div>Qty: ${lot_size}</div>

            <hr>

            <div style="color:green;">
                Profit: ₹ ${formatCurrency(trade.profit)}
            </div>

            <div style="color:red;">
                Loss: ₹ ${formatCurrency(trade.loss)}
            </div>

            <div class="alert-actions">
                <button id="confirmOrderBtn">✅ Confirm</button>
                <button id="cancelOrderBtn">❌ Cancel</button>
            </div>

        </div>
    `;

    document.body.appendChild(overlay);

    // ✅ Confirm
    document.getElementById("confirmOrderBtn").onclick = () => {
        sendOrderToWS(trade);
        overlay.remove();
    };

    // ❌ Cancel
    document.getElementById("cancelOrderBtn").onclick = () => {
        overlay.remove();
    };
}

function sendOrderToWS(trade) {

    const payload = {
        action_type: "PLACE_ORDER",
        order_type: trade.type,
        entry: trade.entry,
        target: trade.exit,
        sl: trade.sl,

        qty: Number(trade.entryQty || lot_size || 1),

        timestamp: Date.now()
    };

    console.log("📤 Confirmed Order:", payload);

    sendWS(payload);

    showTkinterNotification(
        `✅ ${trade.type} order executed`,
        'success',
        3000
    );
}

function placeOrderFromOverlay(index) {

    if (!trades) {
        console.error("❌ Trades not initialized");
        return;
    }


    const trade = trades[index];
    if (!trade) {
        console.error("❌ Invalid trade index:", index);
        return;
    }

    showOrderConfirmPopup(trade);
}


function isValidLongTarget(entry, target) {
    return target > entry;
}

function isValidShortTarget(entry, target) {
    return target < entry;
}


function getEffectiveQty(entryType, exitType, slType) {

    const entryLots = actionLines[entryType]?.lots ?? 0;

    // ✅ exit only if exists
    const exitLots = exitType && actionLines[exitType]
        ? (actionLines[exitType].lots ?? 0)
        : 0;

    // ✅ SL only if exists
    const slLots = slType && actionLines[slType]
        ? (actionLines[slType].lots ?? 0)
        : 0;

    const entryQty = entryLots * lot_size;
    const exitQty  = exitLots  * lot_size;
    const slQty    = slLots    * lot_size;

    return {
        entryQty,
        effectiveExitQty: Math.min(entryQty, exitQty),
        effectiveSLQty: Math.min(entryQty, slQty)
    };
}


function formatPrice(val) {
    if (val == null || isNaN(val)) return null;
    return Number(val.toFixed(2));
}

function evaluateActionLineTrade() {

    // priortizing the target first for action== buy or ss
    // if target<buy than consider sell if sell and sell>buy else if ss and ss>buy
    // similarly if ss and target>ss than consider buy if buy and buy<ss
    const buy = actionLines.buy?.price;
    const sell = actionLines.sell?.price;
    const ss = actionLines.ss?.price;
    const sl = actionLines.sl?.price;
    const target = actionLines.target?.price;

    // const qty = Number(lot_size || 1);

    let trades = [];

    let validSL = null;
    let loss = null;
    let profit = null;

    // =========================
    // 🟢 LONG TRADE (BUY)
    // =========================
    if ( buy != null && buy !== undefined) {

        let exit = null;
        let exitType = null;

        // Priority: valid target > sell
        if (target !== undefined && isValidLongTarget(buy, target)) {
            exit = target;
            exitType = "target";
        } else if (sell !== undefined && sell > buy) {
            exit = sell;
            exitType = "sell";
        }

        const slType = sl !== undefined ? "sl" : null;

        const { entryQty, effectiveExitQty, effectiveSLQty } =
        getEffectiveQty("buy", exitType, slType);

        if (exit !== null) {
            profit = (exit - buy) * effectiveExitQty;
        }


        if (sl !== undefined && sl < buy) {
            validSL = sl;
            loss = (buy - sl) * effectiveSLQty;
        }

        trades.push({
            type: "BUY",
            entry: formatPrice(buy),
            exit: formatPrice(exit),
            sl: formatPrice(validSL),
            profit,
            loss,
            entryQty,
            exitQty: effectiveExitQty,
            slQty: effectiveSLQty,
            capital_used: formatPrice(entryQty * buy)
        });
    }

    // =========================
    // 🔴 SHORT TRADE (SS / SELL)
    // =========================
    const shortEntry = ss !== undefined ? ss : sell;

    if (shortEntry !== undefined) {

        let exit = null;
        let exitType = null;

        // Priority: valid target > buy
        if (target !== undefined && isValidShortTarget(shortEntry, target)) {
            exit = target;
            exitType = "target";
        } else if (buy !== undefined && buy < shortEntry) {
            exit = buy;
            exitType = "buy";
        }

        const entryType = ss ? "ss" : "sell";
        const { entryQty, effectiveExitQty, effectiveSLQty } =
        getEffectiveQty(entryType, exitType, "sl");

        if (exit !== null) {
            profit = (shortEntry - exit) * effectiveExitQty;
        }

        let validSL = null;
        let loss = null;

        if (sl !== undefined && sl > shortEntry) {
            validSL = sl;
            loss = (sl - shortEntry) * effectiveSLQty;
        }

        trades.push({
            type: "SHORT SELL", //ss ? "ss" : "sell",
            entry: formatPrice(shortEntry),
            exit: formatPrice(exit),
            sl: formatPrice(validSL),
            profit,
            loss,
            entryQty,
            exitQty: effectiveExitQty,
            slQty: effectiveSLQty,
            capital_used: null
        });
    }

    return trades;
}



function getTradeScenario() {
    const hasBuy = actionLines.buy?.price;
    const hasSell = actionLines.sell?.price;
    const hasSS   = actionLines.ss?.price;
    const hasSL = actionLines.sl?.price;
    const hasTarget = actionLines.target?.price;


    return {
        hasBuy,
        hasSell,
        hasSS,
        hasSL,
        hasTarget
    };
}

function showCalculationMode() {

    console.log("📊 considering showCalculationMode");

    let tipsHTML = "";

    if (trading_tips && Object.keys(trading_tips).length > 0) {

        const tips = trading_tips;
        if (tips.recommended_date) {
        const d = new Date(tips.recommended_date + " GMT+0530");

        formattedDate = d.toLocaleString("en-IN", {
                day: "2-digit",
                month: "short",
                hour: "2-digit",
                minute: "2-digit",
                hour12: false
            });
        }
        let entryText = tips.entry_price || "-";

        tipsHTML = `
        <div style="margin-bottom:20px; border-bottom:1px solid #555; padding-bottom:10px;">

            <div style="font-weight:bold; color:#ffd54f; margin-bottom:6px;">
                💡 Tips Summary
            </div>
            <div>Recomm : ${formattedDate}</div>
            <div>Action : <b>${tips.action?.toUpperCase() || "-"}</b></div>
            <div>Intent : ${tips.intent_action || "-"}</div>
            <div>Entry : ${entryText}</div>
            <div>Target : ${tips.target || "-"}</div>
            <div>SL : ${tips.sl || "-"}</div>
            <div>Status : ${tips.status || "-"}</div>
        </div>
        `;
    }

    // 👉 FULL OVERLAY START
    let html = `
    <div class="tips-overlay" id="tradingTipsOverlay">
        <div class="tips-box">

            <div class="tips-header">
                <span>📊 Trade + Tips Summary</span>
                <button onclick="CloseTradingTips()" class="tips-close">✖</button>
            </div>

            <div class="tips-content">

                ${tipsHTML}   <!-- ✅ INSERT HERE -->
    `;

    // =========================
    // TRADE SUMMARY
    // =========================
    trades = evaluateActionLineTrade();

    trades.forEach((t, i) => {

        html += `
        <div style="margin-bottom:20px; border-bottom:1px solid #444; padding-bottom:10px;">
            
            <div><b>Case : ${t.type}</b></div>
            <div>Margin : ₹ <span id="tipMargin_${i}">
                ${t.capital_used !== null ? t.capital_used.toLocaleString() : '-'}
            </span></div>
            <div>
                Qty (E/X/SL) : 
                <span id="tipQty_${i}">
                    ${t.entryQty}/${t.exitQty}/${t.slQty}
                </span>
            </div>

            <div>Entry : <span id="tipEntry_${i}">${t.entry ?? '-'}</span></div>
            <div>Target : <span id="tipExit_${i}">${t.exit ?? '-'}</span></div>
            <div>SL : <span id="tipSL_${i}">${t.sl ?? '-'}</span></div>

            <div style="color:green;">
                Notional Profit : ₹ <span id="tipProfit_${i}">
                    ${t.profit !== null ? t.profit.toLocaleString() : '-'}
                </span>
            </div>

            <div style="color:red;">
                Notional Loss : ₹ <span id="tipLoss_${i}">
                    ${t.loss !== null ? t.loss.toLocaleString() : '-'}
                </span>
            </div>

            <button 
                style="margin-top:10px; padding:6px 12px; cursor:pointer;"
                onclick='placeOrderFromOverlay(${i})'>
                🚀 Place Order
            </button>

        </div>
        `;
    });

    html += `
            </div>
        </div>
    </div>
    `;

    document.body.insertAdjacentHTML("beforeend", html);
    const btn = document.getElementById("toggleTradingTipsBtn");
    if (btn) btn.disabled = true;
}


function openAlertSettings(type) {
    const price = actionLines[type]?.price;

    if (price == null) {
        console.log("price not found:::",price)
        return;
    }
    // Create overlay
    const overlay = document.createElement("div");
    overlay.className = "alert-overlay";

    overlay.innerHTML = `
        <div class="alert-modal">
            <h3>🔔 Alert Settings</h3>

            <label>Timeframe</label>
            <select id="alert_tf">
                <option value="60">1 Minute</option>
                <option value="180">3 Minute</option>
                <option value="300" selected>5 Minute</option>
                <option value="900">15 Minute</option>
            </select>

            <label>Trigger Mode</label>
            <select id="alert_mode">
                <option value="tick">On Tick</option>
                <option value="candle_close" selected>On Candle Close</option>
            </select>

            <label>Condition</label>
            <select id="alert_condition">
                <option value="cross_above" selected>Cross Above</option>
                <option value="cross_below">Cross Below</option>
                <option value="above">Stay Above</option>
                <option value="below">Stay Below</option>
            </select>

            <label>Offset</label>
            <input id="alert_offset" type="number" step="0.1" value="0"/>

            <label>Message</label>
            <input id="alert_msg" type="text" 
                placeholder="Optional message"
                value="${type.toUpperCase()} alert at ${price}"/>

            <label>Expires On</label>
            <input id="alert_expiry" type="datetime-local"/>

            <label>
                <input id="alert_once" type="checkbox" checked>
                Trigger only once
            </label>

            <div class="alert-actions">
                <button id="alert_submit">Activate</button>
                <button id="alert_cancel">Cancel</button>
            </div>
        </div>
    `;

    document.body.appendChild(overlay);

    // Submit
    document.getElementById("alert_submit").onclick = () => {
        const timeframe = Number(document.getElementById("alert_tf").value);
        const trigger_mode = document.getElementById("alert_mode").value;
        const condition = document.getElementById("alert_condition").value;
        const offset = Number(document.getElementById("alert_offset").value);
        const msg = document.getElementById("alert_msg").value;
        const once = document.getElementById("alert_once").checked;

        const expiry_input = document.getElementById("alert_expiry").value;
        let expires_on = null;

        if (expiry_input) {
            expires_on = new Date(expiry_input).getTime() / 1000; // unix seconds
        }

        activateAlertWithSettings(type, timeframe, trigger_mode, msg, once, condition, expires_on, offset);

        overlay.remove();
    };

    // Cancel
    document.getElementById("alert_cancel").onclick = () => {
        overlay.remove();
    };

}

function toggleRangeAlert(id) {
    const r = ranges[id];
    if (!r) return;

    const alertBtn = document.getElementById(`range_alert_btn_${id}`);

    r.alert = !r.alert;
    if (r.alert) {
        openRangeAlertSettings(id);
        if (alertBtn) {
            alertBtn.innerHTML = "🔔"; //  bell
        }
    } else {
        // change bell icon to cross bell icon
        r.alertTriggered = false;

        // change icon
        if (alertBtn) {
            alertBtn.innerHTML = "🔕"; // crossed bell
        }

        sendWS({
            action_type: "ALERT_DISABLED", // ALERT_DISABLED_AT_ACTION_OR_RANGE_LINE
            chart_object: "range_lines",                // "action_lines", "simple_lines", "trend_lines", "indicators"
            object_id: id
        });

        saveRangesToStorage();
        updateLinesPanel();
    }
}


function toggleRangeLock(id) {
    const r = ranges[id];
    if (!r) return;

    const lockBtn = document.getElementById(`range_lock_btn_${id}`);

    r.lock = !r.lock;
    sendWS({
        action_type : "TOGGLE_LOCK",
        chart_object: "range_lines",                        // "action_lines", "simple_lines", "trend_lines", "indicators"
        object_id   : id,
        data_field  : "lock",
        lock        : r.lock
    });

    saveRangesToStorage();
    updateLinesPanel();
}

function openRangeAlertSettings(rangeId) {
    const r = ranges[rangeId];
    if (!r) return;

    const topPrice = r.topPrice;
    const bottomPrice = r.bottomPrice;

    const overlay = document.createElement("div");
    overlay.className = "alert-overlay";

    overlay.innerHTML = `
        <div class="alert-modal">

            <h3>📦 Range Alert Settings</h3>

            <label>Timeframe</label>
            <select id="range_tf">
                <option value="60">1 Minute</option>
                <option value="180">3 Minute</option>
                <option value="300" selected>5 Minute</option>
                <option value="900">15 Minute</option>
            </select>

            <label>Trigger Mode</label>
            <select id="range_trigger_mode">
                <option value="tick">On Tick</option>
                <option value="candle_close" selected>On Candle Close</option>
            </select>

            <label>Condition</label>
            <select id="range_condition">
                <option value="cross_above_bottom">
                    Cross Above Bottom (${bottomPrice})
                </option>
                <option value="cross_below_top">
                    Cross Below Top (${topPrice})
                </option>
                <option value="above">
                    Stay Above Bottom (${bottomPrice})
                </option>
                <option value="below">
                    Stay Below Top (${topPrice})
                </option>
            </select>

            <label>Offset</label>
            <input id="range_offset" type="number" step="0.1" value="0"/>

            <label>Message</label>
            <input id="range_msg"
                type="text"
                value="Range alert at ${bottomPrice}" />

            <label>Expires On</label>
            <input id="range_expiry" type="datetime-local"/>

            <label>
                <input id="range_once" type="checkbox" checked>
                Trigger only once
            </label>

            <div class="alert-actions">
                <button id="range_alert_submit">Activate</button>
                <button id="range_alert_cancel">Cancel</button>
            </div>

        </div>
    `;

    document.body.appendChild(overlay);

    const conditionSelect = overlay.querySelector("#range_condition");
    const msgInput = overlay.querySelector("#range_msg");

    conditionSelect.addEventListener("change", () => {

        const val = conditionSelect.value;

        if (val === "cross_above_bottom")
            msgInput.value = `Range alert at ${bottomPrice}`;

        else if (val === "cross_below_top")
            msgInput.value = `Range alert at ${topPrice}`;

        else if (val === "stay_above_bottom")
            msgInput.value = `Range alert staying above ${bottomPrice}`;

        else if (val === "stay_below_top")
            msgInput.value = `Range alert staying below ${topPrice}`;
    });

    

    overlay.querySelector("#range_alert_submit").onclick = () => {

        const timeframe = Number(
            overlay.querySelector("#range_tf").value
        );

        const trigger_mode =
            overlay.querySelector("#range_trigger_mode").value;

        const condition =
            overlay.querySelector("#range_condition").value;

        const msg =
            overlay.querySelector("#range_msg").value;

        const once =
            overlay.querySelector("#range_once").checked;

        const expiry_input =
            overlay.querySelector("#range_expiry").value;

        let expires_on = null;

        if (expiry_input) {
            expires_on = Math.floor(
                new Date(expiry_input).getTime() / 1000
            );
        }

        const alertBtn =
            document.getElementById(`range_alert_btn_${rangeId}`);

        ranges[rangeId].alert = true;
        ranges[rangeId].alertTriggered = false;

        if (alertBtn) {
            alertBtn.innerHTML = "🔔";
        }

        const offset = Number(
            overlay.querySelector("#range_offset").value
        );

        const aline = condition.includes("bottom") ? "bottomPrice" : "topPrice";
        const source =
            condition.includes("bottom")
                ? `range_lines.${rangeId}.bottomPrice`
                : `range_lines.${rangeId}.topPrice`;

        let value = aline === "bottomPrice" ? bottomPrice : topPrice;

        let lhs_object_id = null;
        if (trigger_mode === "tick") {
            lhs_object_id = "ltp";
        } 
        else if (trigger_mode === "candle_close") {
            lhs_object_id = "close";
        }

        sendWS({
            action_type     : "ALERT_ENABLED",

            chart_object    : "range_lines",        // "action_lines", "simple_lines", "trend_lines", "indicators"
            object_id       : rangeId,

            condition       : condition,
            offset          : offset,

            once            : once,
            trigger_mode    : trigger_mode,

            trigger_action  : "popup",
            
            expires_on      : expires_on,
            msg             : msg,            
            
            lhs_object_type : "price",                      // price, indicators
            lhs_object_id   : lhs_object_id,                // "ltp", "open", "high", "low", "close", "prev_close", "vwap"
            lhs_timeframe   : Number(timeframe),

            rhs_object_type : "range_lines",
            rhs_object_id   : rangeId,               // range_(time_ts or Date()), ema_20
            rhs_value       : value

        });

        saveRangesToStorage();
        updateLinesPanel();
        overlay.remove();
    };

    overlay.querySelector("#range_alert_cancel").onclick = () => {
        overlay.remove();
    };
}

    

function activateAlertWithSettings(type, timeframe, trigger_mode, msg, once, condition, expires_on, offset) {
    const line = actionLines[type];
    if (!line) return;

    line.alert = true;

    const source = `action_lines.${type}`;

    saveUpdateLineKeyToStorage(type, "alert", true, false);
    updateLinesPanel();
    // updateAllLineLabels();
    updateLinePriceInputWithLineLabel(type, line.price,false);

    let lhs_object_id = null;
    if (trigger_mode === "tick") {
        lhs_object_id = "ltp";
    } 
    else if (trigger_mode === "candle_close") {
        lhs_object_id = "close";
    }

    sendWS({
        action_type     : "ALERT_ENABLED",

        chart_object    : "action_lines",       // "range_lines", "simple_lines", "trend_lines", "indicators"
        object_id       : type,

        condition       : condition,     // 🔥 now dynamic
        offset          : offset,

        once            : once,
        trigger_mode    : trigger_mode,

        trigger_action  : "popup",

        expires_on      : expires_on,
        msg             : msg,

        lhs_object_type : "price",                       // price, indicators
        lhs_object_id   : lhs_object_id,                // "ltp", "open", "high", "low", "close", "prev_close", "vwap"
        lhs_timeframe   : Number(timeframe),

        rhs_object_type : "action_lines",
        rhs_object_id   : type,
        rhs_value       : line.price

        
    });
    
    console.log("🔔 Alert activated:", type, condition, timeframe, trigger_mode);
}

function updateAllLineLabels() {
    Object.keys(actionLines).forEach(type => {
        const lineObj = actionLines[type];
        if (!lineObj || !lineObj.price) return;
        console.log("updating bell icon🔔 🔔 🔔 🔔 🔔 🔔 🔔 🔔 🔔 🔔 🔔 🔔",getLineLabel(type))

        // 🔥 Re-draw left signal (label)
        updateLinePriceInputWithLineLabel(type, lineObj.price,false);
    });
}


function refreshChartData() {
    console.log('🔄 Refresh button clicked');
    
    // Get the refresh button for visual feedback
    const refreshBtn = document.getElementById('refreshBtn');
    const originalHTML = refreshBtn.innerHTML;
    
    // Show loading animation on button
    refreshBtn.innerHTML = '⏳';
    refreshBtn.disabled = true;

    // 10-second timeout fallback
    window.refreshTimeout = setTimeout(() => {
        console.log('⏰ 10s timeout - Tkinter failed');
        if (refreshBtn.innerHTML === '⏳') {
            refreshBtn.innerHTML = '🔄';
            refreshBtn.disabled = false;
            hideLoading();
            showNotification('⚠️ Refresh timeout - Tkinter may be unavailable', 'warning');
        }
    }, 10000);
    
    // Show loading overlay
    showLoading('Refreshing chart data...');

    // Send WebSocket message to get updated data
    const refreshPayload = {
        action_type: "REFRESH_CHART_DATA",
    };
    sendWS(refreshPayload);
    
    console.log('📤 Sending refresh request:', refreshPayload);
}

// ✅ NEW: Initialize savedLayoutID from URL or localStorage
function initializeSavedLayoutID() {

    if (
        window.wsConfig &&
        window.wsConfig.layout_id
    ) {
        savedLayoutID = window.wsConfig.layout_id;

        console.log(
            `Initialized layout_id: ${savedLayoutID}`
        );

        return savedLayoutID;
    }

    return null;
}




function initializeChartFormat() {
    const urlParams =
        new URLSearchParams(
            window.location.search
        );

    const urlChartFormat =
        urlParams.get('layout_format');

    if (urlChartFormat) {

        savedLayoutFormat =
            decodeURIComponent(
                urlChartFormat
            );

        console.log(
            "Initialized layout_format:",
            savedLayoutFormat
        );

        return savedLayoutFormat;
    }

    if (
        window.wsConfig &&
        window.wsConfig.layout_format
    ) {

        savedLayoutFormat =
            window.wsConfig.layout_format;

        return savedLayoutFormat;
    }

    return null;
}


function initializeGridNo() {
    const urlParams =
        new URLSearchParams(
            window.location.search
        );

    const urlGridNo =
        urlParams.get('grid_no');

    if (urlGridNo) {

        savedGridNo =
            parseInt(
                decodeURIComponent(
                    urlGridNo
                ),
                10
            );

        console.log(
            "Initialized grid_no:",
            savedGridNo
        );

        return savedGridNo;
    }

    if (
        window.wsConfig &&
        window.wsConfig.grid_no !== undefined &&
        window.wsConfig.grid_no !== null
    ) {

        savedGridNo =
            parseInt(
                window.wsConfig.grid_no,
                10
            );

        return savedGridNo;
    }

    // Default to grid 0
    savedGridNo = 0;
    return 0;
}


// ✅ NEW: Get storage symbolKey for any variable (consistent format)
function getStorageKey(varName) {
    console.log("saved time found!!",savedLayoutID)
    console.log("symbolKey saved symbol found!!",symbolKey)
    console.log("varName saved varName found!!",varName)
    console.log("F*nck returning important if:",varName,symbolKey,savedLayoutID)
    // NIFTY::2026-05-31 10:15:00::actionLines => NIFTY::1748751002123::1x1::2026-05-31 10:15:00::lines
    return (
        `${symbolKey}` +
        `::${savedGridNo}` +
        `::${savedLayoutFormat}` +
        `::${savedLayoutID}` +
        `::${varName}`
    );
}

// =============================
// LINE STORAGE FUNCTIONS
// =============================
function saveLinesToStorage(type = null, send_to_ws = null) {
    console.log("🔄 🔄🔄🔄🔄🔄🔄🔄🔄🔄🔄");
    const storageKey = getStorageKey("actionLines");
    // ✅ Ensure full structure exists (important safety)
    if (type && actionLines[type]) {
        actionLines[type] = {
            price: actionLines[type].price ?? null,
            alert: actionLines[type].alert ?? false,
            lock: actionLines[type].lock ?? false,
            hidden: actionLines[type].hidden ?? false,
            lots: actionLines[type].lots ?? 1
        };
    }

    localStorage.setItem(storageKey, JSON.stringify(actionLines));
}

function saveTradingTips(){
    console.log(" saving trading tips 🔄 🔄🔄🔄🔄🔄🔄🔄🔄🔄🔄");
    const storageKey = getStorageKey("tradingTips");
    const tt = trading_tips;
    localStorage.setItem(storageKey, JSON.stringify(tt));
}

function saveLotSize(){
    console.log(" saving Lot Size 🔄 🔄🔄🔄🔄🔄🔄🔄🔄🔄🔄");
    const storageKey = getStorageKey("lot_size");
    const ls = lot_size;
    localStorage.setItem(storageKey, JSON.stringify(ls));
}
    
function saveUpdateLineKeyToStorage(type,line_key,value,send_ws = true) {
    console.log("222........🔄✅ 🔄✅🔄🔄✅🔄🔄🔄🔄🔄🔄🔄",actionLines);
    const storageKey = getStorageKey("actionLines");
    // Load existing actionLines for this session
    let storedLines = {};
    const saved = localStorage.getItem(storageKey);
    if (saved) {
        try {
            storedLines = JSON.parse(saved);
        } catch (e) {
            storedLines = {};
        }
    }

    let lineData = storedLines[type];
    // 🔥 FIX: initialize if missing
    if (!lineData) {
        lineData = {
            price: null,
            alert: false,
            lock: false,
            hidden: false,
            lots: lot_size
        };
    }
    if (storedLines) {        
        if (line_key === "alert") {
            lineData.alert = Boolean(value);
        } else if (line_key === "lock") {
            lineData.lock = Boolean(value);
        } else if (line_key === "hidden") {
            lineData.hidden = Boolean(value);
        } else if (line_key === "price") {
            lineData.price = value;
        } else if (line_key === "lots") {
            lineData.lots = value;
        } else {
            return;
        }        
    }

    storedLines[type] = lineData;

    // Save back
    if (storedLines) {
        actionLines = deepMerge(actionLines, storedLines); // actionLines = storedLines;
    }

    localStorage.setItem(storageKey, JSON.stringify(storedLines));
    // Optional WebSocket update

    // 🔴 Only send WS if explicitly requested
    console.log("🔴🔴🔴🔴🔴🔴🔴🔴🔴🔴🔴🔴🔴🔴",send_ws)
    if (send_ws) {
        sendWS({
            action_type: "PRICE_UPDATED",
            chart_object: "action_lines",                       // "action_lines", "simple_lines", "trend_lines", "indicators"
            object_id: type,
            data_field: "price",                                   // use if object_id == data_field:
            price: parseFloat(lineData.price.toFixed(2)),                                                    //          update_chart_state_by_path(....,f"{chart_object}.{object_id}",value)
                                                                //      else:
                                                                // f"{chart_object}.{object_id}.{data_field}",value
            value: {
                price: parseFloat(lineData.price.toFixed(2)),
                alert: Boolean(lineData.alert),
                lock: Boolean(lineData.lock),
                hidden: lineData.hidden,
                lots: lineData.lots,
            }            
        });
    }
}


function loadLinesFromStorage() {
    const key = getStorageKey("actionLines");
    const saved = localStorage.getItem(key);
    console.log("Save 📂📂📂📂📂📂📂📂📂📂📂📂📂📂:", saved);
    if (!saved) return;

    let storedLines = {};
    try {
        storedLines = JSON.parse(saved);
    } catch(e) {
        storedLines = {};
    }
    console.log("storedLines 📂📂📂📂📂📂📂📂📂📂📂📂📂📂:", storedLines);

    Object.entries(storedLines).forEach(([type, line]) => {
        if (line && line.price) {
            console.log("💾",line.price,line)
            createPriceLineFromServer(type,line.id || null,line.price, line.alert || false, line.lock || false, line.hidden || false,line.lots || 1);
        }
    });
}


// Function to start time updates==> updateCurrentTime ==> stop time updates
function startTimeUpdates() {
    updateCurrentTime();
    
    // Then update every second
    if (timeUpdateInterval) {
        clearInterval(timeUpdateInterval);
    }
    
    timeUpdateInterval = setInterval(updateCurrentTime, 1000);
}

function updateCurrentTime() {
    const now = new Date();
    const timeString = now.toLocaleTimeString('en-IN', {
        hour12: false,
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
    });
    
    // Add blinking colon effect
    const timeWithBlink = timeString.replace(/:/g, '<span class="blinking-colon">:</span>');
    
    document.getElementById('currentTime').innerHTML = timeWithBlink;
}


//============startTimeUpdates(3/3)======END=====================


//========================================IN IT CHART=========================

function addOIVolumeData() {
    const hasVolume = allCandlestickData.some(candle => candle.volume !== undefined);
    const hasOpenInterest = allCandlestickData.some(candle => candle.open_interest !== undefined);
    const isDarkModeCurrently = isDarkMode ;

    // Only create open interest series if data has open interest
    if (hasOpenInterest) {
        // ✅ Create OPEN INTEREST bars
        openInterestSeries = chart.addHistogramSeries({
            color: isDarkModeCurrently ?  'rgba(255, 255, 255, 0.6)' :'rgba(0, 0, 0, 0.6)'  ,
            priceFormat: { 
                type: 'volume',
                precision: 0,
                minMove: 1,
            },
            priceScaleId: 'left',
            scaleMargins: { 
                top: 0.85, 
                bottom: 0 
            },
            visible: openInterestVisible,
            title: 'OI',
        });
        
        // Prepare open interest data
        allOpenInterestData = allCandlestickData.map(candle => ({
            time: candle.time,
            value: candle.open_interest || 0,
            color: isDarkModeCurrently ? 'rgba(255, 255, 255, 0.6)' : 'rgba(0, 0, 0, 0.6)'
        }));
        
        console.log('Open Interest data sample:', allOpenInterestData.slice(0, 3));
        openInterestSeries.setData(allOpenInterestData);
        
        // Make sure OI series is properly configured
        openInterestSeries.applyOptions({
            priceLineVisible: false,
            lastValueVisible: false,
        });
    }
    // Only create volume series if data has volume
    if (hasVolume) {
        // ✅ Create VOLUME bars (60% opacity, red/green based on candle)
        volumeSeries = chart.addHistogramSeries({
            color: '#26a69a', // Default color
            priceFormat: { 
                type: 'volume',
                precision: 0,
                minMove: 1,
            },
            priceScaleId: 'left',
            scaleMargins: { 
                top: 0.85, 
                bottom: 0 
            },
            visible: volumeVisible,
            title: 'Volume',
        });
        
        // Prepare volume data with 60% opacity colors
        allVolumeData = allCandlestickData.map(candle => ({
            time: candle.time,
            value: candle.volume || 0,
            color: candle.close >= candle.open ? 
                'rgba(38, 166, 154, 0.6)' : // Green with 60% opacity
                'rgba(239, 83, 80, 0.6)'    // Red with 60% opacity
        }));
        
        console.log('Volume data sample:', allVolumeData.slice(0, 3));
        volumeSeries.setData(allVolumeData);
        
        // Make sure volume series is properly configured
        volumeSeries.applyOptions({
            priceLineVisible: false,
            lastValueVisible: false,
        });
    }
}

function createLeftSignalContainer() {
    let existing = document.getElementById("leftSignalContainer");
    if (existing) existing.remove();

    const container = document.createElement("div");
    container.id = "leftSignalContainer";

    container.style.position = "absolute";
    container.style.left = "0px";
    container.style.top = "0px";
    container.style.pointerEvents = "none";
    container.style.zIndex = "20";

    document.getElementById("chart").appendChild(container);
}

function drawLeftSignal(type, price, label, color, dateText = null) {

    if (!chart || !candlestickSeries) return;

    const container = document.getElementById("leftSignalContainer");
    if (!container) return;

    // Remove existing same type
    const old = document.getElementById(`signal_${type}`);
    if (old) old.remove();

    // Convert price → Y coordinate
    const y = candlestickSeries.priceToCoordinate(price);

    if (y == null) return;

    const el = document.createElement("div");
    el.id = `signal_${type}`;

    el.style.position = "absolute";
    el.style.left = "5px";   // 👈 LEFT EDGE
    el.style.top = `${y}px`;
    el.style.transform = "translateY(-50%)";

    el.style.background = color;
    el.style.color = "#fff";
    el.style.padding = "3px 6px";
    el.style.borderRadius = "4px";
    el.style.fontSize = "11px";
    el.style.fontWeight = "bold";
    el.style.whiteSpace = "nowrap";

    if (dateText) {
        el.innerHTML = `
            <div style="font-size:10px; opacity:0.8;">
                ${dateText}
            </div>
            <div>
                ➡ ${label} @ ${price}
            </div>
        `;
    } else {
        el.innerHTML = `➡ ${label} @ ${price}`;
    }

    container.appendChild(el);
}

function updateLeftSignals() {

    if (!candlestickSeries) return;

    Object.keys(tipSignals).forEach(type => {
        const price = tipSignals[type];
        if (!price) return;

        const el = document.getElementById(`signal_${type}`);
        if (!el) return;

        const y = candlestickSeries.priceToCoordinate(price);
        if (y == null) return;

        el.style.top = `${y}px`;
    });
}

function updatingTradingTipsRangeToRanges() {

    if (!trading_tips || Object.keys(trading_tips).length === 0) {
        return;
    }

    console.log("📌 Applying trading tips:", trading_tips);

    const tips = trading_tips;

    // =========================
    // 1. PARSE ENTRY RANGE
    // =========================
    let entryLow = null;
    let entryHigh = null;

    if (typeof tips.entry_price === "string" && tips.entry_price.includes("-")) {
        const parts = tips.entry_price.split("-");
        entryLow = Number(parts[0]);
        entryHigh = Number(parts[1]);
    } else {
        entryLow = entryHigh = Number(tips.entry_price);
    }

    // =========================
    // 2. ADD RANGE (ONLY IF NOT EXISTS IN GLOBAL STATE)
    // =========================

    // normalize numbers (important for float issues)
    const low = Number(entryLow);
    const high = Number(entryHigh);

    // check existence
    let existingRangeId = Object.keys(ranges).find(id => {
        const r = ranges[id];
        return Number(r.bottomPrice) === low &&
               Number(r.topPrice) === high;
    });

    if (!existingRangeId) {

        // 🔥 create unique id (same pattern as your system)
        const id = `range_${Date.now()}`;

        // ✅ update global state FIRST
        ranges[id] = {
            bottomPrice: low,
            topPrice: high,
            hidden:false,
            alert: false,
            lock: false
        };

        // Send WebSocket message
        sendWS({
            action_type: "RANGE_LINE_ADDED",
            chart_object: "range_lines",                        // "action_lines", "simple_lines", "trend_lines", "indicators"
            object_id: id,
            value    : {
                topPrice: high,
                bottomPrice: low,
                hidden: false,
                alert: false,
                lock: false,
            }
        });


        console.log("📦 Range ADDED to global ranges:", id, low, high);

    } else {
        console.log("⚠️ Range already exists, skipping:", existingRangeId);
    }

}


function getExactCandleMatch(epoch) {
    for (let i = 0; i < allCandlestickData.length; i++) {
        if (allCandlestickData[i].time >= epoch) {
            return allCandlestickData[i].time;
        }
    }
    return null;
}

function getNearestCandleTime(epoch) {
    if (!allCandlestickData || !allCandlestickData.length) return epoch;

    let closest = allCandlestickData[0];

    for (let i = 1; i < allCandlestickData.length; i++) {
        const curr = allCandlestickData[i];
        if (Math.abs(curr.time - epoch) < Math.abs(closest.time - epoch)) {
            closest = curr;
        }
    }

    return closest.time;
}



function applyTradingTipsToChart() {
    // range is being transferred to global ranges
    if (!trading_tips || Object.keys(trading_tips).length === 0) {
        return;
    }
    createLeftSignalContainer();

    console.log("📌 Applying trading tips:", trading_tips);
    console.log("📌 Applying actionLines:", actionLines)

    const tips = trading_tips;
    if (tips.recommended_date) {
        const d = new Date(tips.recommended_date + " GMT+0530");

        formattedDate = d.toLocaleString("en-IN", {
            day: "2-digit",
            month: "short",
            hour: "2-digit",
            minute: "2-digit",
            hour12: false
        });
    }

    // =========================
    // 1. PARSE ENTRY RANGE
    // =========================
    let entryLow = null;
    let entryHigh = null;

    if (typeof tips.entry_price === "string" && tips.entry_price.includes("-")) {
        const parts = tips.entry_price.split("-");
        entryLow = Number(parts[0]);
        entryHigh = Number(parts[1]);
    } else {
        entryLow = entryHigh = Number(tips.entry_price);
    }

    // =========================
    // 3. TIME CONVERSION
    // =========================
    const tipTime = Math.floor(new Date(tips.recommended_date + " GMT+0530").getTime() / 1000);
    console.log("tip")

    // =========================
    // 4. ACTION (BUY / SELL)
    // =========================
    const isBuy = tips.action === "buy";

    const actionType = isBuy ? "buy" : "sell";
    const entryPrice = isBuy ? entryHigh : entryLow;

    if (!actionLines[actionType]) {
        console.log("📌📌📌 Applying actionType:", actionType)
        // 🔥 Create line using your system
        createPriceLineFromServer(
            actionType,
            null,
            entryPrice,
            false,
            false,
            false,
            1
        );
    }

    // =========================
    // 5. TARGET
    // =========================
    const targetPrice = Number(tips.target);
    // upsertLine("target", targetPrice);

    if (targetPrice) {
        if (!actionLines.target) {
            console.log("📌📌📌 Applying actionLines.target:", actionLines.target)
            createPriceLineFromServer(
                "target",
                null,
                targetPrice,
                false,
                false,
                false,
                1
            );
        }
    }

    // =========================
    // 6. SL
    // =========================
    const slPrice = Number(tips.sl);
    // upsertLine("sl", slPrice);

    if (slPrice) {
        if (!actionLines.sl) {
            console.log("📌📌📌 Applying actionLines.sl:", actionLines.sl)
            createPriceLineFromServer(
                "sl",
                null,
                slPrice,
                false,
                false,
                false,
                1
            );
        }
    }

    updateLinesPanel();
    updateButtonStates();

    console.log("LINES STATE AFTER TIPS:", actionLines);

    // Store FIXED tip values (important)
    tipSignals[actionType] = entryPrice;
    tipSignals.target = targetPrice;
    tipSignals.sl = slPrice;

    // =========================
    // 7. OPTIONAL: MARKER (ARROW)
    // =========================
    // Only if you want visual arrow
    if (candlestickSeries && tipTime) {

        // // time is in UNIX seconds → convert to readable date
        // const dt = new Date(firstCandle.time * 1000);
        // // subtract 5 hours 30 minutes
        // const adjusted = new Date(dt.getTime() - (5 * 60 + 30) * 60 * 1000);
        console.log("$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$",)

        const rawTime = Math.floor(
            new Date(tips.recommended_date).getTime() / 1000 + ((5 * 60 + 30) * 60)
        );

        // const rawTime = new Date(dt.getTime() + (5 * 60 + 30) * 60 * 1000);

        const matchedCandleTime = getExactCandleMatch(rawTime);

        // Clear old markers (important when symbol/timeframe changes)
        chartMarkers = [];


        if (matchedCandleTime) {
            chartMarkers.push({
                                        time: matchedCandleTime,
                                        position: isBuy ? 'belowBar' : 'aboveBar',
                                        color: isBuy ? '#26a69a' : '#ef5350',
                                        shape: isBuy ? 'arrowUp' : 'arrowDown',
                                        text: `${tips.action.toUpperCase()} @ ${entryPrice}`
                                    });

            // candlestickSeries.setMarkers([
            //     ...(candlestickSeries.getMarkers?.() || []),
            //     chartMarkers
            // ]);
            // Apply markers
            candlestickSeries.setMarkers(chartMarkers);
        }



        // BUY / SELL
        if (tipSignals.buy) {
            drawLeftSignal("buy", tipSignals.buy, "BUY", "#26a69a", formattedDate);
        }

        if (tipSignals.sell) {
            drawLeftSignal("sell", tipSignals.sell, "SELL", "#ef5350", formattedDate);
        }

        if (tipSignals.target) {
            drawLeftSignal("target", tipSignals.target, "TARGET", "#4caf50");
        }

        if (tipSignals.sl) {
            drawLeftSignal("sl", tipSignals.sl, "SL", "#ff9800");
        }
    }
    
    console.log("✅ Trading tips applied successfully");
}


function getVisiblePriceScaleRange() {
    const chartHeight = chart.chartElement().clientHeight;

    const highestPrice = candlestickSeries.coordinateToPrice(0);            // top pixel
    const lowestPrice  = candlestickSeries.coordinateToPrice(chartHeight);  // bottom pixel

    return { highestPrice, lowestPrice };
}


function initChart(timeframe = '1m', layout_id, symbol = "",data_from = "") {
    const currentSymbol = localStorage.getItem(getStorageKey('chartSymbol'));
    const isDarkModeCurrently = isDarkMode //|| document.body.classList.contains('dark-mode');
    fetch(`/api/data?&layout_id=${encodeURIComponent(savedLayoutID)}&user_id=${encodeURIComponent(user_id)}`,
        {
            cache: "no-store"
        })
        .then(response => {
            if (!response.ok) {
                throw new Error(`HTTP ${response.status}`);
            }
            return response.json();
        })
        .then(data => {
            showLoading('Loading ' + ' data...');
            console.log("🔥 🔥 🔥 🔥 🔥 🔥 🔥 🔥 ::",data.layout_table)
            console.log("🔥 🔥 🔥 🔥 🔥 🔥 🔥 🔥 ::",data.layout_states)
            console.log("🔥 🔥 🔥 🔥 🔥 🔥 🔥 🔥 ::",data.grid_data)

            const timeframe = data.layout_states[savedGridNo]["timeframe"]; // value in int
            currentTimeframe = rev_timeframe_map[timeframe]; // back to string value

            symbolKey = data.layout_states[savedGridNo]["symbolKey"];
            token = data.layout_states[savedGridNo]["token"];

            const new_candleData = convertTimeframe(data.grid_data[savedGridNo], currentTimeframe);
            allCandlestickData = new_candleData;
            // Limit candle data to prevent rendering issues
            if (allCandlestickData.length > 5000) {
                console.log(`📊 initChart: Trimming candle data from ${allCandlestickData.length} to 5000`);
                allCandlestickData = allCandlestickData.slice(-5000);
            }
            lastBarIndex = allCandlestickData.length;

            if (currentTimeframe === '1m') {
                baseCandles = convertTimeframe(data.candlestick, currentTimeframe);   // or simply data.candlestick
            }

            isChartInitializing = true;
            // 🔸 Stop alert checking first
            stopAlertChecking();
            // ❗ CRITICAL: Before creating new chart, remove old lines
            try {
                removeAllLines(false);      // removes price actionLines & buttons
                removeAllIndicators(false);
                // 🔥 RESET OLD STATE
                trading_tips = {};
                tipSignals = {
                    buy: null,
                    sell: null,
                    target: null,
                    sl: null
                };

                // remove old UI
                const oldContainer = document.getElementById("leftSignalContainer");
                if (oldContainer) oldContainer.remove();
                // 🔥 CLEAR markers when chart reloads
                chartMarkers = [];

                if (candlestickSeries) {
                    try {
                        candlestickSeries.setMarkers([]);
                    } catch (e) {}
                }
            } catch (err) {
                console.warn("removeAllLines failed:", err);
            }

            // Reset memory arrays
            orderButtons.clear();

            // Check if data has volume and open interest
            const hasVolume = allCandlestickData.some(candle => candle.volume !== undefined);
            const hasOpenInterest = allCandlestickData.some(candle => candle.open_interest !== undefined);

            const chartContainer = document.getElementById('chart');
            const wm = updateChartTitle(symbolKey);
            
            if (chart) {
                chartContainer.innerHTML = '';
            }

            const chartTheme = isDarkModeCurrently ? {
                layout: {
                    background: { color: '#121826' },
                    textColor: '#d1d4dc',
                },
                grid: {
                    vertLines: { color: '#2d3241' },
                    horzLines: { color: '#2d3241' },
                },
                crosshair: {
                    color: '#7c7fff',
                },
                rightPriceScale: {
                    borderColor: '#2d3241',
                    textColor: '#a0a3b1',
                },
                timeScale: {
                    borderColor: '#2d3241',
                    textColor: '#a0a3b1',
                },
            } : {
                layout: {
                    background: { color: '#ffffff' },
                    textColor: '#131722',
                },
                grid: {
                    vertLines: { color: '#f0f3fa' },
                    horzLines: { color: '#f0f3fa' },
                },
                crosshair: {
                    color: '#2962FF',
                },
                rightPriceScale: {
                    borderColor: '#e0e3eb',
                    textColor: '#787B86',
                },
                timeScale: {
                    borderColor: '#e0e3eb',
                    textColor: '#787B86',
                },
            };    
            chart = LightweightCharts.createChart(chartContainer, {
                width: chartContainer.offsetWidth,
                height: chartContainer.clientHeight || Math.max(window.innerHeight - chartContainer.getBoundingClientRect().top - 20, 400),
                layout: chartTheme.layout,
                grid: chartTheme.grid,
                crosshair: {
                    mode: LightweightCharts.CrosshairMode.Normal,
                    color: chartTheme.crosshair.color,
                },
                rightPriceScale: {
                    borderColor: chartTheme.rightPriceScale.borderColor,
                    textColor: chartTheme.rightPriceScale.textColor,
                },
                //=======================================================================================
                leftPriceScale: {
                    visible: true,
                    borderColor: chartTheme.rightPriceScale.borderColor,
                    textColor: chartTheme.rightPriceScale.textColor,
                    scaleMargins: {
                        top: 0.85,
                        bottom: 0,
                    },
                    // Add these for better RSI display
                    mode: LightweightCharts.PriceScaleMode.Normal,
                    autoScale: true,
                    invertScale: false,
                    alignLabels: true,
                },
                //======================================================================================
                timeScale: {
                    borderColor: chartTheme.timeScale.borderColor,
                    textColor: chartTheme.timeScale.textColor,
                    timeVisible: true,
                    secondsVisible: false,
                    barSpacing: timeframe === '1wk' || timeframe === '1d' ? 10 : 5,
                },

                // Add watermark here:
                watermark: {
                    visible: true,
                    fontSize: getWatermarkFontSize(wm),
                    horzAlign: 'center',
                    vertAlign: 'center',
                    color: isDarkModeCurrently ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.1)',
                    text: wm,
                },

            });

            // Create the candlestick series
            candlestickSeries = chart.addCandlestickSeries({
                upColor: '#26a69a',
                downColor: '#ef5350',
                borderVisible: false,
                wickUpColor: '#26a69a',
                wickDownColor: '#ef5350',
            });

            candlestickSeries.setData(allCandlestickData);

            if (isDarkModeCurrently) {                        
                candlestickSeries.applyOptions({
                    wickUpColor: '#26a69a',
                    wickDownColor: '#ef5350',
                    borderUpColor: '#26a69a',
                    borderDownColor: '#ef5350',
                    upColor: '#26a69a',
                    downColor: '#ef5350',
                });
            }

            // ================================
            // Restore state from initial_data
            // ================================
            console.log("checking ⚠️• ⚠️• ⚠️• ⚠️• ⚠️• ⚠️• ⚠️• ⚠️• ⚠️• ⚠️• ",data.initial_data)
            if (data.layout_states[savedGridNo]) {
                const initData          = data.layout_states[savedGridNo];
                const simple_lines      = (typeof initData.simple_lines === "string") ? JSON.parse(initData.simple_lines) : initData.simple_lines;
                const action_lines      = (typeof initData.action_lines === "string") ? JSON.parse(initData.action_lines) : initData.action_lines;
                const indicators_line   = (typeof initData.indicators === "string") ? JSON.parse(initData.indicators) : initData.indicators;
                const lots_lines        = (typeof initData.lots === "string") ? JSON.parse(initData.lots) : initData.lots;                
                const range_lines       = (typeof initData.range_lines === "string") ? JSON.parse(initData.range_lines) : initData.range_lines;
                // CREATE COLLECT TREND_LINES AND ADD DRAW ON CHART FUNCTION
                trading_tips            = (typeof initData.trading_tips === "string") ? JSON.parse(initData.trading_tips) : initData.trading_tips;
                lot_size                = (typeof initData.lot_size === "string") ? JSON.parse(initData.lot_size) : initData.lot_size;
                saveTradingTips();
                saveLotSize();
                ranges = range_lines; // ranges is global and range_lines scope is local

                // if TradingTips having range than ranges will update and saveRangesToStorage() will work fine
                // updatingTradingTipsRangeToRanges();
                
                saveRangesToStorage();

                // drawing range first to keep range line z axis below action_lines
                window.addEventListener('resize', () => {
                    Object.entries(ranges).forEach(([id, range]) => {
                        const runtime = rangesRuntime[id];
                    });
                });

                // Initialize overlays for restored ranges
                requestAnimationFrame(() => {
                    Object.entries(ranges).forEach(([id, range]) => {
                        const runtime = rangesRuntime[id];
                    });
                });

                // loadRangesFromStorage();
                //restoreLinesOnChart();
                
                Object.entries(ranges).forEach(([id, range]) => {
                    // addRangeLine(bottomPrice, topPrice, id=null, alert=false, hidden = false) {
                    addRangeLine(range.bottomPrice, range.topPrice, id, range.alert, range.lock, range.hidden);
                });

                Object.keys(action_lines).forEach( key => {
                    // console.log(" checking ⚠️• ⚠️• ⚠️• ⚠️• ⚠️• ⚠️• ⚠️• ⚠️• ⚠️• ⚠️• ",key);
                    // console.log(" found ⚠️• ⚠️• ⚠️• ⚠️• ⚠️• ⚠️• ⚠️• ⚠️• ⚠️• ⚠️• ",action_lines[key]);
                    if (action_lines[key]) {
                        // console.log(" found ⚠️• ⚠️• ⚠️• ⚠️• ⚠️• ⚠️• ⚠️• ⚠️• ⚠️• ⚠️• ");
                        const price = action_lines[key]["price"];
                        const alert = action_lines[key]["alert"];
                        const lock = action_lines[key]["lock"];
                        const hidden = action_lines[key]["hidden"];
                        const lots = action_lines[key]["lots"];
                        addChartLine(key, price, alert, lock, hidden, lots, lot_size);

                        createPriceLineFromServer(key, key,  price, alert, lock, hidden, lots,false);

                    }                    
                });

                Object.keys(simple_lines).forEach( key => {
                    // console.log(" checking ⚠️• ⚠️• ⚠️• ⚠️• ⚠️• ⚠️• ⚠️• ⚠️• ⚠️• ⚠️• ",key);
                    // console.log(" found ⚠️• ⚠️• ⚠️• ⚠️• ⚠️• ⚠️• ⚠️• ⚠️• ⚠️• ⚠️• ",simple_lines[key]);
                    if (simple_lines[key]) {
                        // console.log(" found ⚠️• ⚠️• ⚠️• ⚠️• ⚠️• ⚠️• ⚠️• ⚠️• ⚠️• ⚠️• ");
                        const price = simple_lines[key]["price"];
                        const alert = simple_lines[key]["alert"];
                        const lock = simple_lines[key]["lock"];
                        const hidden = simple_lines[key]["hidden"];
                        const lots = simple_lines[key]["lots"];
                        //REPLACE addChartLine(key, price, alert, lock, hidden); WITH NEW FUNCTION

                        //REPLACE createPriceLineFromServer(key, key,  price, alert, lock, hidden,false); WITH NEW FUNCTION

                    }                    
                });

                applyTradingTipsToChart();

                Object.entries(indicators_line).forEach(([key,value])=> {
                    console.log(`📈 Adding indicator: ${key}`, value);
                    if(key === "ema" && Array.isArray(value)){
                        value.forEach((cfg, index) => {
                            const period = Number(cfg.period);
                            const ts = cfg.timeframe == null ? null : Number(cfg.timeframe);
                            const color = cfg.color;
                            const alert = cfg.alert ;
                            const hidden = cfg.hidden;
                            addEMAIndicator(key, alert, hidden, period, color, ts, index);
                        });
                    } else if (key.startsWith("ema") && typeof value === "object" && value !== null && !Array.isArray(value)) {
                        console.log("Dictionary/Object", key, value);
                        const period = Number(value?.period) || Number(key?.split('_')[1]);
                        const ts = value.timeframe == null ? null : Number(value.timeframe);
                        const color = value?.color ?? getIndicatorColorMap(key); 
                        const alert = value?.alert ?? false ;
                        const hidden = value?.hidden ?? false;
                        addEMAIndicator(key, alert, hidden, period, color, ts);
                        // function activateIndicatorAlert(key, alertKey,index,period,timeframe,condition, offset, source, once, trigger_mode, msg, expires_on)

                    } else if(key==="vwap") {
                        const final_color = isDarkMode?  '#FFFFFF' :'#000000' ;
                        const alert = value.alert ;
                        const hidden = value.hidden;
                        addVWAPIndicator(alert, hidden, final_color);
                    } else if(key==="dvwap") {
                        const final_color = isDarkMode?  '#FFFFFF' :'#000000' ;
                        const alert = value.alert ;
                        const hidden = value.hidden;
                        addDVWAPIndicator(alert, hidden, final_color);
                    }
                });
            }
            console.log("checking ⚠️• ⚠️• ✅✅✅✅ ",actionLines)

            //=======================================================================
            // Only create open interest series if data has open interest

            // Only create open interest series if data has open interest
            if (hasOpenInterest) {
                // ✅ Create OPEN INTEREST bars
                openInterestSeries = chart.addHistogramSeries({
                    color: isDarkModeCurrently ?  'rgba(255, 255, 255, 0.6)' :'rgba(0, 0, 0, 0.6)'  ,
                    priceFormat: { 
                        type: 'volume',
                        precision: 0,
                        minMove: 1,
                    },
                    priceScaleId: 'left',
                    scaleMargins: { 
                        top: 0.85, 
                        bottom: 0 
                    },
                    visible: openInterestVisible,
                    title: 'OI',
                });
                
                // Prepare open interest data
                allOpenInterestData = allCandlestickData.map(candle => ({
                    time: candle.time,
                    value: candle.open_interest || 0,
                    color: isDarkModeCurrently ? 'rgba(255, 255, 255, 0.6)' : 'rgba(0, 0, 0, 0.6)'
                }));
                
                console.log('Open Interest data sample:', allOpenInterestData.slice(0, 3));
                openInterestSeries.setData(allOpenInterestData);
                
                // Make sure OI series is properly configured
                openInterestSeries.applyOptions({
                    priceLineVisible: false,
                    lastValueVisible: false,
                });
            }
            // Only create volume series if data has volume
            if (hasVolume) {
                // ✅ Create VOLUME bars (60% opacity, red/green based on candle)
                volumeSeries = chart.addHistogramSeries({
                    color: '#26a69a', // Default color
                    priceFormat: { 
                        type: 'volume',
                        precision: 0,
                        minMove: 1,
                    },
                    priceScaleId: 'left',
                    scaleMargins: { 
                        top: 0.85, 
                        bottom: 0 
                    },
                    visible: volumeVisible,
                    title: 'Volume',
                });
                
                // Prepare volume data with 60% opacity colors
                allVolumeData = allCandlestickData.map(candle => ({
                    time: candle.time,
                    value: candle.volume || 0,
                    color: candle.close >= candle.open ? 
                        'rgba(38, 166, 154, 0.6)' : // Green with 60% opacity
                        'rgba(239, 83, 80, 0.6)'    // Red with 60% opacity
                }));
                
                console.log('Volume data sample:', allVolumeData.slice(0, 3));
                volumeSeries.setData(allVolumeData);

                console.log(
                    "INIT VOLUME DATA:",
                    allVolumeData.length
                );

                console.log(
                    "INIT OI DATA:",
                    allOpenInterestData.length
                );
                
                // Make sure volume series is properly configured
                volumeSeries.applyOptions({
                    priceLineVisible: false,
                    lastValueVisible: false,
                });
            }
            console.log('Chart Data Sample:', allCandlestickData.slice(0, 3));
            console.log('Has volume?', allCandlestickData.some(c => c.volume));
            console.log('Has open_interest?', allCandlestickData.some(c => c.open_interest));

            const offsetMap = {
                "1m": 90,
                "3m": 30,
                "5m": 18,
                "10m": 9,
                "15m": 6,
                "1h": 2,
                "1d": 1,
                "1wk": 1
            };

            chart.timeScale().applyOptions({
                rightOffset: offsetMap[currentTimeframe] ?? 0,
                //leftOffset: 12,
                fixRightEdge: false,
                rightBarStaysOnScroll: false
            });

            chart.timeScale().subscribeVisibleLogicalRangeChange(range => {
                updateLeftSignals();
                if (!range) return;

                // const extraSpace = Math.max(12, range.to - lastBarIndex + 5);

                // chart.timeScale().applyOptions({
                //     rightOffset: extraSpace
                // });
            });


            updateCurrentPrice();
            updateTimeframeInfo(timeframe);

            chart.subscribeCrosshairMove((param) => {
                // param.point
                // param.seriesPrices
                // param.time
                if (!param) return;

                if (param.point) {

                    const price = candlestickSeries.coordinateToPrice(param.point.y) ;

                    // GETTING PRICE RANGE
                    // console.log(getVisiblePriceScaleRange());
                    // console.log('Price at cursor:', price);


                    const newX = param.point.x;
                    // const timeScale = chart.getTimeScale();
                    // const height = chart.height();
                    // console.log('newX at cursor:', newX);
                    // console.log('timeScale at cursor:', timeScale);
                    // console.log('height at cursor:', height);



                    handleCrosshairMove(param, price); // if (!tooltipEnabled) return;

                    // Show price indicator during LIVE mode
                    if (!tooltipEnabled) {
                        showPriceIndicator(param.point.x, param.point.y, param);
                    }
                }
                updateLeftSignals();
            });

            chart.subscribeClick((param) => {
                if (rangeMode && param.time && param.point) {
                    handleRangeClick(param);
                }

                if (isLiveMode && activeLiveLine &&
                    param && param.point &&
                    param.seriesData && param.seriesData.size > 0) {

                        const candleData = param.seriesData.get(candlestickSeries);
                        const price = candlestickSeries.coordinateToPrice(param.point.y) ;
                        if (candleData) {
                            updateLineToPrice(price.toFixed(1));
                        }
                }
            });


            const replayStartBtn =
                document.getElementById(
                    "replay-start-btn"
                );

            if (replayStartBtn) {

                replayStartBtn.onclick =
                    toggleReplayPlayPause;
            }

            // sync UI initially
            updateReplayPlayButton();

            // =====================================
            // REPLAY BUTTON EVENTS
            // =====================================

            const increaseBtn =
                document.getElementById(
                    "replay-increase-speed-btn"
                );

            const reduceBtn =
                document.getElementById(
                    "replay-reduce-speed-btn"
                );

            if (increaseBtn) {

                increaseBtn.onclick =
                    increaseReplaySpeed;
            }

            if (reduceBtn) {

                reduceBtn.onclick =
                    reduceReplaySpeed;
            }

            // initial UI sync
            updateReplaySpeedUI();



            // Setup mouse event listeners for LIVE mode
            setupLiveModeListeners();


            // Auto-resize chart to fill available space
            function resizeChartToFit() {
                if (!chart || !chartContainer) return;
                const w = chartContainer.offsetWidth;
                const h = chartContainer.clientHeight || Math.max(window.innerHeight - chartContainer.getBoundingClientRect().top - 20, 400);
                chart.resize(w, h);
            }

            // Disconnect previous observer to prevent leaks on re-init
            if (window.__chartResizeObserver) {
                window.__chartResizeObserver.disconnect();
            }

            // Observe container size changes for dynamic resize
            if (window.ResizeObserver) {
                window.__chartResizeObserver = new ResizeObserver(function() {
                    resizeChartToFit();
                    debouncedUpdateOverlays();
                    updateLeftSignals();
                });
                window.__chartResizeObserver.observe(chartContainer);
            } else {
                // Fallback for browsers without ResizeObserver
                window.addEventListener('resize', function onWinResize() {
                    resizeChartToFit();
                    debouncedUpdateOverlays();
                    updateLeftSignals();
                });
            }



            chart.timeScale().fitContent();

            // ── Vertical line: re-sync after chart reload ─────────────────
            // If V-Line was already ON (e.g. after timeframe change), keep it
            // visible and re-subscribe to the new timeScale instance.
            // Keep vertical line after timeframe reload
            if (vlineEnabled && vlineTime) {
                addVerticalLineAtLastCandle(vlineTime);
            }
            // ─────────────────────────────────────────────────────────────

            // Subscribe to visible time range changes
            chart.timeScale().subscribeVisibleTimeRangeChange(() => {
                debouncedUpdateOverlays();
            });

            chart.subscribeCrosshairMove(() => {
                debouncedUpdateOverlays();
                updateLeftSignals();
            });

            chart.subscribeDblClick((param) => {

                if (!vlineEnabled) return;

                if (!param || !param.time) return;

                vlineTime = param.time;

                addVerticalLineAtLastCandle(vlineTime, true);
            });

            // Also update overlays when zooming/resizing
            let lastOverlayUpdate = 0;

            

            createVolumePanelToggle();
            //loadLinesFromStorage();  // NOT NEEDED as above line if (data.initial_data) {; already draw action_lines
            //🔄🔄🔄🔄🔄🔄🔄🔄🔄🔄🔄🔄🔄🔄🔄🔄🔄🔄🔄🔄loadChartStateWithLines()
            // loadLinesFromStorage();
            

            //the initOrderPanel also creating Trading line panel
            initOrderPanel();
            //updateOrderPanel();

            // // Initialize indicators panel
            // updateIndicatorsPanel();
            
            updateTimeframeButtons(currentTimeframe);
            hideLoading();
            isChartInitializing = false;
        })
        
        .catch(error => {
            console.error('Error loading chart data:', error);
            document.getElementById('currentPrice').textContent = 'Error loading data';
            hideLoading();
            isChartInitializing = false;

            // ✅ Clean up temp storage after chart is fully loaded
            cleanupTempStorage();
        });

}

function showLoading(message) {
    const loadingOverlay = document.getElementById('loadingOverlay');
    const loadingText = document.getElementById('loadingText');
    loadingText.textContent = message;
    loadingOverlay.style.display = 'block';
}

function hideLoading() {
    const loadingOverlay = document.getElementById('loadingOverlay');
    loadingOverlay.style.display = 'none';
}


// =============================================
// LINE & STATE STORAGE FUNCTIONS
// =============================================


function deepMerge(target, source) {
    for (const key in source) {
        if (
            source[key] &&
            typeof source[key] === 'object' &&
            !Array.isArray(source[key])
        ) {
            if (!target[key] || typeof target[key] !== 'object') {
                target[key] = {};
            }
            deepMerge(target[key], source[key]);
        } else {
            target[key] = source[key];
        }
    }
    return target;
}


function normalize_dict(dict) {
    if (dict == null) {
        return {};
    }

    if (typeof dict === "string") {
        try {
            return JSON.parse(dict);
        } catch (e) {
            console.error("alert_lines parse error:", e);
            return {};
        }
    }

    // If already an object, return as-is
    return dict;
}



// Add this helper function
function waitForChartReady(callback, maxRetries = 10, interval = 100) {
    let retries = 0;
    
    function check() {
        if (chart && candlestickSeries) {
            callback();
        } else if (retries < maxRetries) {
            retries++;
            setTimeout(check, interval);
        } else {
            console.error('❌ Chart not ready after maximum retries');
            if (callback) callback(); // Still try to execute callback
        }
    }
    
    check();
}


       


async function getDataFmDB(msg) {
    // already done before calling this function
    //saveTime = initializeSavedLayoutID();

    // Adding current timeframe to reconstruct data accordingly
    msg.currentTimeframe = currentTimeframe;
    fetch("/api/instruction", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(msg)
    })
    .then(response => response.text())      // ⬅ read as text first
    .then(text => {
        //console.log("Raw Flask Response:", text);

        let result;
        try {
            result = JSON.parse(text);      // ⬅ safely convert to JSON
        } catch (e) {
            console.error("❌ Flask did NOT return JSON! Error:", e);
            return;                         // stop execution
        }

        // Now JSON is safe
        //console.log("📡 Flask Ack:", result);

        if (result.status === 'success') {
            //console.log("result==>>>> ", result);
            switch (result.action_type) {
                case 'SYMBOLKEY_CHANGE':
                case 'UPDATE_WEB_CHART':
                    // 🔥 NEW: Clear floating order panel when loading new chart
                    if (allVolumeData.length === 0) {
                        console.trace("allVolumeData became empty");
                    }

                    if (allOpenInterestData.length === 0) {
                        console.trace("allOpenInterestData became empty");
                    }
                    
                    currentTimeframe = loadTimeframePreference();
                    const wm = updateChartTitle(symbolKey)
                    // Also update watermark if needed
                    updateChartWatermark(wm);
                    //clearFloatingOrderPanel();
                    hideOrderPanel();

                    console.log("🔄🔄🔄🔄🔄🔄🔄🔄🔄🔄🔄🔄🔄🔄🔄🔄🔄🔄🔄🔄🔄 Updated symbolKey = ", symbolKey);

                    // Load chart state for new symbol
                    loadLinesFromStorage();
                    //🔄🔄🔄🔄🔄🔄🔄🔄🔄🔄🔄🔄🔄🔄🔄🔄🔄🔄🔄🔄loadChartStateWithLines();
                    //if (savedState) {
                        //console.log('📂 Loading saved state for new symbol:', symbolKey);
                        // State will be applied after chart is reinitialized
                    //}
                    // ✅ Load saved timeframe for the new symbol
                    updateTimeframeButtons(currentTimeframe);

                    allCandlestickData = result.data;

                    // ✅ FIX: Add null check before setData
                    if (candlestickSeries) {
                        candlestickSeries.setData(result.data);
                        if (allCandlestickData.length > 0) {
                            lastCandleTime = allCandlestickData[allCandlestickData.length - 1].time;
                            console.log("Initial last candle time:", lastCandleTime);
                        }
                    } else {
                        console.error('❌ candlestickSeries is null! Chart not initialized?');
                    }

                    //console.log("🔄 UpdateCurrentPrice: last candle = ", allCandlestickData[allCandlestickData.length - 1]);
                

                    // 🔥 FIX: Update the price box IMMEDIATELY
                    updateCurrentPrice();
                    updateTimeframeInfo(currentTimeframe);

                    // ✅ NEW: Save symbol to localStorage
                    localStorage.setItem('chartSymbol', symbolKey);
                    updateOrderPanel();

                    // hide downloading
                    // ✅ Stop refresh timeout
                    if (window.refreshTimeout) {
                        clearTimeout(window.refreshTimeout);
                    }

                    // ✅ Reset refresh button
                    const refreshBtn = document.getElementById('refreshBtn');
                    if (refreshBtn) {
                        refreshBtn.innerHTML = '🔄';
                        refreshBtn.disabled = false;
                    }

                    // ✅ Hide loading overlay
                    hideLoading();
                    
                    break;

                case "LIVE_TICK":{
                    console.log("live_tick:", msg);
                    //return;

                    const price = Number(msg.price);
                    const volume = Number(msg.volume) || 0;
                    const open_interest = Number(msg.open_interest) || 0;
                    const tickTime = Number(msg.time);

                    // Validate tickTime
                    if (!Number.isFinite(tickTime)) {
                        console.error("❌ Invalid tickTime:", tickTime);
                        return;
                    }

                    // Dynamic timeframe
                    const tfSeconds = timeframeToSeconds(currentTimeframe);

                    if (!tfSeconds || isNaN(tfSeconds)) {
                        console.error("❌ INVALID TF:", currentTimeframe, tfSeconds);
                        return;
                    }

                    // Bucket timestamp (VERY IMPORTANT)
                    const bucketTime = tickTime - (tickTime % tfSeconds);

                    // ---- FIRST TICK: INITIALIZE CANDLE ----
                    if (!allCandlestickData || allCandlestickData.length === 0) {

                        const candle = {
                            time: bucketTime,
                            open: price,
                            high: price,
                            low: price,
                            close: price,
                            volume: volume,
                            open_interest: open_interest
                        };

                        allCandlestickData = [candle];

                        if (candlestickSeries) candlestickSeries.setData(allCandlestickData);
                        if (allCandlestickData.length > 0) {
                            lastCandleTime = allCandlestickData[allCandlestickData.length - 1].time;
                            console.log(">>>>>>>>>>>>>>>>>>>>>>>Initial last candle time:", lastCandleTime);
                            console.log(">>>>>>>>>>>>>>>>>>>>>>>Initial last bucketTime:", bucketTime);
                        }

                        // Volume
                        const volItem = {
                            time: bucketTime,
                            value: volume,
                            color: 'rgba(38, 166, 154, 0.9)'
                        };
                        allVolumeData = [volItem];
                        if (volumeSeries) volumeSeries.setData(allVolumeData);

                        // Open Interest
                        const oiItem = {
                            time: bucketTime,
                            value: open_interest,
                            color: isDarkMode ? 'rgba(255,255,255,0.3)' : 'rgba(0,0,0,0.3)'
                        };
                        allOpenInterestData = [oiItem];
                        if (openInterestSeries) openInterestSeries.setData(allOpenInterestData);
                        updateCurrentPrice();
                        return;
                    }

                    // -----------------------------------------------------
                    //        EXISTING CANDLES PRESENT — PROCESS TICK
                    // -----------------------------------------------------
                    let last = allCandlestickData[allCandlestickData.length - 1];

                    // ----- NEW MINUTE / NEW BUCKET → CREATE NEW CANDLE -----
                    if (last.time !== bucketTime) {

                        const newCandle = {
                            time: bucketTime,
                            open: price,
                            high: price,
                            low: price,
                            close: price,
                            volume: volume,
                            open_interest: open_interest
                        };

                        // Add new candle
                        allCandlestickData.push(newCandle);
                        if (allCandlestickData.length > 0) {
                            lastCandleTime = allCandlestickData[allCandlestickData.length - 1].time;
                            console.log("1. UPDATE CANDLE:", newCandle);
                            console.log("1. TYPE OF TIME:", typeof newCandle.time);
                            console.log(">>>>>>>>>newCandle>>>>>>>>>Initial last candle last.time:", last.time);
                            console.log(">>>>>>>>newCandle>222>>>>>>>>>Initial last bucketTime:", bucketTime);
                        }

                        // Trim candle history
                        if (allCandlestickData.length > 5000)
                            allCandlestickData = allCandlestickData.slice(-5000);

                        // ---- New Volume Bar ----
                        const volItem = {
                            time: bucketTime,
                            value: volume,  // start new minute with this tick's volume
                            color: price >= newCandle.open
                                ? 'rgba(38, 166, 154, 0.6)'
                                : 'rgba(239, 83, 80, 0.6)'
                        };

                        allVolumeData.push(volItem);

                        if (allVolumeData.length > 5000)
                            allVolumeData = allVolumeData.slice(-5000);

                        console.log("volumeSeries:::::",volumeSeries[-1]);
                        console.log("1v. UPDATE CANDLE:", volItem);
                        console.log(
                            "last time vs new time::::::",
                            volumeSeries,
                            allVolumeData[allVolumeData.length - 1],
                            volItem.time
                        );
                        if (volumeSeries !== undefined && volumeSeries !== null) volumeSeries.update(volItem);

                        // ---- New Open Interest bar ----
                        const oiItem = {
                            time: bucketTime,
                            value: open_interest,
                            color: isDarkMode ? 'rgba(255,255,255,0.6)' : 'rgba(0,0,0,0.6)'
                        };

                        allOpenInterestData.push(oiItem);

                        if (allOpenInterestData.length > 5000)
                            allOpenInterestData = allOpenInterestData.slice(-5000);

                        if (openInterestSeries) openInterestSeries.update(oiItem);

                        // ---- Update candle series ----

                        if (candlestickSeries) candlestickSeries.update(newCandle);
                        updateIndicators();
                        return; // 🔥 IMPORTANT — do NOT run existing-candle logic
                    }

                    // -----------------------------------------------------
                    //      SAME BUCKET → UPDATE EXISTING CANDLE
                    // -----------------------------------------------------

                    last.high = Math.max(last.high, price);
                    last.low = Math.min(last.low, price);
                    last.close = price;
                    last.volume += volume;
                    last.open_interest = open_interest;

                    // Update candlestick
                    // console.log("2. UPDATE CANDLE:", last);
                    // console.log("2. TYPE OF TIME:", typeof last.time);

                    if (candlestickSeries) candlestickSeries.update(last);

                    // console.log("allVolumeData.length =", allVolumeData?.length);
                    // console.log("allOpenInterestData.length =", allOpenInterestData?.length);

                    // ---- Update volume for THIS candle ----
                    let lastVol = allVolumeData[allVolumeData.length - 1];
                    // console.log("updated lastVol::::::::",lastVol)
                    lastVol.value += volume;  // accumulate for current minute

                    // if (!volumeSeries || !openInterestSeries) {
                    //     addOIVolumeData();  // Create the series first
                    // }
                    // ---- Update OI for this candle ----

                    let lastOI = allOpenInterestData[allOpenInterestData.length - 1];
                    // console.log("updated lastOI::::::::",lastOI)
                    lastOI.value = open_interest;                    

                    // Update OI
                    const oiUpdate = {
                        time: last.time,
                        value: lastOI.value,
                        color: isDarkMode ? 'rgba(255,255,255,0.6)' : 'rgba(0,0,0,0.6)'
                    };
                    if (openInterestSeries) openInterestSeries.update(oiUpdate);

                    // Update volume
                    const volUpdate = {
                        time: last.time,
                        value: lastVol.value,
                        color: price >= last.open
                            ? 'rgba(38, 166, 154, 0.6)'
                            : 'rgba(239, 83, 80, 0.6)'
                    };
                    if (volumeSeries) volumeSeries.update(volUpdate);                    
                    updateCurrentPrice();
                    return;
                }

                    //========================================================

                    // 🟩 SAME MINUTE → UPDATE CURRENT CANDLE
                    last.time = msg.time;
                    last.close = msg.price;
                    last.high = Math.max(last.high, msg.price);
                    last.low = Math.min(last.low, msg.price);
                    last.volume = (last.volume || 0) + volume; // ✅ FIX: Accumulate volume
                    last.open_interest = msg.open_interest;    // ✅ FIX: Update open interest
                    console.log("olld data",candlestickSeries,last)

                    
                    if (candlestickSeries) {
                        console.log("3. UPDATE CANDLE:", last);
                        console.log("3. TYPE OF TIME:", typeof last.time);                   
                        candlestickSeries.update(last);
                    }
                
                    // ✅ NEW: Update volume series for current candle

                    if (volumeSeries && allVolumeData.length > 0) {
                        const lastVolume = allVolumeData[allVolumeData.length - 1];
                        lastVolume.value = last.volume;
                        lastVolume.color = last.close >= last.open ? 
                            'rgba(38, 166, 154, 0.6)' : // Green for up candle
                            'rgba(239, 83, 80, 0.6)';   // Red for down candle
                        volumeSeries.update(lastVolume);
                    }
                    
                    // ✅ NEW: Update open interest series for current candle
                    if (openInterestSeries && allOpenInterestData.length > 0) {
                        const lastOI = allOpenInterestData[allOpenInterestData.length - 1];
                        lastOI.value = last.open_interest;
                        openInterestSeries.update(lastOI);
                    }

                    // ✅ ADD THIS LINE to update the price display:
                    updateCurrentPrice();
            }
        }
    })
    .catch(err => {
        console.error("❌ Network/Server Error:", err);
    });            
}



// Show notification from Tkinter/WebSocket
function showTkinterNotification(message, type = 'info', duration = 5000) {
    // Add to queue
    notificationQueue.push({ message, type, duration });
    
    // Process queue
    processNotificationQueue();
}

// Process notification queue
function processNotificationQueue() {
    if (isNotificationShowing || notificationQueue.length === 0) return;
    
    isNotificationShowing = true;
    const { message, type, duration } = notificationQueue.shift();
    
    // Create notification element
    const notification = document.createElement('div');
    notification.className = `order-notification ${type}`;
    
    // Set icon based on type
    let icon = '💡';
    if (type === 'success') icon = '✅';
    else if (type === 'error') icon = '❌';
    else if (type === 'warning') icon = '⚠️';
    else if (type === 'info') icon = 'ℹ️';
    
    notification.innerHTML = `
        <span class="notification-icon">${icon}</span>
        <span class="notification-content">${message}</span>
        <button class="notification-close" onclick="this.parentElement.remove(); checkNextNotification();">✕</button>
    `;
    
    document.body.appendChild(notification);
    
    // Auto-remove after duration
    setTimeout(() => {
        if (notification.parentElement) {
            notification.style.animation = 'slideOutRight 0.3s ease';
            setTimeout(() => {
                if (notification.parentElement) {
                    notification.remove();
                }
                checkNextNotification();
            }, 300);
        }
    }, duration);
}

// Check for next notification
function checkNextNotification() {
    isNotificationShowing = false;
    setTimeout(processNotificationQueue, 500); // Small delay between notifications
}

// Range Box btn Start event generate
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

// Range Box btn Start event generate using function
function handleRangeClick(param) {
    console.log(`📍 Range start set`);
    const price = param.seriesData.get(candlestickSeries).high;
    const priceLow = param.seriesData.get(candlestickSeries).low;
    if (!price) return;
    if (!priceLow) return;

    // First click: store starting price
    if (!rangeFirstPrice) {
        rangeFirstPrice = price.toFixed(1);
        console.log(`📍 Range start set at ₹${price}`);
        showTkinterNotification(
            `Range start: ₹${price.toFixed(1)}. Click again to set end.`,
            'info',
            2000
        );
        return;
    }

    // Second click: create range
    const bottomPrice = Math.min(rangeFirstPrice, priceLow);
    const topPrice = Math.max(rangeFirstPrice, priceLow);

    // Reset start state
    rangeFirstPrice = null;
    rangeMode = false;

    // Deactivate range button (restore original behavior)
    const rangeBtn = document.getElementById('rangeBtn');
    if (rangeBtn) {
        rangeBtn.classList.remove('active');
    }

    console.log(`📦 Creating range: ₹${bottomPrice} → ₹${topPrice}`);
    // Create range using new structure
    addRangeLine(bottomPrice, topPrice);    
}

function addRangeLine(bottomPrice, topPrice, id=null, alert=false, lock=false, hidden = false) {
    if (!chart || !allCandlestickData) return null;
    if (bottomPrice == null || topPrice == null) return null;

    const rangeId = id || `range_${Date.now()}`;  // range_1719895423123

    let wsMessage = null;

    // load or update ranges from local storage;
    loadRangesFromStorage();

    // remove if rangeId in ranges or rangesRuntime
    if (Object.keys(ranges).includes(rangeId)) {
        delete ranges[rangeId];
        wsMessage = "PRICE_UPDATED"
    }

    if (Object.keys(rangesRuntime).includes(rangeId)) {
        delete rangesRuntime[rangeId];
        wsMessage = "PRICE_UPDATED"
    }

    if (!wsMessage) {
        wsMessage = "RANGE_LINE_ADDED"
    }

    // Create top and bottom line series
    const bLine = {
        price:bottomPrice,
        color: '#9c27b0',
        lineWidth: 2,
        lineStyle: LightweightCharts.LineStyle.Dashed,
        axisLabelVisible: false,
        priceLineVisible: false,
        visible: false,
        title: "",
    };

    const tLine = {
        price:topPrice,
        color: '#9c27b0',
        lineWidth: 2,
        lineStyle: LightweightCharts.LineStyle.Dashed,
        axisLabelVisible: false,
        priceLineVisible: false,
        title: "",
    };

    

    // Store chart object separately
    if (!rangesRuntime) {
        rangesRuntime = {};
    }

    if (!hidden) {
        // Creating range line objects
        const bottom_lineObject = candlestickSeries.createPriceLine(bLine);
        const top_lineObject = candlestickSeries.createPriceLine(tLine);

        // Store runtime chart object
        rangesRuntime[rangeId] = {
            top: top_lineObject,
            bottom: bottom_lineObject
        };
    }
    

    // Store persistent data
    ranges[rangeId] = {
        topPrice: topPrice,
        bottomPrice: bottomPrice,
        alert: alert,
        lock: lock,
        hidden: hidden,
    };

    // Send WebSocket message
    if (wsMessage == "RANGE_LINE_ADDED") {
        sendWS({
            action_type: "RANGE_LINE_ADDED",
            chart_object: "range_lines",                        // "action_lines", "simple_lines", "trend_lines", "indicators"
            object_id: rangeId,
            value    : {
                topPrice: topPrice,
                bottomPrice: bottomPrice,
                alert: alert,
                lock: lock,
                hidden: false,
            }
        });

    } else {
        sendWS({
            action_type : "PRICE_UPDATED",
            chart_object: "range_lines",
            object_id   : rangeId,
            data_field  : "topPrice",
            topPrice    : topPrice
        });
        sendWS({
            action_type : "PRICE_UPDATED",
            chart_object: "range_lines",
            object_id   : rangeId,
            data_field  : "bottomPrice",
            bottomPrice : bottomPrice
        });
    }
    

    // Save and update UI
    saveRangesToStorage();
    updateLinesPanel();
    console.log("✅ Range added:::::::::",ranges);
    return;
}


function saveRangesToStorage() {
    const key = getStorageKey("ranges");
    localStorage.setItem(key, JSON.stringify(ranges));
    console.log("💾 Saved ranges:", ranges);
}

function loadRangesFromStorage() {
    const key = getStorageKey("ranges");
    const saved = localStorage.getItem(key);
    if (!saved) return;
    try {
        ranges = JSON.parse(saved);
        console.log("📂=============================Loaded ranges:", ranges);
    } catch (e) {
        console.error("❌ Error loading ranges:", e);
    }
}


// Add function for range line deletion
function sendRangeLineDeleted(range_id, topPrice, bottomPrice) {
    const payload = {
        action_type: "RANGE_LINE_DELETED",
        chart_object: "range_lines",                        // "action_lines", "simple_lines", "trend_lines", "indicators"
        object_id: range_id,
    };
    
    console.log('📤 Sending RANGE_LINE_DELETED:', payload);
    sendWS(payload);
}

function updateRangePrice(range_id, part, newPrice) {
    if (!ranges[range_id] || !rangesRuntime[range_id]) return;

    if (ranges && ranges[range_id].lock) {
        showLiveInstruction(
            '🔒 Unlock the line before enabling',
            5000
        );
        return;
    }

    const runtime = rangesRuntime[range_id];
    const range   = ranges[range_id]

    if (part === "top") {
        range.topPrice = newPrice;
        runtime.top.applyOptions({ price: newPrice });
    }
    if (part === "bottom") {
        range.bottomPrice = newPrice;
        runtime.bottom.applyOptions({ price: newPrice });
    }
    saveRangesToStorage();
    updateLinesPanel();
    sendWS({
        action_type: "PRICE_UPDATED",
        chart_object: "range_lines",                            // "action_lines", "simple_lines", "trend_lines", "indicators"
        object_id: range_id,
        data_field: "topPrice",
        topPrice: range.topPrice,
    });
    sendWS({
        action_type: "PRICE_UPDATED",
        chart_object: "range_lines",
        object_id: range_id,
        data_field: "bottomPrice",
        bottomPrice: range.bottomPrice,
    });
}

function removeRangeLine(range_id, send_to_ws) {
    console.log("⚠️ Removing range lines range_id:", range_id);

    if (ranges[range_id]) {
        if (send_to_ws) {
            sendWS({
                action_type: "RANGE_LINE_DELETED",
                chart_object: "range_lines",
                object_id: range_id
            });
        }

        delete ranges[range_id];
    }

    if (rangesRuntime[range_id]) {
        const objData = rangesRuntime[range_id];

        try {
            if (objData.top) {
                candlestickSeries.removePriceLine(objData.top);
            }

            if (objData.bottom) {
                candlestickSeries.removePriceLine(objData.bottom);
            }

        } catch (e) {
            console.error(`Failed to remove range line | range_id:${range_id} | error:${e}`);
        }

        delete rangesRuntime[range_id];
    }

    saveRangesToStorage();
    updateLinesPanel();
}




function disableActionLineAlert(type,send_ws = true) {
    // Check if line exists
    if (!actionLines[type] || !actionLines[type].price) {
        console.warn(`⚠️ No ${type} line found to disable alert`);
        return;
    }

    // Disable alert
    actionLines[type].alert = false;

    // Check if any alerts are still enabled
    const anyAlertEnabled = Object.values(actionLines).some(
        line => line && line.alert === true
    );

    // Stop alert checking if no alerts remain
    if (!anyAlertEnabled) {
        stopAlertChecking();
    }

    // Save to localStorage
    saveUpdateLineKeyToStorage(type,"alert",false, false);

    // Update UI
    updateLinesPanel();
    // updateAllLineLabels();
    updateLinePriceInputWithLineLabel(type, actionLines[type].price,false);

    if (send_ws) {
        // Send WebSocket notification
        sendWS({
            action_type: "ALERT_DISABLED",
            chart_object: "action_lines",                   // "action_lines", "simple_lines", "trend_lines", "indicators"
            object_id: type,
            data_field: "alert"
        });
    }   

    console.log(`🔕 Alert disabled for ${type} at ₹${actionLines[type].price}`);
}

function resolveColor(colorConfig, defaultColor) {
    if (!colorConfig) return defaultColor;

    // If array → [darkColor, lightColor]
    if (Array.isArray(colorConfig)) {
        return isDarkMode ? colorConfig[0] : colorConfig[1];
    }

    // If already single string
    if (typeof colorConfig === "string") {
        return colorConfig;
    }

    return defaultColor;
}

// function getIndicatorColorMap(indicatorList) {
//     /*
//     Input Example:
//     [
//         "ema_20_5m",
//         "ema_50_5m",
//         "sma_100_15m",
//         "ema_200_1h"
//     ]

//     Output:
//     {
//         "ema_20_5m": ["#00C853", "#2E7D32"],
//         "ema_50_5m": ["#FF9800", "#EF6C00"],
//         "sma_100_15m": ["#F44336", "#C62828"],
//         "ema_200_1h": ["#AB47BC", "#6A1B9A"]
//     }
//     */

//     const preset = {
//         5:   ["#00E676", "#00C853"],
//         9:   ["#00E676", "#00C853"],
//         10:  ["#1DE9B6", "#00897B"],
//         14:  ["#26C6DA", "#00838F"],
//         20:  ["#00C853", "#2E7D32"],
//         21:  ["#43A047", "#1B5E20"],
//         34:  ["#29B6F6", "#1565C0"],
//         50:  ["#FF9800", "#EF6C00"],
//         55:  ["#FFA726", "#E65100"],
//         89:  ["#EF5350", "#C62828"],
//         100: ["#F44336", "#B71C1C"],
//         144: ["#8E24AA", "#6A1B9A"],
//         200: ["#AB47BC", "#4A148C"]
//     };

//     const palette = [
//         ["#29B6F6", "#1565C0"],
//         ["#26A69A", "#00695C"],
//         ["#EC407A", "#AD1457"],
//         ["#7E57C2", "#4527A0"],
//         ["#FF7043", "#D84315"],
//         ["#66BB6A", "#2E7D32"]
//     ];

//     const result = {};

//     indicatorList.forEach((key, index) => {

//         if (
//             key === "vwap" ||
//             key === "dvwap"
//         ) return;

//         // Match ema_20_5m / sma_50_15m
//         const match = key.match(
//             /^([a-zA-Z]+)_(\d+)_(.+)$/
//         );

//         if (!match) return;

//         const type = match[1].toLowerCase();
//         const period = Number(match[2]);

//         let colors = preset[period];

//         // fallback color if no preset
//         if (!colors) {
//             colors =
//                 palette[index % palette.length];
//         }

//         // optional tweak by type
//         if (type === "rsi") {
//             colors = ["#9C27B0", "#6A1B9A"];
//         }

//         result[key] = colors;
//     });

//     return result;
// }

function getIndicatorColorMap(indicatorInput) {
    // If input is a single string, wrap it inside an array automatically
    const isSingleString = typeof indicatorInput === "string";
    const indicatorList = isSingleString ? [indicatorInput] : indicatorInput;

    const preset = {
        5:   ["#00E676", "#00C853"],
        9:   ["#00E676", "#00C853"],
        10:  ["#1DE9B6", "#00897B"],
        14:  ["#26C6DA", "#00838F"],
        20:  ["#00C853", "#2E7D32"],
        21:  ["#43A047", "#1B5E20"],
        34:  ["#29B6F6", "#1565C0"],
        50:  ["#FF9800", "#EF6C00"],
        55:  ["#FFA726", "#E65100"],
        89:  ["#EF5350", "#C62828"],
        100: ["#F44336", "#B71C1C"],
        144: ["#8E24AA", "#6A1B9A"],
        200: ["#AB47BC", "#4A148C"]
    };

    const palette = [
        ["#29B6F6", "#1565C0"],
        ["#26A69A", "#00695C"],
        ["#EC407A", "#AD1457"],
        ["#7E57C2", "#4527A0"],
        ["#FF7043", "#D84315"],
        ["#66BB6A", "#2E7D32"]
    ];

    const result = {};

    indicatorList.forEach((key, index) => {
        if (key === "vwap" || key === "dvwap") return;

        const parts = key.split("_");
        const type = parts[0]?.toLowerCase();
        const period = parts[1] && !isNaN(parts[1]) ? Number(parts[1]) : null;

        let colors = period ? preset[period] : null;

        if (type === "rsi") {
            colors = ["#9C27B0", "#6A1B9A"];
        }

        if (!colors) {
            if (index < palette.length) {
                colors = palette[index];
            } else {
                const hue = (index * 137.5) % 360;
                colors = [`hsl(${hue}, 75%, 60%)`, `hsl(${hue}, 80%, 40%)`];
            }
        }

        result[key] = colors;
    });

    // Clean Return Pattern: If single string was sent, return just the array pair. Otherwise return full object.
    return isSingleString ? result[indicatorInput] : result;
}


/**
 * Aggregate base candles to a target timeframe.
 * @param {Array} candles - array of {time, open, high, low, close, volume, open_interest}
 * @param {number} targetTfSeconds - e.g. 900 for 15 minutes
 * @returns {Array} aggregated candles
 */
function aggregateToTimeframe(candles, targetTfSeconds) {
    if (!candles.length) return [];
    const result = [];
    let bucket = null;
    for (const c of candles) {
        const bucketTime = c.time - (c.time % targetTfSeconds);
        if (!bucket || bucket.time !== bucketTime) {
            if (bucket) result.push(bucket);
            bucket = {
                time: bucketTime,
                open: c.open,
                high: c.high,
                low: c.low,
                close: c.close,
                volume: c.volume || 0,
                open_interest: c.open_interest || 0
            };
        } else {
            bucket.high = Math.max(bucket.high, c.high);
            bucket.low = Math.min(bucket.low, c.low);
            bucket.close = c.close;
            bucket.volume += c.volume || 0;
            bucket.open_interest = c.open_interest || 0;
        }
    }
    if (bucket) result.push(bucket);
    return result;
}

/**
 * Compute EMA on a given set of candles.
 * @param {Array} candles - array of candles (each must have .close)
 * @param {number} period
 * @returns {Array} [{time, value}]
 */
function calculateEMAOnCandles(candles, period) {
    if (candles.length < period) return [];
    const multiplier = 2 / (period + 1);
    const result = [];
    let sum = 0;
    for (let i = 0; i < period; i++) sum += candles[i].close;
    let ema = sum / period;
    result.push({ time: candles[period - 1].time, value: ema });
    for (let i = period; i < candles.length; i++) {
        ema = (candles[i].close - ema) * multiplier + ema;
        result.push({ time: candles[i].time, value: ema });
    }
    return result;
}

/**
 * Forward-fill indicator values to chart candles.
 * @param {Array} indicatorSeries - array of {time, value} at indicator own timeframe
 * @param {Array} chartCandles - array of candles with .time (the x‑axis of the chart)
 * @returns {Array} [{time: chartTime, value}] – values are the most recent indicator value <= chartTime
 */
function forwardFillToChartTimes(indicatorSeries, chartCandles) {
    if (!indicatorSeries.length) return [];
    const result = [];
    let idx = 0;
    // -1 used to avoid last candle chart line miss behave
    for (let i = 0; i < chartCandles.length-1; i++) {
        const chartTime = chartCandles[i].time;
        // advance idx to the last indicator value that is <= chartTime
        while (idx + 1 < indicatorSeries.length && indicatorSeries[idx + 1].time <= chartTime) {
            idx++;
        }
        if (indicatorSeries[idx].time <= chartTime) {
            result.push({ time: chartTime, value: indicatorSeries[idx].value });
        }
    }
    return result;
}


function addEMAIndicator(ema_id, alert, hidden, period, color = null ,ts = null, index=0) {
    // ✅ FIRST: Check if chart and data are available
    if (!chart || !allCandlestickData || allCandlestickData.length === 0) {
        console.warn(`⚠️ Chart not ready for EMA ${period}, will retry...`);
        setTimeout(() => addEMAIndicator(ema_id, alert, hidden, period, color,ts, index), 100);
        return null;
    }
    console.log("⚠️⚠️⚠️✅✅✅ ema indicator::",ema_id, alert, hidden, period, color ,ts , index)

    let emaData;

    if (ema_id.split("_").length > 1 && ts && baseCandles && baseCandles.length) {
        // 1. Aggregate base data to the indicator's own timeframe
        const indicatorCandles = aggregateToTimeframe(baseCandles, ts);
        // 2. Compute EMA on those candles
        const indicatorSeries = calculateEMAOnCandles(indicatorCandles, period);
        // 3. Forward‑fill to the current chart candles
        emaData = forwardFillToChartTimes(indicatorSeries, allCandlestickData);
    } else {
        // original behaviour: EMA on chart's current timeframe
        emaData = calculateEMA(allCandlestickData, period);
    }

    if (!emaData.length) return;

    const key = ema_id // "ema" //`ema_${period}_${tf}`;
    let label = null;
    if (ts !== null && ts !== undefined) {
        label = `EMA${period}:${ts}`;
    } else {
        label = `EMA${period}`;
    }

    const tf = ts || "" ;
    let superKey;

    if (key.split("_").length <3 || tf === "") {
        superKey = `ema_${period}`;
    } else {
        superKey = `ema_${period}_${tf}`;
    }


    let finalColor;

    if (color === null || color === undefined) {
        const newColor = getIndicatorColorMap([ema_id]);
        finalColor = isDarkMode ? newColor[0] : newColor[1];
    }
    else if (Array.isArray(color)) {
        finalColor = resolveColor(color, "#FF6B6B");
    } else if (typeof color === "string") {
        finalColor = color;
    } else {
        finalColor = "#FF6B6B";
    }

    // Remove any existing series with the same key
    if (indicatorsRuntime[superKey]) {
        chart.removeSeries(indicatorsRuntime[superKey]);
        delete indicatorsRuntime[superKey];
    }

    if (!hidden) {
        // Create series
        const emaSeries = chart.addLineSeries({
            color: finalColor,
            lineWidth: 2,
            priceLineVisible: false,
            title: label,
        });
        
        emaSeries.setData(emaData);
        // Add/ Update indicator in runtime
        indicatorsRuntime[superKey] = emaSeries;
    }
    
    // // Store reference in Runtime
    // const newEma = { alert: alert, hidden: hidden, period: period, series: emaSeries };
    
    // Store reference in Global var
    const gEma = {alert: alert, hidden: hidden, period: period, color: finalColor,  timeframe: ts };
    // 6. Append new item
    indicators[superKey] = gEma;

    // Save to local storage
    const storageKey = getStorageKey("indicators");
    localStorage.setItem(storageKey, JSON.stringify(indicators));

    // Add to indicators panel
    updateIndicatorsPanel();
    updateIndicatorsDropdown();

    console.log(`✅ EMA ${period} added`);
}

function addVWAPIndicator(alert, hidden, color = null) {
    const key = "vwap";
    let finalColor;
    if (Array.isArray(color)) {
        finalColor = isDarkMode ? color[0] : color[1];
    }
    else if (color === null) {
        finalColor = isDarkMode ? "#FFFFFF" : "#000000";
    }
    else {
        finalColor = color;
    }

    // =========================
    // Calculate VWAP
    // =========================
    let cumulativeTPV = 0;
    let cumulativeVolume = 0;

    const vwapData = [];

    allCandlestickData.forEach(candle => {

        const typicalPrice =
            (candle.high + candle.low + candle.close) / 3;

        const volume = candle.volume || 1;

        cumulativeTPV += typicalPrice * volume;
        cumulativeVolume += volume;

        if (cumulativeVolume > 0) {

            vwapData.push({
                time: candle.time,
                value: cumulativeTPV / cumulativeVolume
            });
        }
    });

    // =========================
    // Remove existing VWAP
    // =========================
    if (indicatorsRuntime[key]) {
        chart.removeSeries(indicatorsRuntime[key]);
        delete indicatorsRuntime[key];
    }

    if (!hidden) {
        // =========================
        // Create series
        // =========================
        const series = chart.addLineSeries({
            color: finalColor,
            lineWidth: 2,
            priceLineVisible: false,
            title: "VWAP"
        });

        series.setData(vwapData);

        // =========================
        // Store runtime
        // =========================
        indicatorsRuntime[key] = series;
    }
    

    // =========================
    // Store config
    // =========================
    indicators[key] = {
        alert:alert,
        hidden: hidden,
        color: color,
        lock:false
    };

    // =========================
    // Save to localStorage
    // =========================
    const storageKey = getStorageKey("indicators");

    localStorage.setItem(
        storageKey,
        JSON.stringify(indicators)
    );

    // =========================
    // Add to indicators panel
    // =========================
    updateIndicatorsPanel();
    updateIndicatorsDropdown();
    console.log("✅ VWAP added");
}


function addDVWAPIndicator(alert, hidden, color = null) {

    const key = "dvwap";

    // =========================
    // Resolve color
    // =========================
    let finalColor;

    if (Array.isArray(color)) {
        finalColor = isDarkMode ? color[0] : color[1];
    }
    else if (color === null) {
        finalColor = isDarkMode ? "#FFFFFF" : "#000000";
    }
    else {
        finalColor = color;
    }

    // =========================
    // Calculate DVWAP
    // =========================
    let cumulativeTPV = 0;
    let cumulativeVolume = 0;
    let lastDay = null;

    const dvwapData = [];

    allCandlestickData.forEach(candle => {

        const candleDate = new Date(candle.time * 1000);
        const dayStr = candleDate.toISOString().slice(0, 10);

        // Reset every new day
        if (lastDay !== dayStr) {
            cumulativeTPV = 0;
            cumulativeVolume = 0;
            lastDay = dayStr;
        }

        const typicalPrice =  (candle.high + candle.low + candle.close) / 3;

        const volume = candle.volume || 1;

        cumulativeTPV += typicalPrice * volume;
        cumulativeVolume += volume;

        if (cumulativeVolume > 0) {

            dvwapData.push({
                time: candle.time,
                value: cumulativeTPV / cumulativeVolume
            });

        }
        //console.log("DVWAP points:", dvwapData.length);

    });

    // =========================
    // Remove existing DVWAP
    // =========================
    if (indicatorsRuntime[key]) {
        chart.removeSeries(indicatorsRuntime[key]);
        delete indicatorsRuntime[key];
    }

    if (!hidden) {
        // =========================
        // Create series
        // =========================
        const series = chart.addLineSeries({
            color: finalColor,
            lineWidth: 1,
            priceLineVisible: false,
            title: "DVWAP"
        });

        series.setData(dvwapData);

        // =========================
        // Store runtime
        // =========================
        indicatorsRuntime[key] = series;
    }

    // =========================
    // Store config
    // =========================
    indicators[key] = {
        alert:alert,
        hidden: hidden,
        color: color,
        lock:false
    };

    // =========================
    // Save to localStorage
    // =========================
    const storageKey = getStorageKey("indicators");

    localStorage.setItem(
        storageKey,
        JSON.stringify(indicators)
    );

    // =========================
    // Add to indicators panel
    // =========================
    updateIndicatorsPanel();
    updateIndicatorsDropdown();
    console.log("✅ DVWAP added");
}


function updateIndicatorsDropdown() {
    const dropdown = document.getElementById('appliedIndicators');
    if (!dropdown) return;
    
    // Clear existing options
    dropdown.innerHTML = '<option value="">(None)</option>';
    
    // Add applied indicators
    Object.keys(appliedIndicators).forEach(indicatorName => {
        const option = document.createElement('option');
        option.value = indicatorName;
        option.textContent = indicatorName.toUpperCase();
        dropdown.appendChild(option);
    });
}

// ========================
// INDICATORS PANEL FUNCTIONS
// ========================

// Toggle indicators panel visibility
function toggleIndicatorsPanel() {
    const panel = document.getElementById('indicatorsPanel');
    const btn = document.getElementById('indicatorsToggleBtn');
    
    indicatorsPanelVisible = !indicatorsPanelVisible;
    
    if (indicatorsPanelVisible) {
        panel.style.display = 'block';
        btn.textContent = '📈 Hide Indicators';
    } else {
        panel.style.display = 'none';
        btn.textContent = '📈 Indicators';
    }
}

// Update indicators panel UI
function updateIndicatorsPanel() {
    const listDiv = document.getElementById('indicatorsList');
    if (!listDiv) return;
    
    listDiv.innerHTML = '';
    const keys = Object.keys(indicators);
    
    if (keys.length === 0) {
        const emptyMsg = document.createElement('div');
        emptyMsg.className = 'indicator-item';
        emptyMsg.textContent = 'No indicators added';
        emptyMsg.style.textAlign = 'center';
        emptyMsg.style.color = '#787B86';
        listDiv.appendChild(emptyMsg);
        return;
    }

    keys.forEach((key, index) => {
        const indicator = indicators[key];

        let tf = "";
        if (key !== "vwap" && key !== "dvwap") {
            tf = indicator["timeframe"];
        }

        const item = document.createElement('div');
        item.className = 'indicator-item';
        
        // =========================
        // Resolve display name
        // =========================

        let name = key.toUpperCase();
        let period = null;

        if (key.startsWith("ema_")) {
            const parts = key.split("_");
            period = Number(parts[1]);
            name = `EMA${period}`;
        }
        else if (key === "vwap") {
            name = "VWAP";
        }
        else if (key === "dvwap") {
            name = "DVWAP";
        }

        // =========================
        // Resolve color
        // =========================

        let color = indicator.color;

        if (Array.isArray(color)) {
            color = isDarkMode ? color[0] : color[1];
        }

        const visible = !indicator.hidden;

        // =========================
        // Indicator info
        // =========================

        // Indicator info
        const infoDiv = document.createElement('div');
        infoDiv.className = 'indicator-info';
        
        // Color box
        const colorBox = document.createElement('div');
        colorBox.className = 'indicator-color';
        colorBox.style.backgroundColor = color;
        
        // Name and period
        const textDiv = document.createElement('div');
        const nameSpan = document.createElement('div');
        nameSpan.className = 'indicator-name';
        nameSpan.textContent = name;
        
        textDiv.appendChild(nameSpan);

        if (period) {
            const periodSpan = document.createElement('div');
            periodSpan.className = 'indicator-period';
            periodSpan.textContent = tf != null && tf !== "" && tf !== undefined
                ? `T:${tf}`
                : "";
            textDiv.appendChild(periodSpan);
        }
        
        infoDiv.appendChild(colorBox);
        infoDiv.appendChild(textDiv);
        
        // Controls
        const controlsDiv = document.createElement('div');
        controlsDiv.className = 'indicator-controls';

        // Alert button
        const alertBtn = document.createElement('button');
        alertBtn.className = 'indicator-alert';
        alertBtn.innerHTML = indicator.alert ? '🔔' : '🔕';
        // alertBtn.innerHTML = '🔔';
        alertBtn.title = 'Create alert';
        alertBtn.onclick = () => toggleIndicatorAlert(key, index);
        // background based on theme
        alertBtn.style.background = isDarkMode ? '#1e2533' : '#f0f3fa';
        alertBtn.style.color = isDarkMode ? '#d1d4dc' : '#131722';

        
        // Toggle visibility button
        const toggleBtn = document.createElement('button');
        toggleBtn.className = `indicator-toggle`;
        toggleBtn.innerHTML = indicator.hidden ? '🙈' : '👁️';
        // toggleBtn.textContent = visible ? '👁️ Hide' : '👁️ Show';
        // toggleBtn.title = visible ? 'Hide indicator' : 'Show indicator';
        toggleBtn.onclick = () => toggleIndicatorVisibility(key);

        // background based on theme
        toggleBtn.style.background = isDarkMode ? '#1e2533' : '#f0f3fa';
        toggleBtn.style.color = isDarkMode ? '#d1d4dc' : '#131722';
        
        // Delete button
        const deleteBtn = document.createElement('button');
        deleteBtn.className = 'indicator-delete';
        deleteBtn.textContent = '✕';
        deleteBtn.title = 'Remove indicator';
        deleteBtn.onclick = () => removeIndicator(key);
        
        controlsDiv.appendChild(alertBtn);
        controlsDiv.appendChild(toggleBtn);
        controlsDiv.appendChild(deleteBtn);
        
        item.appendChild(infoDiv);
        item.appendChild(controlsDiv);
        listDiv.appendChild(item);
    });
}



// Toggle indicator visibility
function toggleIndicatorVisibility(indicator_id) {
    const storageKey = getStorageKey("indicators");
    let   indicatorsLocal =  JSON.parse(localStorage.getItem(storageKey) || "{}");
    let   indicatorDict = indicatorsLocal[indicator_id];

    if (!indicatorDict) return;

    const series = indicatorsRuntime[indicator_id];

    // =========================
    // HIDE INDICATOR
    // =========================
    if (!indicatorDict.hidden){
        if (series && chart) {
            try {
                chart.removeSeries(series);
            } catch (err) {
                console.warn("Series already removed:", indicator_id);
            }
        }

        delete indicatorsRuntime[indicator_id];

        // Save to local storage
        indicatorDict.hidden = true;
        indicators[indicator_id].hidden = true;
        indicatorsLocal[indicator_id] = indicatorDict;

        
        localStorage.setItem(storageKey, JSON.stringify(indicatorsLocal));
        updateIndicatorsPanel();
        // send message to web socket 
        sendWS({
            action_type : "VISIBILITY_UPDATED",                        //"INDICATOR_HIDDEN_ENABLED",
            chart_object: "indicators",                 // "action_lines", "simple_lines", "trend_lines", "indicators"
            object_id   : indicator_id,                    // ema_20_3m, dvwap, vwap
            data_field  : "hidden",
            hidden      : true
        });
        return
    }


    // if indicator is hidden is true
    const parts = indicator_id.split("_");
    const period = Number(parts[1]);
    const timeframe = parts[2] ? Number(parts[2]) : null;

    if (indicator_id.startsWith("ema")) {
        addEMAIndicator(indicator_id,
            indicators[indicator_id]["alert"],
            false,
            indicators[indicator_id]["period"],
            indicators[indicator_id]["color"],
            indicators[indicator_id]["timeframe"]
            );
 
    } else if (indicator_id === "vwap") {
        // =========================
        // Calculate VWAP
        // =========================
        let cumulativeTPV = 0;
        let cumulativeVolume = 0;

        const vwapData = [];
        const finalColor = isDarkMode ? "#FFFFFF" : "#000000";

        allCandlestickData.forEach(candle => {

            const typicalPrice = (candle.high + candle.low + candle.close) / 3;

            const volume = candle.volume || 1;

            cumulativeTPV += typicalPrice * volume;
            cumulativeVolume += volume;

            if (cumulativeVolume > 0) {
                vwapData.push({
                    time: candle.time,
                    value: cumulativeTPV / cumulativeVolume
                });

            }

        });

        // =========================
        // Create series
        // =========================
        const series = chart.addLineSeries({
            color: finalColor,
            lineWidth: 2,
            priceLineVisible: false,
            title: "VWAP"
        });

        series.setData(vwapData);

        // =========================
        // Store runtime
        // =========================
        indicatorsRuntime[indicator_id] = series;

        // Save to local storage
        indicatorDict['hidden'] = false;
        indicators[indicator_id].hidden = false;
        indicatorsLocal[indicator_id] = indicatorDict;
        localStorage.setItem(storageKey, JSON.stringify(indicatorsLocal));

    } else if (indicator_id === "dvwap") {
        finalColor = isDarkMode ? "#FFFFFF" : "#000000";
        // =========================
        // Calculate DVWAP
        // =========================
        let cumulativeTPV = 0;
        let cumulativeVolume = 0;
        let lastDay = null;

        const dvwapData = [];

        allCandlestickData.forEach(candle => {
            const candleDate = new Date(candle.time * 1000);
            const dayStr = candleDate.toISOString().slice(0, 10);

            // Reset every new day
            if (lastDay !== dayStr) {
                cumulativeTPV = 0;
                cumulativeVolume = 0;
                lastDay = dayStr;
            }

            const typicalPrice =  (candle.high + candle.low + candle.close) / 3;

            const volume = candle.volume || 1;

            cumulativeTPV += typicalPrice * volume;
            cumulativeVolume += volume;

            if (cumulativeVolume > 0) {

                dvwapData.push({
                    time: candle.time,
                    value: cumulativeTPV / cumulativeVolume
                });
            }
            console.log("DVWAP points:", dvwapData.length);
        });
        // =========================
        // Create series
        // =========================
        const series = chart.addLineSeries({
            color: finalColor,
            lineWidth: 1,
            priceLineVisible: false,
            title: "DVWAP"
        });

        series.setData(dvwapData);

        // =========================
        // Store runtime
        // =========================
        indicatorsRuntime[indicator_id] = series;

        // Save to local storage
        indicatorDict['hidden'] = false;
        indicators[indicator_id].hidden = false;
        indicatorsLocal[indicator_id] = indicatorDict;
        localStorage.setItem(storageKey, JSON.stringify(indicatorsLocal));
    }
    updateIndicatorsPanel();
    sendWS({
        action_type : "VISIBILITY_UPDATED",     //"INDICATOR_HIDDEN_DISABLED",
        chart_object: "indicators",                     // "action_lines", "simple_lines", "trend_lines", "indicators"
        object_id   : indicator_id,
        data_field  : "hidden",
        hidden      : false
    });
}

function updateIndicators() {
    Object.keys(indicatorsRuntime).forEach(key => {
        const series = indicatorsRuntime[key];
        if (!series) return;
        if (key.startsWith("ema_")) {
            const parts = key.split("_");
            const period = Number(parts[1]);
            const timeframe = parts[2] ? Number(parts[2]) : null;
            const emaData = calculateEMA(allCandlestickData, period);
            if (!emaData || emaData.length === 0) return;
            const lastPoint = emaData[emaData.length - 1];
            series.update(lastPoint);
        } else if (key === "vwap") {
            return;
            let cumulativeTPV = 0;
            let cumulativeVolume = 0;
            const vwapData = [];
            allCandlestickData.forEach(candle => {
                const typicalPrice =
                    (candle.high + candle.low + candle.close) / 3;
                const volume = candle.volume || 1;
                cumulativeTPV += typicalPrice * volume;
                cumulativeVolume += volume;
                if (cumulativeVolume > 0) {
                    vwapData.push({
                        time: candle.time,
                        value: cumulativeTPV / cumulativeVolume
                    });
                }
            });
            if (vwapData.length > 0) {
                series.update(vwapData[vwapData.length - 1]);
            }
        } else if (key === "dvwap") {
            let cumulativeTPV = 0;
            let cumulativeVolume = 0;
            let lastDay = null;
            const dvwapData = [];
            allCandlestickData.forEach(candle => {
                const candleDate = new Date(candle.time * 1000); // 
                const dayStr = candleDate.toISOString().slice(0, 10);
                if (lastDay !== dayStr) {
                    cumulativeTPV = 0;
                    cumulativeVolume = 0;
                    lastDay = dayStr;
                }
                const typicalPrice = (candle.high + candle.low + candle.close) / 3;
                const volume = candle.volume || 1;
                cumulativeTPV += typicalPrice * volume;
                cumulativeVolume += volume;
                if (cumulativeVolume > 0) {
                    dvwapData.push({
                        time: candle.time,
                        value: cumulativeTPV / cumulativeVolume
                    });
                }
            });
            if (dvwapData.length > 0) {
                //series.update(dvwapData[dvwapData.length - 1]);
                series.update(dvwapData[dvwapData.length - 1]);
            }
        }
    });
}

// Remove indicator completely
function removeIndicator(key, send_to_ws = true) {
    const series = indicatorsRuntime[key];
    if(!series) return;
    chart.removeSeries(series);
    delete indicatorsRuntime[key];
    delete indicators[key];
    updateIndicatorsPanel(key);
    updateIndicatorsDropdown(); 
    // Save to local storage
    const storageKey = getStorageKey("indicators");
    localStorage.setItem(storageKey, JSON.stringify(indicators));
    console.log(`🗑️ Removed indicator: ${key}`);
}

function removeAllIndicators(send_to_ws = true) {
    if (!chart) return;
    if (!indicatorsRuntime) return;
    Object.entries(indicatorsRuntime).forEach(([key,series])=>{
        try{
            removeIndicator(key, send_to_ws);
        }catch(e){}
    })
    indicatorsRuntime = {};
    indicators = {};
}


// Example: Update title when symbol changes
function updateChartTitle(symbol) {
    console.log("📦📦📦📦📦📦📦📦📦📦📦📦📦",symbol)
    const parts = symbol.split('|');
    console.log("📦📦📦📦📦📦📦📦📦📦📦📦📦",parts)
    let wm = null;
    if (parts[0] === "options" || parts[0] === "stock_options" || parts[0] === "future" || parts[0] === "cash") {
        wm = symbol.split('|').slice(1).join('|');        
    } else if (parts[0] === "index"){
        wm = parts[1];
    } else {
        wm = symbol;
    }
    document.title = `${wm}`;
    return wm;
}


function saveOrderPanelState() {
    const panel = document.getElementById('floatingOrderPanel');
    const rect = panel.getBoundingClientRect();
    
    const state = {
        left: panel.style.left,
        top: panel.style.top,
        right: panel.style.right,
        width: panel.style.width,
        height: panel.style.height,
        minimized: orderPanelMinimized
    };
    const opsKey = getStorageKey("orderPanelState");
    localStorage.setItem(opsKey, JSON.stringify(state));
}

// Initialize order panel
function initOrderPanel() {
    const panel = document.getElementById('floatingOrderPanel');
    const header = panel.querySelector('.drag-handle');
    const content = document.getElementById('orderPanelContent');

    const opsKey = getStorageKey("orderPanelState");
    
    // Load saved panel state
    const savedState = localStorage.getItem(opsKey);
    if (savedState) {
        const state = JSON.parse(savedState);
        panel.style.left = state.left || 'auto';
        panel.style.top = state.top || '100px';
        panel.style.right = state.right || '20px';
        panel.style.width = state.width || '60px';
        panel.style.height = state.height || 'auto';
        orderPanelMinimized = state.minimized || false;
        
        if (orderPanelMinimized) {
            panel.classList.add('minimized');
            document.getElementById('orderPanelToggle').textContent = '+';
        }
    }
    
    // Drag functionality
    header.addEventListener('mousedown', startOrderPanelDrag);
    
    // Resize functionality
    panel.addEventListener('mousedown', startOrderPanelResize);
    
    // Global mouse events
    document.addEventListener('mousemove', handleOrderPanelMouseMove);
    document.addEventListener('mouseup', stopOrderPanelDragResize);
    
    // Restore existing buttons from actionLines
    restoreOrderButtons();
}

// Start dragging order panel
function startOrderPanelDrag(e) {
    console.log("function startOrderPanelDrag(e)")
    if (e.target.classList.contains('btn-panel-minimize') || 
        e.target.classList.contains('btn-panel-close')) {
        return;
    }
    
    const panel = document.getElementById('floatingOrderPanel');
    isOrderPanelDragging = true;
    const rect = panel.getBoundingClientRect();
    
    orderPanelDragOffsetX = e.clientX - rect.left;
    orderPanelDragOffsetY = e.clientY - rect.top;
    
    panel.style.cursor = 'grabbing';
    e.preventDefault();
}



// Adjust lots for a specific line
function adjustLots(lineId, change) {
    const container = getOrderButtonContainer(lineId);
    
    if (!container) return;

    // ✅ ALWAYS read from STATE
    let currentLots = actionLines[lineId]?.lots ?? 1;
    let newLots = currentLots + change;
    
    // Minimum 1 lot
    newLots = Math.max(1, newLots);
    
    // Maximum 1000 lots (safety limit)
    newLots = Math.min(1000, newLots);

    if (newLots === currentLots) return;
    console.log("mouse scroll",currentLots,change)

    // Update lots value
    updateLotsDisplay(lineId, newLots,"sendWS");
    
    // Visual feedback
    const lotsLabel = container.querySelector('.lots-label');
    if (lotsLabel) {
        lotsLabel.classList.add('scroll-feedback');
        setTimeout(() => {
            lotsLabel.classList.remove('scroll-feedback');
        //lotsLabel.style.transform = change > 0 ? 'scale(1.05)' : 'scale(0.95)';
        //setTimeout(() => {
        //    lotsLabel.style.transform = '';
        }, 200);
    }
    
    // Show notification for large changes
    if (Math.abs(newLots) > 5) {
        showLotsNotification(lineId, newLots);
    }

}

// Update lots display
function updateLotsDisplay(lineId, lots, msg=null) {
    const container = getOrderButtonContainer(lineId);
    if (!container) return;
    
    // Update lots value display
    const lotsValue = container.querySelector('.lots-value');

    if (lotsValue) {
        lotsValue.textContent = lots;
        
        // Color coding based on lots
        if (lots >= 10) {
            lotsValue.style.color = '#ef5350'; // Red for high lots
        } else if (lots >= 5) {
            lotsValue.style.color = '#ff9800'; // Orange for medium lots
        } else {
            lotsValue.style.color = ''; // Default
        }
    }
    
    // Update button data attribute
    const button = container.querySelector('.order-btn');
    if (button) {
        button.dataset.lots = lots;
        
        // Update quantity indicator (optional)
        const quantityElement = button.querySelector('.quantity');
        if (quantityElement) {
            // ✅ Update ONLY UI value (fast)
            const el = document.getElementById(`lotsValue_${type}`);
            if (el) {
                el.innerText = lots;
            }
        } else {
            // Add quantity indicator if not present
            const quantity = document.createElement('div');
            quantity.className = 'quantity';
            quantity.textContent = lots;
        }
    }
    // actionLines[lineId].lots = lots;
    // saveLinesToStorage(lineId,false);
    saveUpdateLineKeyToStorage(lineId,"lots",lots,false) // update in storage as well as in global var actionLines
    // Save lots to localStorage
    // saveLotsToStorage(lineId, lots,msg);
    // ✅ Sync overlay
    syncTradingOverlayDebounced();
}

function syncTradingOverlayDebounced() {
    if (overlayUpdateTimeout) {
        clearTimeout(overlayUpdateTimeout);
    }

    overlayUpdateTimeout = setTimeout(() => {
        syncTradingOverlay();
    }, 50); // smooth updates
}

// Get order button container
function getOrderButtonContainer(lineId) {
    const containers = document.querySelectorAll('.order-btn-container');
    for (const container of containers) {
        if (container.dataset.lineId === lineId.toString()) {
            return container;
        }
    }
    return null;
}

// Set lots manually via prompt
function setLotsManually(lineId) {
    const container = getOrderButtonContainer(lineId);
    if (!container) return;
    
    const currentLots = parseInt(container.querySelector('.order-btn').dataset.lots) || 1;
    const newLots = prompt('Enter number of lots (1-1000):', currentLots);
    
    if (!newLots || isNaN(newLots) || newLots < 1 || newLots > 1000) {
        alert('Please enter a valid number between 1 and 1000');
        return;
    }
    
    updateLotsDisplay(lineId, parseInt(newLots),"sendWS");
}

// Show lots change notification
function showLotsNotification(lineId, lots) {
    const container = getOrderButtonContainer(lineId);
    if (!container) return;
    
    const button = container.querySelector('.order-btn');
    if (!button) return;
    
    const lineType = button.dataset.lineType;
    const lineText = getOrderButtonText(lineType);
    console.log("📦📦📦📦📦📦📦📦📦📦📦📦📦")
    
    showNotification(`Limit exceeded 📦 ${lineText}: ${lots} lot${lots !== 1 ? 's' : ''} set`, 'info');
}

// // Save lots to localStorage
// function saveLotsToStorage(lineId, lots, msg) {
//     const storageKey = getStorageKey("lots");

//     // Load existing lots for this session
//     let lotsData = {};
//     const saved = localStorage.getItem(storageKey);
//     if (saved) {
//         try {
//             lotsData = JSON.parse(saved);
//         } catch (e) {
//             lotsData = {};
//         }
//     }

//     // Update only the changed line
//     if (lineId && lots !== undefined) {
//         lotsData[lineId] = lots;
//     }

//     // Save back
//     localStorage.setItem(storageKey, JSON.stringify(lotsData));

//     // Send WebSocket message if msg provided
//     if (msg !== null) {
//         sendWS({
//             action: "LOTS_UPDATED",
//             key: symbolKey,
//             layout_id: savedLayoutID,
//             type: lineId,
//             lots: lots
//         });
//     }

//     console.log("💾 Saved lots:", storageKey, lotsData);
// }

// Load lots from localStorage
function loadLotsFromStorage() {
    const key = getStorageKey("lots");
    const saved = localStorage.getItem(key);
    if (!saved) return;

    try {
        const parsed = JSON.parse(saved);
        Object.entries(parsed).forEach(([type, lots]) => {
            if (actionLines[type]) {
                actionLines[type].lots = lots;
            }
        });
        console.log("📂 Loaded lots:", parsed);
    } catch (e) {
        console.error("❌ Error loading lots:", e);
    }
}

function updatePnL(pnl, percentage) {
    const pnlText = document.getElementById('pnl-text');
    const pnlPercentage = document.getElementById('pnl-percentage');
    const pnlDisplay = document.getElementById('pnl-display');

    const sign = pnl >= 0 ? '+' : '-';
    const absPnl = Math.abs(pnl);

    // Update text fields separately
    pnlText.textContent = `PnL: ${sign}₹ ${absPnl.toFixed(2)}`;
    pnlPercentage.textContent = `(${percentage.toFixed(2)}%)`;

    // Reset previous classes
    pnlDisplay.classList.remove('pnl-positive', 'pnl-negative', 'pnl-neutral');

    // Add proper color class
    if (pnl > 0) {
        pnlDisplay.classList.add('pnl-positive');
    } else if (pnl < 0) {
        pnlDisplay.classList.add('pnl-negative');
    } else {
        pnlDisplay.classList.add('pnl-neutral');
    }
}

// Restore lots when loading order buttons
function restoreLotsForLine(lineId) {
    const key = getStorageKey("lots");
    const saved = localStorage.getItem(key);
    if (!saved) return;

    try {
        const lotsData = JSON.parse(saved);

        // Check if this line has saved lots
        if (lotsData[lineId] !== undefined) {
            const lots = lotsData[lineId];

            // Update actionLines dictionary
            if (actionLines[lineId]) {
                actionLines[lineId].lots = lots;
            }

            // Update order button UI
            updateLotsDisplay(lineId, lots);

            console.log(`📦 Restored lots for ${lineId}:`, lots);
        }
    } catch (e) {
        console.error("❌ Error restoring lots:", e);
    }
}

// Start resizing order panel
function startOrderPanelResize(e) {
    console.log("function startOrderPanelResize(e)")
    const panel = document.getElementById('floatingOrderPanel');
    const rect = panel.getBoundingClientRect();
    const cornerX = rect.right - 15;
    const cornerY = rect.bottom - 15;
    
    if (e.clientX >= cornerX && e.clientY >= cornerY) {
        isOrderPanelResizing = true;
        orderPanelStartWidth = rect.width;
        orderPanelStartHeight = rect.height;
        orderPanelResizeStartX = e.clientX;
        orderPanelResizeStartY = e.clientY;
        
        panel.style.cursor = 'se-resize';
        e.preventDefault();
    }
}

// Handle mouse move for drag/resize
function handleOrderPanelMouseMove(e) {
    const panel = document.getElementById('floatingOrderPanel');
    
    if (isOrderPanelDragging) {
        let newLeft = e.clientX - orderPanelDragOffsetX;
        let newTop = e.clientY - orderPanelDragOffsetY;
        
        // Keep within viewport
        const viewportWidth = window.innerWidth;
        const viewportHeight = window.innerHeight;
        const panelWidth = panel.offsetWidth;
        const panelHeight = panel.offsetHeight;
        
        newLeft = Math.max(0, Math.min(newLeft, viewportWidth - panelWidth));
        newTop = Math.max(0, Math.min(newTop, viewportHeight - panelHeight));
        
        panel.style.left = newLeft + 'px';
        panel.style.top = newTop + 'px';
        panel.style.right = 'auto';
        
    } else if (isOrderPanelResizing) {
        const deltaX = e.clientX - orderPanelResizeStartX;
        const deltaY = e.clientY - orderPanelResizeStartY;
        
        let newWidth = Math.max(60, Math.min(orderPanelStartWidth + deltaX, 200));
        let newHeight = Math.max(100, Math.min(orderPanelStartHeight + deltaY, 500));
        
        panel.style.width = newWidth + 'px';
        panel.style.height = newHeight + 'px';
    }
}

// Stop drag/resize
function stopOrderPanelDragResize() {
    const panel = document.getElementById('floatingOrderPanel');
    
    if (isOrderPanelDragging || isOrderPanelResizing) {
        isOrderPanelDragging = false;
        isOrderPanelResizing = false;
        panel.style.cursor = '';
        saveOrderPanelState();
    }
}


// Toggle minimize/restore
function toggleOrderPanel() {
    const panel = document.getElementById('floatingOrderPanel');
    const toggleBtn = document.getElementById('orderPanelToggle');
    
    orderPanelMinimized = !orderPanelMinimized;
    
    if (orderPanelMinimized) {
        panel.classList.add('minimized');
        toggleBtn.textContent = '+';
        toggleBtn.title = 'Restore panel';
    } else {
        panel.classList.remove('minimized');
        toggleBtn.textContent = '−';
        toggleBtn.title = 'Minimize panel';
    }
    
    saveOrderPanelState();
}

// Hide panel (not delete)
function hideOrderPanel() {
    const panel = document.getElementById('floatingOrderPanel');
    panel.style.display = 'none';
    
    // Optional: Add a way to show it again (like a small tab)
    createOrderPanelTab();
}

// Create a small tab to restore hidden panel
function createOrderPanelTab() {
    if (document.getElementById('orderPanelTab')) return;
    
    const tab = document.createElement('div');
    tab.id = 'orderPanelTab';
    tab.innerHTML = '📊';
    tab.style.cssText = `
        position: fixed;
        top: 100px;
        right: 0;
        background: #2962FF;
        color: white;
        padding: 8px 4px;
        border-radius: 4px 0 0 4px;
        cursor: pointer;
        z-index: 999;
        box-shadow: -2px 0 8px rgba(0,0,0,0.2);
        font-size: 14px;
    `;
    
    tab.onclick = function() {
        const panel = document.getElementById('floatingOrderPanel');
        panel.style.display = 'block';
        tab.remove();
    };
    
    document.body.appendChild(tab);
}

// ========================
// ORDER BUTTON MANAGEMENT
// ========================

// Add order button when line is created
function addOrderButton(line) {
    if (!line || line.isRange || orderButtons.has(line.id)) return;
    const order = ['buy', 'sell', 'ss', 'sl', 'target'];
    if (!order.includes(line.type)) {
        return;
    }
    
    const container = createOrderButton(line);
    if (!container) return;

    // ✅ If line is hidden, visually disable/hide the button
    if (line.hidden) {
        const button = container.querySelector('.order-btn');
        if (button) {
            button.classList.add('disabled');
            button.style.opacity = '0.5';
            button.title = 'Line is hidden - Click "👁️ Show" in actionLines panel to enable';
        }
    }
    
    orderButtons.set(line.id, container);
    updateOrderPanel();

    // ✅ NEW: Double panel width when first button is added
    if (orderButtons.size === 1) {
        doubleOrderPanelWidth();
    }
    
    // Restore saved lots
    restoreLotsForLine(line.id);
    
    // Show panel if hidden
    const panel = document.getElementById('floatingOrderPanel');
    if (panel && panel.style.display === 'none') {
        panel.style.display = 'block';
        const tab = document.getElementById('orderPanelTab');
        if (tab) tab.remove();
    }
}

// Add this function to toggle order button visibility when line is toggled
function updateOrderButtonVisibility(lineId, isHidden) {
    const container = getOrderButtonContainer(lineId);
    if (!container) return;
    
    const button = container.querySelector('.order-btn');
    if (!button) return;
    
    if (isHidden) {
        button.classList.add('disabled');
        button.style.opacity = '0.5';
        button.title = 'Line is hidden - Click "👁️ Show" in actionLines panel to enable';
    } else {
        button.classList.remove('disabled');
        button.style.opacity = '1';
        button.title = `Click to place ${button.dataset.lineType} order`;
    }
}


// Create order button element
function createOrderButton(line) {
    if (!line || line.isRange || orderButtons.has(line.id)) return;

    const container = document.createElement('div');
    container.className = 'order-btn-container';
    container.dataset.lineId = line.id;
    
    // Create lots label
    const currentLots = line?.lots ?? 1;

    const lotsLabel = document.createElement('div');
    lotsLabel.className = 'lots-label';
    lotsLabel.title = 'Click to edit | Scroll wheel to adjust';

    lotsLabel.innerHTML = `
        <div class="lots-text">LOTS</div>
        <div class="lots-value" id="lotsValue_${line}">${currentLots}</div>
        <div class="lots-hint">Scroll to adjust</div>
    `;
    
    // Add click event for manual input
    lotsLabel.addEventListener('click', function(e) {
        e.preventDefault();
        e.stopPropagation();
        setLotsManually(line.id);
    });
    
    // Add mouse wheel event
    lotsLabel.addEventListener('wheel', function(e) {
        e.preventDefault();
        e.stopPropagation();
        adjustLots(line.id, e.deltaY < 0 ? 1 : -1);
    }, { passive: false });

    const button = document.createElement('button');
    button.className = `order-btn ${line.type}`;
    button.dataset.lineId = line.id;
    button.dataset.lineType = line.type;
    button.dataset.price = line.price || line.topPrice;
    button.dataset.lots = '1';
    button.dataset.symbol = symbolKey;
    button.dataset.timeframe = currentTimeframe;
    
    // Button text based on line type
    const buttonText = getOrderButtonText(line.type);
    const price = line.isRange ?
        `${safeToFixed(line.bottomPrice)}-${safeToFixed(line.topPrice)}` : 
        safeToFixed(line.price);
    
    button.innerHTML = `
        <div>${buttonText}</div>
        <div class="price">₹${Math.round(price)}</div>
    `;
    
    // Click event
    button.onclick = function(e) {
        e.stopPropagation();

        // ✅ Prevent clicking if line is hidden
        if (line.hidden) {
            showNotification(`⚠️ Cannot place order - line is hidden. Click "👁️ Show" in actionLines panel first.`, 'warning');
            return;
        }

        sendOrderToExchange(line);
    };
    
    // Right-click for quantity
    button.oncontextmenu = function(e) {
        e.preventDefault();
        changeOrderQuantity(line.id);
        return false;
    };

    // ✅ NEW: Cancel button
    let cancelBtn = document.createElement('button');
    cancelBtn.className = 'cancel-btn';
    cancelBtn.innerHTML = '✕';
    cancelBtn.title = 'Cancel order';
    cancelBtn.onclick = function(e) {
        e.stopPropagation();
        cancelOrderLine(line.id);
    };
    
    cancelBtn.addEventListener('mouseleave', function() {
        // Remove tooltip
        if (this.tooltip && this.tooltip.parentElement) {
            this.tooltip.remove();
        }
    });
    
    // Append all elements
    container.appendChild(lotsLabel);
    container.appendChild(button);
    container.appendChild(cancelBtn); // ✅ Add cancel button
    
    return container;
}

// Cancel order line
function cancelOrderLine(lineId) {
    const line = actionLines[lineId];

    if (!line || !line.price) return;

    // Confirm cancellation
    if (confirm(`Cancel ${lineId.toUpperCase()} order at ₹${line.price.toFixed(2)}?`)) {
        // Send cancellation to WebSocket
        sendOrderCancellation(lineId, line.price);

        // Visual feedback
        showTkinterNotification(
            `🚫 ${lineId.toUpperCase()} order cancelled`,
            'warning',
            3000
        );
        console.log(`❌ Order line ${lineId} cancelled`);
    }
}

// Send order cancellation to WebSocket
function sendOrderCancellation(type, price) {
    const payload = {
        action_type: "ORDER_CANCELLED",
        type: type,
        price: price,
    };
    
    console.log('📤 Sending ORDER_CANCELLED:', payload);
    sendWS(payload);
}

// Get button text (abbreviated)
function getOrderButtonText(type) {
    const textMap = {
        'buy': 'BUY',
        'sell': 'SELL',
        'short': 'SS',
        'sl': 'SL',
        'target': 'TGT'
    };
    return textMap[type] || type.toUpperCase();
}

// Remove order button when line is deleted
function removeOrderButton(lineId) {
    if (orderButtons.has(lineId)) {
        orderButtons.delete(lineId);
        updateOrderPanel();
    }
    
    // Hide panel if no buttons left
    if (orderButtons.size === 0) {
        hideOrderPanel();
    }
}

// Double the order panel width
function doubleOrderPanelWidth() {
    const panel = document.getElementById('floatingOrderPanel');
    if (!panel) return;
    
    // Get current width
    let currentWidth = parseFloat(panel.style.width) || 
                      parseInt(getComputedStyle(panel).width) || 70;
    
    // Double the width (but cap at a maximum)
    const newWidth = Math.min(140, currentWidth * 2); // Max 140px
    
    // Apply new width
    panel.style.width = newWidth + 'px';
    
    // Save to state
    saveOrderPanelState();
    
    console.log(`📏 Order panel width adjusted to ${newWidth}px`);
}

// Reset order panel to default width
function resetOrderPanelWidth() {
    const panel = document.getElementById('floatingOrderPanel');
    if (!panel) return;
    
    // Reset to default width (doubled)
    panel.style.width = '140px';  // CHANGED from '70px' to '140px'
    
    // Save to state
    saveOrderPanelState();
    
    console.log('📏 Order panel width reset to default (140px)');
}

// Restore order buttons from existing actionLines
function restoreOrderButtons() {
    console.log('🔄 Restoring order buttons...');

    // Loop through action_lines
    Object.entries(actionLines).forEach(([type, line]) => {
        if (line && line.price && !line.hidden) {
            addOrderButton({
                id: type,
                type: type,
                price: line.price,
                alert: line.alert,
                lock: line.lock,
                hidden: line.hidden,
                isRange: false,
                lots: line.lots || 1
            });
        }
    });
    console.log(`✅ Restored ${orderButtons.size} order buttons`);
}

// Change order quantity (right-click)
function changeOrderQuantity(lineId) {
    const currentQty = 1; // Default quantity
    const newQty = prompt('Enter quantity (1-100):', currentQty);
    
    if (!newQty || isNaN(newQty) || newQty < 1 || newQty > 100) {
        alert('Please enter a valid quantity between 1 and 100');
        return;
    }
    
    const button = orderButtons.get(lineId);
    if (button) {
        const qtyElement = button.querySelector('.quantity');
        if (qtyElement) {
            qtyElement.textContent = newQty;
        }
    }
}

// ========================
// ORDER EXECUTION
// ========================

// Send order to exchange via WebSocket
function sendOrderToExchange(line) {
    // Get the order button container
    const container = getOrderButtonContainer(line.id);
    if (!container) return;
    
    // Get lots from button data
    const button = container.querySelector('.order-btn');
    const lots = parseInt(button?.dataset.lots) || 1;
    const price = button?.dataset.price || line.price;

    // ✅ Show "sending" notification (blue) Duplicating notification
    //showTkinterNotification(
    //    `📤 Sending ${line.type} order (${lots} lot${lots !== 1 ? 's' : ''})...`,
    //    'info',
    //    8000
    //);
    
    // Prepare order data
    const orderData = {
        action_type: 'PLACE_ORDER',
        type: line.type,            //.toLowerCase()
        price: line.isRange ? {
            top: line.topPrice,
            bottom: line.bottomPrice
        } : price,
        lots: lots, // ✅ Include lots
        timestamp: Date.now(),
        lineId: line.id,
        alert: line.alert || false,
        lock: line.lock || false,
        hidden: line.hidden || false,
        isRange: line.isRange || false,
        mode: tradingMode.toLowerCase() // ✅ Include mode in lowercase
    };
    
    //console.log('📤 Sending order to exchange:', orderData);
    
    // Visual feedback
    showOrderConfirmation(line, lots);

    // Visual feedback on button
    updateOrderButtonStatus(line.id, 'pending');
    
    // Send via WebSocket
    sendWS(orderData);
}



// Handle order response
function handleOrderResponse(response) {
    console.log('📥 Order response:', response);
    
    if (response.status === 'success') {
        showNotification(`✅ Order placed! ID: ${response.orderId}`, 'success');
    } else {
        showNotification(`❌ Order failed: ${response.message}`, 'error');
    }
}

// Show order confirmation
function showOrderConfirmation(line, lots = 1) {
    const container = getOrderButtonContainer(line.id);
    if (container) {
        const button = container.querySelector('.order-btn');
        if (button) {
            // Visual feedback - button pulse
            button.style.animation = 'none';
            setTimeout(() => {
                button.style.animation = 'orderPulse 0.5s';
            }, 10);
            
            // Revert after animation
            setTimeout(() => {
                button.style.animation = '';
            }, 500);
        }
    }
    
    // Show notification with lots
    showNotification(`📤 Sending ${line.type} order (${lots} lot${lots !== 1 ? 's' : ''})...`, 'info');
}



// Show notification
function showNotification(message, type = 'info') {
    const notification = document.createElement('div');
    notification.className = `order-notification ${type}`;
    notification.textContent = message;
    notification.style.cssText = `
        position: fixed;
        bottom: 20px;
        right: 20px;
        background: ${type === 'success' ? '#4caf50' : type === 'error' ? '#ef5350' : '#2962FF'};
        color: white;
        padding: 12px 16px;
        border-radius: 6px;
        box-shadow: 0 4px 12px rgba(0,0,0,0.2);
        z-index: 10000;
        animation: slideUp 0.3s ease;
        max-width: 300px;
        font-size: 13px;
    `;
    
    document.body.appendChild(notification);
    
    setTimeout(() => {
        if (notification.parentElement) {
            notification.remove();
        }
    }, 3000);
}    

function getQueryParam(name) {
    const url = new URL(window.location.href);
    return url.searchParams.get(name);
}

function timeframeToSeconds(tf) {
    if (tf.endsWith("m")) return parseInt(tf) * 60;
    if (tf.endsWith("h")) return parseInt(tf) * 3600;
    if (tf.endsWith("d")) return parseInt(tf) * 86400;
    return 60; // fallback
}


// this function alculation EMA
function calculateEMA(data, period) {
    console.log("📤📤📤📤📤📤📤📤📤📤📤EMA DATA>>>>>>>>>",data,period)
    if (data.length < period) return [];
    
    const multiplier = 2 / (period + 1);
    const emaData = [];
    
    // Calculate SMA for first value
    let sum = 0;
    for (let i = 0; i < period; i++) {
        sum += data[i].close;
    }
    let ema = sum / period;
    
    emaData.push({
        time: data[period - 1].time,
        value: ema
    });
    
    // Calculate EMA for subsequent values
    for (let i = period; i < data.length; i++) {
        ema = (data[i].close - ema) * multiplier + ema;
        emaData.push({
            time: data[i].time,
            value: ema
        });
    }
    
    return emaData;
}

function updateChartWatermark(symbol) {
    if (!chart) {
        console.warn('Chart not available yet');
        return;
    }
    
    const isDarkModeCurrently = isDarkMode || document.body.classList.contains('dark-mode');
    const fontSize = getWatermarkFontSize(symbol);
    
    //console.log('Updating watermark to:', symbol);
    
    chart.applyOptions({
        watermark: {
            text: symbol,
            visible: true,
            fontSize: fontSize,
            horzAlign: 'center',
            vertAlign: 'center',
            color: isDarkModeCurrently ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.1)'
        }
    });
}

function getWatermarkFontSize(symbol) {
    if (!symbol) return 64;
    const length = symbol.length;
    
    if (length <= 6) return 64;
    if (length <= 10) return 56;
    if (length <= 15) return 48;
    if (length <= 20) return 40;
    return 32;
}

// Handle order status messages from Tkinter
function handleOrderStatus(msg) {
    const status = msg.status; // 'pending', 'filled', 'rejected', 'cancelled'
    const orderId = msg.order_id;
    const lineId = msg.line_id;
    const message = msg.message;
    const lots = msg.lots;
    const price = msg.price;
    const orderType = msg.order_type;
    
    // Show appropriate notification
    switch(status) {
        case 'filled':
            showTkinterNotification(
                `✅ ${orderType} order filled: ${lots} lots @ ₹${price}`,
                'success',
                5000
            );
            updateOrderButtonStatus(lineId, 'filled');
            break;
            
        case 'rejected':
            showTkinterNotification(
                `❌ Order rejected: ${message}`,
                'error',
                5000
            );
            updateOrderButtonStatus(lineId, 'rejected');
            break;
            
        case 'pending':
            showTkinterNotification(
                `⏳ Order pending: ${lots} lots @ ₹${price}`,
                'info',
                3000
            );
            updateOrderButtonStatus(lineId, 'pending');
            break;
            
        case 'cancelled':
            showTkinterNotification(
                `🚫 Order cancelled: ${message}`,
                'warning',
                4000
            );
            updateOrderButtonStatus(lineId, 'cancelled');
            break;
    }
    
    // Log to console
    console.log(`📊 Order ${status}: ${orderType} ${lots} lots @ ${price} - ${message}`);
}

// Update order button visual status
function updateOrderButtonStatus(lineId, status) {
    const container = getOrderButtonContainer(lineId);
    if (!container) return;
    
    const button = container.querySelector('.order-btn');
    if (!button) return;
    
    // Reset previous status classes
    button.classList.remove('status-pending', 'status-filled', 'status-rejected', 'status-cancelled');
    
    // Add new status class
    button.classList.add(`status-${status}`);
    
    // Update visual based on status
    switch(status) {
        case 'pending':
            button.style.opacity = '0.7';
            button.style.boxShadow = '0 0 0 2px rgba(255, 152, 0, 0.5)';
            button.title = '⏳ Order pending...';
            break;
            
        case 'filled':
            button.style.opacity = '0.9';
            button.style.boxShadow = '0 0 0 2px rgba(38, 166, 154, 0.5)';
            button.title = '✅ Order filled';
            // Pulse animation
            button.style.animation = 'pulseGreen 0.5s ease';
            setTimeout(() => button.style.animation = '', 500);
            break;
            
        case 'rejected':
            button.style.opacity = '0.6';
            button.style.boxShadow = '0 0 0 2px rgba(239, 83, 80, 0.5)';
            button.title = '❌ Order rejected';
            // Shake animation
            button.style.animation = 'shake 0.5s ease';
            setTimeout(() => button.style.animation = '', 500);
            break;
            
        case 'cancelled':
            button.style.opacity = '0.5';
            button.style.boxShadow = '0 0 0 2px rgba(158, 158, 158, 0.5)';
            button.title = '🚫 Order cancelled';
            break;
            
        default:
            button.style.opacity = '1';
            button.style.boxShadow = '';
            button.title = `Click to place ${button.dataset.lineType} order`;
    }
}



// ========================
// LINE SYNCHRONIZATION FUNCTIONS
// ========================



// Create price line from server data
function createPriceLineFromServer(type, id, price, alert, lock, hidden, lots,send_to_ws = true) {
    console.log("🔒🔒🔒🔒🔒🔒🔒🔒🔒🔒🔒🔒🔒🔒",type, id, price, hidden, alert, lots)

    if (!type || !price) return null;

    // 🔒 Prevent duplicate actionLines
    if (actionLines[type] && actionLinesRuntime[type]) {
        console.log(`⚠️ Line ${type} ${price} already exists. Updating instead.`);
        updateLinePriceInputWithLineLabel(type, price,send_to_ws);
        return actionLines[type];
    }

    // Create the line on chart (if not hidden)
    let lineObject = null;
    if (!hidden) {
        const priceLine = {
            price: price,
            color: lineColors[type],
            lineWidth: 2,
            lineStyle: LightweightCharts.LineStyle.Dashed,
            axisLabelVisible: true,
            title: getLineLabel(type),
        };
        console.log("🔒🔒🔒🔒🔒🔒🔒🔒🔒🔒🔒🔒🔒🔒",type, getLineLabel(type))
        lineObject = candlestickSeries.createPriceLine(priceLine);

        // Store runtime object
        actionLinesRuntime[type] = lineObject;
    }

    // Store persistent data
    actionLines[type] = {
        price: price,
        alert: alert,
        lock: lock,
        hidden: hidden,
        lots: lots || 1,
    };

    // Add order button (if not hidden)
    addOrderButton({
        id: type,
        type: type,
        price: price,
        alert: alert,
        lock: lock,
        hidden: hidden,
        isRange: false,
        lots: lots || 1
    });
    updateLinesPanel();
    updateButtonStates();

    if (lots && lots > 1) {
        updateLotsDisplay(type, lots);
    }
    return actionLines[type];
}

function formatNumber(num) {
    if (num >= 10000000) { // 1 Crore+
        return (num / 10000000).toFixed(2) + ' Cr';
    } else if (num >= 100000) { // 1 Lakh+
        return (num / 100000).toFixed(2) + ' L';
    } else if (num >= 1000) { // 1 Thousand+
        return (num / 1000).toFixed(2) + ' K';
    }
    return num.toString();
}


// Handle individual line added
function handleLineAdded(msg) {
    const { type, price, top, bottom, isRange = false, id = null, hidden = false, alert = false, lock = false ,lots=1} = msg;
    console.log("⚠️⚠️⚠️⚠️⚠️⚠️⚠️⚠️⚠️⚠️⚠️⚠️⚠️⚠️⚠️⚠️⚠️⚠️⚠️⚠️%%%%%%%%%%%:::",type, price, top, bottom, isRange, id, hidden, alert,lots)
    
    if (isRange) {
        addRangeLine(msg.bottomPrice, msg.topPrice, msg.id, msg.alert, msg.lock, msg.hidden);
    } else {
        createPriceLineFromServer(type, id, price, alert, lock, hidden, lots);
    }
    
    updateLinesPanel();
    updateButtonStates();
}

// Handle line updated (moved)
function handleLineUpdated(msg) {
    console.log("🔥 handleLineUpdated CALLED DURING INIT?", isChartInitializing);
    console.log("⚠️⚠️⚠️⚠️⚠️⚠️⚠️⚠️⚠️⚠️handleLineUpdated function>>>>>>>>>>>>>>>>>>>",msg)
    const { id, type, price, top, bottom, isRange = false } = msg;

    // =========================
    // RANGE UPDATE
    // =========================
    if (isRange) {
        const range = ranges[id];
        const runtime = rangesRuntime[id];

        if (!range) {
            console.warn(`⚠️ Range ${id} not found for update`);
            return;
        }

        // Update stored values
        range.top = top;
        range.bottom = bottom;

        // Update chart series
        if (runtime && runtime.series && runtime.series.length >= 2) {
            runtime.series[0].setData([
                { time: allCandlestickData[0].time, value: bottom },
                { time: allCandlestickData.at(-1).time, value: bottom }
            ]);

            runtime.series[1].setData([
                { time: allCandlestickData[0].time, value: top },
                { time: allCandlestickData.at(-1).time, value: top }
            ]);
        }
        saveRangesToStorage();
    }

    // =========================
    // ACTION LINE UPDATE
    // =========================
    else {
        const line = actionLines[type];
        const lineObject = actionLinesRuntime[type];

        if (!line) {
            console.warn(`⚠️ Line ${type} not found for update`);
            return;
        }

        // Update stored price
        line.price = price;

        // Remove old chart line
        if (lineObject) {
            candlestickSeries.removePriceLine(lineObject);
        }

        // Create new price line
        console.warn("⚠️🔥 Line ${type} not found for update",type,getLineLabel(type))
        const newLineObject = candlestickSeries.createPriceLine({
            price: price,
            color: lineColors[type],
            lineWidth: 2,
            lineStyle: LightweightCharts.LineStyle.Dashed,
            axisLabelVisible: true,
            title: getLineLabel(type),
        });

        actionLinesRuntime[type] = newLineObject;

        // Save to localStorage
        saveUpdateLineKeyToStorage(type,"price",price);
    }

    // Update UI
    updateLinesPanel();
    updateButtonStates();
}


// Handle line deleted
function handleLineDeleted(msg) {
    const { id } = msg;
    console.log("⚠️⚠️⚠️⚠️⚠️ ");
    removeActionLine(id); // Use existing removeActionLine function
}

// Handle line hidden/shown 
function handleLineHidden(msg) {
    const { id, hidden, isRange = false, type } = msg;

    if (isRange) {
        if (ranges[id]) {
            toggleLineVisibility(id, true);
        }
    } else {
        if (actionLines[type]) {
            toggleLineVisibility(type, false);
        }
    }
}

// Toggle alert for a line
function toggleLineAlert(lineType) {
    // Check if line exists
    if (!actionLines[lineType] || !actionLines[lineType].price) {
        console.warn(`⚠️ No ${lineType} line found to toggle alert`);
        return;
    }

    // Toggle alert state
    if (actionLines[lineType].alert) {
        disableActionLineAlert(lineType);
    } else {
        openAlertSettings(lineType);
    }    
}



// Toggle lock for a line
function toggleLineLock(type,send_ws = true) {
    console.log("toggleLineLock button pessed",type)
    // Check if line exists
    if (!actionLines[type] || !actionLines[type].price) {
        console.warn(`⚠️ No ${type} line found to toggle lock`);
        return;
    }

    console.log("lockkkkkkkkkkkkkkkkk",actionLines[type].lock,send_ws)
    actionLines[type].lock = !actionLines[type].lock
    console.log("lockddddddddddddd",actionLines[type].lock,send_ws)
    // const text = actionLines[type].lock ? "LOCK" : "UN_LOCK";

    // Toggle lock state
    if (actionLines[type].lock) {
        // actionLines[type].lock = false;
    } else {
        // actionLines[type].lock = true;
        // update actionLines in storage
    }
    // Save to localStorage
    saveUpdateLineKeyToStorage(type,"lock",actionLines[type].lock, false);

    // Update UI
    updateLinesPanel();
    if (send_ws) {
        // Send WebSocket notification
        sendWS({
            action_type : "TOGGLE_LOCK",
            chart_object: "action_lines",                           // "action_lines", "simple_lines", "trend_lines", "indicators"
            object_id   : type,
            data_field  : "lock",
            lock        : actionLines[type].lock
        });
    }
    console.log(`lock/unlock  for ${type} at ₹${actionLines[type].price}`,actionLines[type].lock);
}

// Check for price alerts
function checkPriceAlerts(currentPrice) {
    if (!currentPrice) return;

    const threshold = 0.5; // adjust if needed

    // =========================
    // Action line alerts
    // =========================
    Object.entries(actionLines).forEach(([type, line]) => {
        if (!line || !line.alert || line.hidden) return;

        const linePrice = line.price;

        let triggered = false;

        if (type === 'buy' && currentPrice >= linePrice + threshold) {
            triggered = true;
        }
        else if (type === 'sell' && currentPrice <= linePrice - threshold) {
            triggered = true;
        }
        else if (type === 'ss' && currentPrice <= linePrice - threshold) {
            triggered = true;
        }
        else if (type === 'sl' && currentPrice <= linePrice - threshold) {
            triggered = true;
        }
        else if (type === 'target' && currentPrice >= linePrice + threshold) {
            triggered = true;
        }

        if (triggered) {
            triggerLineAlert(type, linePrice);
            line.alert = false;
            // Save to localStorage
            saveUpdateLineKeyToStorage(type,"alert",false);
        }
    });

    // =========================
    // Range alerts
    // =========================
    Object.entries(ranges).forEach(([id, range]) => {
        if (!range || !range.alert || range.hidden) return;

        const bottom = range.bottom - threshold;
        const top = range.top + threshold;

        if (currentPrice >= bottom && currentPrice <= top) {
            triggerRangeAlert(id, range.top, range.bottom);
            range.alert = false;
            saveRangesToStorage();
        }
    });
}



// Visual feedback for line alert
function flashLine(line) {
    if (!line.lineObject || !line.alert) return;
    console.log("<*check Double Entry Price Line Label** func flashLine +++++++++++++++++++++>")
    
    const originalColor = lineColors[line.type];
    const flashColor = '#FF5252';
    
    // Flash 3 times
    let flashCount = 0;
    const flashInterval = setInterval(() => {
        line.lineObject.applyOptions({
            color: flashCount % 2 === 0 ? flashColor : originalColor
        });
        
        flashCount++;
        if (flashCount >= 6) { // 3 flashes (on-off-on-off-on-off)
            clearInterval(flashInterval);
            line.lineObject.applyOptions({
                color: originalColor
            });
        }
    }, 200);
}

// Show alert notification
function showAlertNotification(message, type = 'info') {
    // Remove existing notifications if too many
    const existingNotifications = document.querySelectorAll('.alert-notification');
    if (existingNotifications.length > 3) {
        existingNotifications[0].remove();
    }
    
    // Create notification element
    const notification = document.createElement('div');
    notification.className = `alert-notification ${type}`;
    notification.innerHTML = `
        <span class="alert-indicator"></span>
        <span class="alert-text">${message}</span>
        <button class="alert-close" onclick="this.parentElement.remove()">✕</button>
    `;
    
    document.body.appendChild(notification);
    
    // Auto-remove after 5 seconds
    setTimeout(() => {
        if (notification.parentElement) {
            notification.remove();
        }
    }, 5000);
}

// Play alert sound
function playAlertSound() {
    try {
        // Create simple beep sound
        const audioContext = new (window.AudioContext || window.webkitAudioContext)();
        const oscillator = audioContext.createOscillator();
        const gainNode = audioContext.createGain();
        
        oscillator.connect(gainNode);
        gainNode.connect(audioContext.destination);
        
        oscillator.frequency.value = 800;
        oscillator.type = 'sine';
        
        gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.5);
        
        oscillator.start(audioContext.currentTime);
        oscillator.stop(audioContext.currentTime + 0.5);
    } catch (e) {
        console.log('Audio not supported or blocked:', e);
    }
}

// Start/Stop alert checking
function startAlertChecking() {
    if (alertCheckInterval) return;
    
    // Check alerts every 2 seconds
    alertCheckInterval = setInterval(() => {
        checkPriceAlerts();
    }, 2000);
    
    console.log('🔔 Alert checking started');
}

function stopAlertChecking() {
    if (alertCheckInterval) {
        clearInterval(alertCheckInterval);
        alertCheckInterval = null;
        console.log('🔔 Alert checking stopped');
    }
}

function debouncedUpdateOverlays() {
    if (overlayUpdateTimeout) {
        clearTimeout(overlayUpdateTimeout);
    }
}


function updateTimeframeButtons(activeTimeframe) {
    document.querySelectorAll('.timeframe-btn').forEach(btn => {
        btn.classList.remove('active');
        if (btn.textContent.toLowerCase() === activeTimeframe.toLowerCase() || 
            btn.textContent === activeTimeframe) {
            btn.classList.add('active');
        }
    });
}

// Create volume/RSI panel toggle button
function createVolumePanelToggle() {
    const chartContainer = document.getElementById('chart');
    if (!chartContainer) return;
    
    // Remove existing button if any
    const existingBtn = document.getElementById('volumePanelToggle');
    if (existingBtn) existingBtn.remove();
    
    const toggleBtn = document.createElement('button');
    toggleBtn.id = 'volumePanelToggle';
    toggleBtn.className = 'volume-toggle-btn';
    toggleBtn.innerHTML = '📊';
    toggleBtn.title = 'Toggle Volume/RSI Panel';
    
    // Position at left side, top of volume area
    toggleBtn.style.cssText = `
        position: absolute;
        left: 10px;
        bottom: 50px; /* Position at top of volume area */
        z-index: 1000;
        background: #2962FF;
        color: white;
        border: none;
        border-radius: 4px;
        width: 30px;
        height: 30px;
        cursor: pointer;
        font-size: 16px;
        display: flex;
        align-items: center;
        justify-content: center;
        box-shadow: 0 2px 6px rgba(0,0,0,0.2);
        transition: all 0.2s;
    `;
    
    // Add dark mode styles
    if (isDarkMode) {
        toggleBtn.style.background = '#7c7fff';
    }
    
    toggleBtn.onclick = toggleVolumePanel;
    toggleBtn.onmouseover = function() { this.style.transform = 'scale(1.1)'; };
    toggleBtn.onmouseout = function() { this.style.transform = 'scale(1)'; };
    
    chartContainer.appendChild(toggleBtn);
}

// Toggle volume/RSI panel visibility

function toggleVolumePanel() {
    // Toggle all three
    volumeVisible = !volumeVisible;
    openInterestVisible = volumeVisible; // Keep them in sync
    rsiVisible = volumeVisible; // Keep them in sync
    
    // Update series visibility
    if (volumeSeries) {
        volumeSeries.applyOptions({ visible: volumeVisible });
    }
    
    if (openInterestSeries) {
        openInterestSeries.applyOptions({ visible: openInterestVisible });
    }
    
    if (rsiSeries) {
        rsiSeries.applyOptions({ visible: rsiVisible });
    }
    
    // Update button icon
    const toggleBtn = document.getElementById('volumePanelToggle');
    if (toggleBtn) {
        toggleBtn.innerHTML = volumeVisible ? '📊' : '👁️';
        toggleBtn.title = volumeVisible ? 'Hide Volume/RSI Panel' : 'Show Volume/RSI Panel';
        
        // Visual feedback
        toggleBtn.style.background = volumeVisible ? 
            (isDarkMode ? '#7c7fff' : '#2962FF') : 
            (isDarkMode ? '#2d3241' : '#787B86');
    }
    
    // Save preference
    localStorage.setItem('volumePanelVisible', volumeVisible);
}

// Reset order panel position
function resetOrderPanelPosition() {
    const panel = document.getElementById('floatingOrderPanel');
    if (!panel) return;
    
    // Reset to default position
    panel.style.left = 'auto';
    panel.style.top = '100px';
    panel.style.right = '20px';
    panel.style.width = '60px';
    panel.style.height = 'auto';
    orderPanelMinimized = false;
    
    // Update UI
    panel.classList.remove('minimized');
    const toggleBtn = document.getElementById('orderPanelToggle');
    if (toggleBtn) {
        toggleBtn.textContent = '−';
        toggleBtn.title = 'Minimize panel';
    }
}

// Clear floating order panel
function clearFloatingOrderPanel() {
    console.log('🗑️ Clearing floating order panel...');
    // Clear all order buttons
    orderButtons.clear();
    
    // Clear the panel content
    const content = document.getElementById('orderPanelContent');
    if (content) {
        content.innerHTML = '';
    }
    
    // Reset panel width to default
    resetOrderPanelWidth();

    // Reset panel position
    resetOrderPanelPosition();

    // Update the panel display
    updateOrderPanel();
    
    console.log('🗑️ Floating order panel cleared for new chart');
}

// Add a function to clean up temp storage after chart is fully loaded
function cleanupTempStorage() {
    // Remove temp storage after a delay to ensure it's been used
    setTimeout(() => {
        localStorage.removeItem('tempOrderLots');
        localStorage.removeItem('tempOrderLotsByType');
        console.log('🧹 Cleaned up temp order lots storage');
    }, 3000);
}

function setupLiveModeListeners() {
    console.log("⚠️⚠️⚠️ttttt⚠️⚠️⚠️⚠️⚠️⚠️⚠️handleLineUpdated function>>>>>>>>>>>>>>>>>>>",activeLiveLine)
    const chartContainer = document.getElementById('chart');
    const priceIndicator = document.getElementById('priceIndicator');

    if (activeLiveLine === null) return;
    const type = activeLiveLine.type;
    const line = actionLines[type];
    if (line.lock) return;
    
    // Store last crosshair move data
    let lastCrosshairData = null;
    
    // Update crosshair data when mouse moves
    chart.subscribeCrosshairMove((param) => {
        lastCrosshairData = param;
        if (param.point) {
            const price = candlestickSeries.coordinateToPrice(param.point.y);
            handleCrosshairMove(param, price);
        }
        updateLeftSignals();
        
        // Show price indicator during LIVE mode
        if (isLiveMode && param.point && !isMousePressed && !tooltipEnabled) {
            showPriceIndicator(param.point.x, param.point.y, param);
        }
    });
    
    // Mouse down event - start dragging
    chartContainer.addEventListener('mousedown', (e) => {
        console.log("⚠️ isLiveMode || !activeLiveLine>>>>>>>>>>>>>>>>>>>",isLiveMode ,activeLiveLine)
        if (!isLiveMode || !activeLiveLine) return;
        
        isMousePressed = true;
        e.preventDefault();
        
        // Hide price indicator and show instruction
        priceIndicator.style.display = 'none';
        showLiveInstruction("📈 Live mode enabled for ");
        
        // Get price from last crosshair data
        if (lastCrosshairData && lastCrosshairData.seriesData && lastCrosshairData.seriesData.size > 0) {
            const candleData = lastCrosshairData.seriesData.get(candlestickSeries);
            if (candleData) {
                updateLineToPrice(candleData.close);
            }
        }
    });
    
    // Mouse move event - update while dragging
    chartContainer.addEventListener('mousemove', (e) => {
        if (!isLiveMode || !activeLiveLine || !isMousePressed) return;
        
        e.preventDefault();
        
        // Get mouse position relative to chart
        const rect = chartContainer.getBoundingClientRect();
        const mouseX = e.clientX - rect.left;
        const mouseY = e.clientY - rect.top;
    });
    
}



function showPriceIndicator(x, y, param) {
    //if (!isLiveMode || isMousePressed) return;
    
    const priceIndicator = document.getElementById('priceIndicator');
    const chartContainer = document.getElementById('chart');
    const rect = chartContainer.getBoundingClientRect();
    
    // Get price from the crosshair move parameter
    let price = null;
    
    if (param && param.seriesData && param.seriesData.size > 0) {
        // Try to get price from candlestick series
        const candleData = param.seriesData.get(candlestickSeries);
        // console.log("function showPriceIndicator(x, y, param)",candleData)
        // add code to plot ema or indicators
    }
    
    // If we have a price, show the indicator
    if (param.point) {
        const price = candlestickSeries.coordinateToPrice(param.point.y) ;
        priceIndicator.textContent = `₹${price.toFixed(2)}`;
        priceIndicator.style.left = (x + 10) + 'px';
        priceIndicator.style.top = (y - 20) + 'px';
        priceIndicator.style.display = 'block';
        
        // Position the indicator so it doesn't go off screen
        const indicatorWidth = priceIndicator.offsetWidth;
        const indicatorHeight = priceIndicator.offsetHeight;
        
        if (x + indicatorWidth + 10 > rect.width) {
            priceIndicator.style.left = (x - indicatorWidth - 10) + 'px';
        }
        
        if (y - indicatorHeight - 10 < 0) {
            priceIndicator.style.top = (y + 20) + 'px';
        }
    } else {
        priceIndicator.style.display = 'none';
    }
}


// update live via live mode
function updateLineToPrice(price_in_number_or_string) {
    console.log("📤📤📤📤📤📤📤📤📤📤📤📤📤📤📤📤📤📤📤📤📤📤📤📤 Sending RANGE_LINE_ADDED:",price_in_number_or_string)
    if (!activeLiveLine) return;

    let price = price_in_number_or_string;
    if (typeof price_in_number_or_string === "string") price = Number(price_in_number_or_string); 

    // =========================
    // RANGE DRAGGING
    // =========================
    if (activeLiveLine.isRange) {
        const rangeId = activeLiveLine.id;
        const range = ranges[rangeId];
        const runtime = rangesRuntime[rangeId];

        if (!range || !runtime) return;

        const height = range.top - range.bottom;

        if (liveRangePart === 'top') {
            range.top = parseFloat(price.toFixed(2));
        } else if (liveRangePart === 'bottom') {
            range.bottom = parseFloat(price.toFixed(2));
        } else {
            // dragging full range
            const mid = (range.top + range.bottom) / 2;
            const offset = price - mid;
            range.top += offset;
            range.bottom += offset;
        }

        // Update chart series
        if (runtime.series && runtime.series.length >= 2) {
            runtime.series[0].setData([
                { time: allCandlestickData[0].time, value: range.bottom },
                { time: allCandlestickData.at(-1).time, value: range.bottom }
            ]);

            runtime.series[1].setData([
                { time: allCandlestickData[0].time, value: range.top },
                { time: allCandlestickData.at(-1).time, value: range.top }
            ]);
        }
        saveRangesToStorage();
    }

    // =========================
    // ACTION LINE DRAGGING
    // =========================
    else {
        const type = activeLiveLine.type;
        const line = actionLines[type];
        const lineObject = actionLinesRuntime[type];

        if (!line) return;
        console.log("📤📤📤📤📤📤📤📤📤📤📤📤📤📤📤📤📤📤📤📤📤📤📤📤 Sending RANGE_LINE_ADDED:",type,line)

        // Update stored price
        line.price = parseFloat(price.toFixed(2));

        // Remove old line
        if (lineObject) {
            candlestickSeries.removePriceLine(lineObject);
        }

        // Create new price line
        const newLineObject = candlestickSeries.createPriceLine({
            price: parseFloat(line.price.toFixed(2)),
            color: lineColors[type],
            lineWidth: 2,
            lineStyle: LightweightCharts.LineStyle.Dashed,
            axisLabelVisible: true,
            title: getLineLabel(type),
        });

        actionLinesRuntime[type] = newLineObject;

        // Update order button price
        updateOrderButtonPrice(type, price.toFixed());

        // Save to localStorage
        saveUpdateLineKeyToStorage(type,"price",price);
    }

    // Update UI
    updateLinesPanel();
}






function toggleLiveMode(lineId, isRange = false) {

    const line = isRange
        ? ranges[lineId]
        : actionLines[lineId];

    // prevent live mode if locked
    if (line?.lock) {

    showLiveInstruction(
        '🔒 Unlock the line before enabling',
        5000
    );

    return;
}

    if (
        activeLiveLine &&
        (
            (!activeLiveLine.isRange && activeLiveLine.type === lineId) ||
            (activeLiveLine.isRange && activeLiveLine.id === lineId)
        )
    ) {
        activeLiveLine = null;
        isLiveMode = false;
        liveRangePart = null;

        hideLiveInstruction();
        updateLinesPanel();

        console.log("🛑 Live mode disabled");
        return;
    }

    // =========================
    // RANGE LIVE MODE
    // =========================
    if (isRange) {
        if (!ranges[lineId]) {
            console.warn(`⚠️ Range ${lineId} not found`);
            return;
        }

        activeLiveLine = {
            id: lineId,
            isRange: true
        };

        isLiveMode = true;
        liveRangePart = null;

        showLiveInstruction("Drag range or edges to adjust");

        console.log(`📦 Live mode enabled for range ${lineId}`);
    }

    // =========================
    // ACTION LINE LIVE MODE
    // =========================
    else {
        if (!actionLines[lineId] || !actionLines[lineId].price) {
            console.warn(`⚠️ Line ${lineId} not found`);
            return;
        }

        activeLiveLine = {
            type: lineId,
            isRange: false
        };

        isLiveMode = true;
        liveRangePart = null;

        showLiveInstruction(`Drag to adjust ${getLineLabel(lineId)} line`);

        console.log(`📈 Live mode enabled for ${lineId}`);
    }

    updateLinesPanel();
    // Subscribe click when live mode is enabled
}



function showLiveInstruction(message, duration = 4000) {

    let instruction = document.getElementById('liveInstruction');

    // create if not exists
    if (!instruction) {

        instruction = document.createElement('div');

        instruction.id = 'liveInstruction';
        instruction.className = 'live-instruction';

        document.body.appendChild(instruction);
    }

    instruction.innerHTML = message;

    instruction.style.display = 'block';

    // clear old timer
    clearTimeout(instruction.hideTimer);

    instruction.hideTimer = setTimeout(() => {
        instruction.style.display = 'none';
    }, duration);
}


function hideLiveInstruction() {
    const instruction = document.getElementById('liveInstruction');
    instruction.style.display = 'none';
}
    



function toggleRangeFill(rangeId) {
    const range = ranges[rangeId];
    if (!range) return;

    range.fillEnabled = !range.fillEnabled;
    saveRangesToStorage();
    updateLinesPanel();
}

function toggleLineVisibility(lineTypeOrRangeId, isRange) {
    // delete only object means series and replot or create object or series
    console.log(`📦📦📦📦📦 Live mode enabled for range ${isRange}`);
    if (isRange) {
        const r = ranges[lineTypeOrRangeId];
        const runtime = rangesRuntime[lineTypeOrRangeId];

        if (!r) {
            console.warn(`⚠️ No range found with lineTypeOrRangeId ${lineTypeOrRangeId}`);
            return;
        }

        r.hidden = !r.hidden;

        if (r.hidden){
            if (runtime){
                candlestickSeries.removePriceLine(runtime.top);       // top is correct key
                candlestickSeries.removePriceLine(runtime.bottom);   // bottom is correct key
                rangesRuntime[lineTypeOrRangeId] = null;
            }

        } else {
            addRangeLine(r.bottomPrice, r.topPrice, lineTypeOrRangeId, r.alert, r.lock, false);
        }

        updateLinesPanel();
        saveRangesToStorage();
        sendWS({
            action_type : "VISIBILITY_UPDATED",
            chart_object: "range_lines",                            // "action_lines", "simple_lines", "trend_lines", "indicators"
            object_id   : lineTypeOrRangeId,
            data_field  : "hidden",
            hidden      : r.hidden,
        });
        
    } else {
        const line = actionLines[lineTypeOrRangeId];
        if (!line) {
            console.warn(`⚠️ No line found with lineTypeOrRangeId ${lineTypeOrRangeId}`);
            return;
        }
        line.hidden = !line.hidden;

        const lineObject = actionLinesRuntime[lineTypeOrRangeId];

        if (line.hidden){
            if (lineObject){
                candlestickSeries.removePriceLine(lineObject);
                actionLinesRuntime[lineTypeOrRangeId] = null;
            }
        } else {
            const priceLine = {
                price: line.price,
                color: lineColors[lineTypeOrRangeId],
                lineWidth: 2,
                lineStyle: LightweightCharts.LineStyle.Dashed,
                axisLabelVisible: true,
                title: getLineLabel(lineTypeOrRangeId),
            };

            actionLinesRuntime[lineTypeOrRangeId] = candlestickSeries.createPriceLine(priceLine);
        }

        updateLinesPanel();
        // update line.hidden to storage
        saveLinesToStorage(lineTypeOrRangeId);
        sendWS({
            action_type : "VISIBILITY_UPDATED",
            chart_object: "action_lines",                       // "action_lines", "simple_lines", "trend_lines", "indicators"
            object_id   : lineTypeOrRangeId,
            data_field  : "hidden",
            hidden      : line.hidden,
        });
    }
}


function changeTimeframe(timeframe) {
    if (!chart || !allCandlestickData) return;

    const timeScale = chart.timeScale();
    const visibleRange = timeScale.getVisibleRange();
    const logicalRange = chart.timeScale().getVisibleLogicalRange();

    console.log(`🔄 Changing timeframe from ${currentTimeframe} to ${timeframe}`);
    
    // Stop alert checking
    stopAlertChecking();
    
    // Update current timeframe
    currentTimeframe = timeframe;
    
    // Save the new timeframe immediately
    saveTimeframePreference();

    console.log("currentLots:555555555555555555");

    // ✅ STEP 1: Save current lots by TYPE + PRICE (not just ID)
    const currentLotsByType = {};
    orderButtons.forEach((container, lineId) => {
        const button = container.querySelector('.order-btn');
        if (button) {
            const lineType = button.dataset.lineType;
            const price = button.dataset.price;
            const lots = parseInt(button.dataset.lots) || 1;
            
            // Create a unique key: type + price
            const lotKey = `${lineType}_${price}`;
            currentLotsByType[lotKey] = lots;
        }
    });
    console.log("currentLotsByType:", currentLotsByType);

    // Save to localStorage temporarily
    if (Object.keys(currentLotsByType).length > 0) {
        localStorage.setItem('tempOrderLotsByType', JSON.stringify(currentLotsByType));
    }

    // Save current actionLines state

    // ✅ FIRST: Clear floating order panel BEFORE clearing actionLines
    // check weather to clear order panel and check save actionLines are needed or not
    // is there any need to remove actionLines and indicators
    // all above things decide in initChart or just remove indicators and remove candles
    // recalculate candle (tf) and indicators seris and plot in this function 
    // clearFloatingOrderPanel();
    
    document.querySelectorAll('.timeframe-btn').forEach(btn => {
        btn.classList.remove('active');
    });
    event.target.classList.add('active');
    const layout_id = savedLayoutID;
    
    initChart(timeframe,layout_id);

    console.log("✅✅✅✅✅✅✅✅✅✅✅✅✅✅✅✅✅✅✅✅✅",visibleRange,logicalRange)
    if (logicalRange) {
        chart.timeScale().setVisibleLogicalRange(logicalRange);
    }
}

function saveTimeframePreference() {
    const key = getStorageKey('timeframe');
    localStorage.setItem(key, currentTimeframe);
    console.log(`💾 Saved timeframe preference for ${symbolKey} (${savedLayoutID}): ${currentTimeframe}`);
}

function loadTimeframePreference() {
    const key = getStorageKey('timeframe');
    const saved = localStorage.getItem(key);
    return saved || '1m'; // Default to 1m
}

function updateTimeframeInfo(timeframe) {
    const timeframeInfo = document.getElementById('timeframeInfo');
    const displayNames = {
        '1m': '1 Minute',
        '3m': '3 Minutes',
        '5m': '5 Minutes',
        '10m': '10 Minutes',
        '15m': '15 Minutes',
        '1h': '1 Hour',
        '1d': 'Daily',
        '1wk': 'Weekly'
    };
    timeframeInfo.textContent = `${displayNames[timeframe] || timeframe} • ${allCandlestickData ? allCandlestickData.length : 0} candles`;
}

// Add this function with your other global functions
function findCandleByTime(time) {
    if (!allCandlestickData || allCandlestickData.length === 0) {
        console.log('❌ No candlestick data to search');
        return null;
    }
    
    // Try exact match first
    for (let i = 0; i < allCandlestickData.length; i++) {
        if (allCandlestickData[i].time === time) {
            //console.log(`✅ Found exact match at index ${i}`);
            return allCandlestickData[i];
        }
    }
    
    // If no exact match, find the closest candle (for interpolated positions)
    //console.log('🔍 No exact time match, finding closest...');
    let closestCandle = null;
    let smallestDiff = Infinity;
    
    for (let i = 0; i < allCandlestickData.length; i++) {
        const diff = Math.abs(allCandlestickData[i].time - time);
        if (diff < smallestDiff) {
            smallestDiff = diff;
            closestCandle = allCandlestickData[i];
        }
    }
    
    if (closestCandle) {
        //console.log(`✅ Using closest candle with time diff: ${smallestDiff}`);
        return closestCandle;
    }
    
    return null;
}

function handleCrosshairMove(param, price) {
    if (!tooltipEnabled) return;
    const priceStr = `${price.toFixed(2)}`
    const tooltip = document.getElementById('tooltip');
    const isDarkModeCurrent = isDarkMode || document.body.classList.contains('dark-mode');
    
    if (param.time && param.seriesData.size > 0) {
        const candleData = param.seriesData.get(candlestickSeries);
        const ema20Data = param.seriesData.get(ema20Series);
        const ema50Data = param.seriesData.get(ema50Series);
        const volumeData = param.seriesData.get(volumeSeries);
        const openInterestData = param.seriesData.get(openInterestSeries);
        
        if (candleData) {
            // ========== DEBUG: Check ALL data properties ==========
            const originalCandle = findCandleByTime(candleData.time);
            //console.log('🔍 DEBUG - originalCandle from our data:', originalCandle);

            const adjustedTimestamp = (param.time - 19800) * 1000;
            const date = new Date(adjustedTimestamp);
            let timeStr;
            
            if (currentTimeframe === '1wk') {
                timeStr = date.toLocaleString('en-IN', {
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric'
                });
            } else if (currentTimeframe === '1d') {
                timeStr = date.toLocaleString('en-IN', {
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric'
                });
            } else {
                timeStr = date.toLocaleString('en-IN', {
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit'
                });
            }
            
            const change = candleData.close - candleData.open;
            const changePercent = ((change / candleData.open) * 100).toFixed(2);
            const closeChangeClass = change >= 0 ? 'price-up' : 'price-down';
            const changeClass = change >= 0 ? 'price-up' : 'price-down';
            const changeSign = change >= 0 ? '+' : '';
            
            // Set text color based on dark mode
            const textColorClass = isDarkModeCurrent ? 'tooltip-value-dark' : 'tooltip-value-light';
            const openColorClass = isDarkModeCurrent ? 'tooltip-value-dark' : '';
            const emaColorClass = isDarkModeCurrent ? 'tooltip-value-dark' : '';
            const volumeColorClass = isDarkModeCurrent ? 'tooltip-value-dark' : '';
            const oiColorClass = isDarkModeCurrent ? 'tooltip-value-dark' : '';

            let html = `<div class="tooltip-time">${timeStr} | ${priceStr}</div>`;
            html += `<div class="tooltip-row">
                <span class="tooltip-label">Open:</span>
                <span class="tooltip-value ${openColorClass}">₹${candleData.open.toFixed(2)}</span>
            </div>`;
            html += `<div class="tooltip-row">
                <span class="tooltip-label">High:</span>
                <span class="tooltip-value price-up">₹${candleData.high.toFixed(2)}</span>
            </div>`;
            html += `<div class="tooltip-row">
                <span class="tooltip-label">Low:</span>
                <span class="tooltip-value price-down">₹${candleData.low.toFixed(2)}</span>
            </div>`;
            html += `<div class="tooltip-row">
                <span class="tooltip-label">Close:</span>
                <span class="tooltip-value ${closeChangeClass}">₹${candleData.close.toFixed(2)}</span>
            </div>`;
            html += `<div class="tooltip-row">
                <span class="tooltip-label">Change:</span>
                <span class="tooltip-value ${changeClass}">${changeSign}${change.toFixed(2)} (${changeSign}${changePercent}%)</span>
            </div>`;
            
            // ✅ ADD VOLUME DATA - Use originalCandle
            if (originalCandle && originalCandle.volume !== undefined && originalCandle.volume > 0) {
                //console.log('📊 Volume from original data:', originalCandle.volume);
                html += `<div class="tooltip-row">
                    <span class="tooltip-label">Volume:</span>
                    <span class="tooltip-value ${volumeColorClass}">${formatNumber(originalCandle.volume)}</span>
                </div>`;
            } else if (originalCandle && originalCandle.volume !== undefined) {
                //console.log('📊 Volume is 0:', originalCandle.volume);
                // Optionally still show if it's 0
                html += `<div class="tooltip-row">
                    <span class="tooltip-label">Volume:</span>
                    <span class="tooltip-value ${volumeColorClass}">${formatNumber(originalCandle.volume)}</span>
                </div>`;
            } else {
                console.log('⚠️ No volume in original data');
            }

            // ✅ ADD OPEN INTEREST DATA - Use originalCandle
            if (originalCandle && originalCandle.open_interest !== undefined && originalCandle.open_interest > 0) {
                //console.log('📊 Open Interest from original data:', originalCandle.open_interest);
                html += `<div class="tooltip-row">
                    <span class="tooltip-label">Open Interest:</span>
                    <span class="tooltip-value ${oiColorClass}">${formatNumber(originalCandle.open_interest)}</span>
                </div>`;
            } else if (originalCandle && originalCandle.open_interest !== undefined) {
                //console.log('📊 Open Interest is 0:', originalCandle.open_interest);
                // Optionally still show if it's 0
                html += `<div class="tooltip-row">
                    <span class="tooltip-label">Open Interest:</span>
                    <span class="tooltip-value ${oiColorClass}">${formatNumber(originalCandle.open_interest)}</span>
                </div>`;
            } else {
                console.log('⚠️ No open_interest in original data');
            }
            
            // add code to place indicators with HTML code like below

            // ✅ Add separator line before volume/OI if they exist
            // if ((candleData.volume !== undefined || candleData.open_interest !== undefined) && 
            //     (ema20Data || ema50Data)) {
            //     html += `<div class="tooltip-row" style="border-top: 1px solid //e0e3eb; margin-top: 5px; padding-top: 5px;"></div>`;
            // }
            
            tooltip.innerHTML = html;
            tooltip.style.display = 'block';
            
            const chartContainer = document.getElementById('chart');
            const chartRect = chartContainer.getBoundingClientRect();
            
            if (param.point) {
                const x = param.point.x;
                const y = param.point.y;
                
                const tooltipWidth = 240;
                const tooltipHeight = tooltip.offsetHeight;
                
                let left = x + 20;
                let top = y + 20;
                
                if (left + tooltipWidth > chartRect.width) {
                    left = x - tooltipWidth - 20;
                }
                
                if (top + tooltipHeight > chartRect.height) {
                    top = y - tooltipHeight - 20;
                }
                
                tooltip.style.left = left + 'px';
                tooltip.style.top = top + 'px';
            }
        }
    } else {
        tooltip.style.display = 'none';
    }
}

function updateCurrentPrice() {
    if (allCandlestickData && allCandlestickData.length > 0) {
        const lastCandle = allCandlestickData[allCandlestickData.length - 1];
        const prevCandle = allCandlestickData[allCandlestickData.length - 2] || lastCandle;
        
        const currentPrice = lastCandle.close;
        const change = currentPrice - prevCandle.close;
        const changePercent = ((change / prevCandle.close) * 100).toFixed(2);
        const changeClass = change >= 0 ? 'price-up' : 'price-down';
        const changeSign = change >= 0 ? '+' : '';
        
        document.getElementById('currentPrice').textContent = `₹${currentPrice.toFixed(2)}`;
        document.getElementById('priceChange').innerHTML = 
            `<span class="${changeClass}">${changeSign}${change.toFixed(2)} (${changeSign}${changePercent}%)</span>`;
    }
}


// Update order button price for single actionLines
function updateOrderButtonPrice(lineId, newPrice) {
    const container = getOrderButtonContainer(lineId);
    if (!container) return;
    
    const button = container.querySelector('.order-btn');
    if (!button) return;
    
    // Update data attribute
    button.dataset.price = newPrice;
    let finalPrice = newPrice;
    
    if (typeof newPrice === "string") finalPrice = Number(newPrice); 

    console.log("newPrice type>>>>>>>>>>>>>>", typeof newPrice, newPrice)
    // Update price text on button
    const priceElement = button.querySelector('.price');
    if (priceElement) {
        priceElement.textContent = `₹${finalPrice.toFixed(0)}`;
    } else {
        // If price element doesn't exist, update button text
        const buttonText = getOrderButtonText(button.dataset.lineType);
        button.innerHTML = `
            <div>${buttonText}</div>
            <div class="price">₹${finalPrice.toFixed(0)}</div>
        `;
    }
}


function updateLinePriceInputWithLineLabel(type, newPrice,send_to_ws=true) {
    console.log("✅✅✅🟢🟢🟢🟢🟢🟢🟢",type,newPrice,actionLines)
    const line = actionLines[type];
    if (!line) return;
    if (line.lock) return;

    const price = parseFloat(newPrice);
    if (isNaN(price)) return;

    // Update stored price
    line.price = parseFloat(price.toFixed(2));

    // Remove old chart line
    const lineObject = actionLinesRuntime[type];
    if (lineObject) {
        candlestickSeries.removePriceLine(lineObject);
    }

    // Create new price line
    const newLineObject = candlestickSeries.createPriceLine({
        price: price,
        color: lineColors[type],
        lineWidth: 2,
        lineStyle: LightweightCharts.LineStyle.Dashed,
        axisLabelVisible: true,
        title: getLineLabel(type),
    });
    console.log("✅✅✅🟢🟢🟢🟢🟢🟢🟢",type,getLineLabel(type))
    actionLinesRuntime[type] = newLineObject;

    // Update order button
    updateOrderButtonPrice(type, price);
    // Save and refresh UI
    // Save to localStorage
    saveUpdateLineKeyToStorage(type,"price",price,false);
    
    updateLinesPanel();
    debouncedUpdateOverlay(); //***********************************************************************************
    if (send_to_ws) {
        sendWS({
            action_type : "PRICE_UPDATED",
            chart_object: "action_lines",
            object_id   : type,
            data_field  : "price",
            price       : parseFloat(price.toFixed(2)),
            alert       : line.alert
        });
    }
}



function sendWS(msg) {
    if (isChartInitializing) {
        console.log("🚫 WS blocked during initChart:", msg);
        return;
    }

    // Normalize timeframe
    msg.timeframe =
        msg.timeframe == null
            ? timeframe_map[currentTimeframe]
            : typeof msg.timeframe === "string"
                ? timeframe_map[msg.timeframe]
                : msg.timeframe;

    // Add defaults
    msg.layout_id    ||= savedLayoutID;              // replace null/undefined/""
    msg.grid_no      ??= savedGridNo;               // preserve 0
    msg.layout_format ||= savedLayoutFormat;
    msg.symbolKey    ||= symbolKey;
    msg.token       ||= token;
    msg.mode         ||= tradingMode.toLowerCase();
    msg.timestamp    ??= Date.now();

    console.log("📤 WebSocket sent:", msg);

    if (ws?.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify(msg));
    } else {
        console.warn("⚠️ WebSocket not connected, cannot send:", msg);
    }
}


// function sendWS(payload) {
//     console.log("📤 FRONTEND SEND:", payload);
//     ws.send(JSON.stringify(payload));
// }

function clearAllWithLocalStorage(send_to_ws = true) {
    console.log("🧹 Clearing all local storage...");

    // Clear localStorage keys
    localStorage.removeItem(getStorageKey("actionLines"));
    localStorage.removeItem(getStorageKey("ranges"));
    localStorage.removeItem(getStorageKey("lots"));
    localStorage.removeItem(getStorageKey("indicators"));
    localStorage.removeItem('tempOrderLots');
    localStorage.removeItem('tempOrderLotsByType');
    // Reset in-memory data
    actionLines = { buy: null, sell: null, ss: null, sl: null, target: null };
    ranges = {};
    console.log("✅ Local storage cleared");
}



function showClearAllConfirmDialog() {

    return new Promise((resolve) => {

        // Remove old dialog if already open
        const old = document.getElementById("clearAllConfirmOverlay");
        if (old) old.remove();

        const overlay = document.createElement("div");

        overlay.id = "clearAllConfirmOverlay";
        overlay.className = "alert-overlay";

        overlay.innerHTML = `
            <div class="alert-modal">

                <h3>⚠️ Remove All Drawings</h3>

                <div style="
                    margin-top:12px;
                    margin-bottom:18px;
                    line-height:1.5;
                ">
                    Are you sure you want to remove
                    <b>all drawings</b> from the chart?

                </div>

                <div class="alert-actions">

                    <button id="clearAllYesBtn">
                        ✅ Yes
                    </button>

                    <button id="clearAllNoBtn">
                        ❌ No
                    </button>

                </div>

            </div>
        `;

        document.body.appendChild(overlay);

        document.getElementById(
            "clearAllYesBtn"
        ).onclick = () => {

            overlay.remove();

            resolve(true);
        };

        document.getElementById(
            "clearAllNoBtn"
        ).onclick = () => {

            overlay.remove();

            resolve(false);
        };

        // ESC key support
        const escHandler = (e) => {

            if (e.key === "Escape") {

                overlay.remove();

                document.removeEventListener(
                    "keydown",
                    escHandler
                );

                resolve(false);
            }
        };

        document.addEventListener(
            "keydown",
            escHandler
        );
    });
}

async function requestRemoveAllLines() {
    const confirmed =
        await showClearAllConfirmDialog();

    if (!confirmed) {
        return;
    }

    // Instead of sending WS, gather all actionLines/ranges data locally
    const _objects = gatherAllDrawingsData();

    requestReceivedRemoveAllLines("success", _objects);
}

/**
 * Gather all drawings (action_lines + range_lines) data locally
 * from the existing `actionLines` and `ranges` globals.
 */
function gatherAllDrawingsData() {

    // =========================
    // action_lines
    // =========================
    const actLineData = Object.values(actionLines).filter(l => l && l.price != null);
    const actionDrawings = actLineData.length;
    const actionAlerts   = actLineData.filter(l => l.alert).length;
    const actionLocked   = actLineData.filter(l => l.lock).length;

    // =========================
    // range_lines
    // =========================
    const rangeList = Object.values(ranges).filter(r => r != null);
    const rangeDrawings = rangeList.length;
    const rangeAlerts   = rangeList.filter(r => r.alert).length;
    const rangeLocked   = rangeList.filter(r => r.lock).length;

    // =========================
    // Build objects structure
    // =========================
    const _objects = {};

    if (actionDrawings > 0) {
        _objects["action_lines"] = {
            has_data      : true,
            drawing_count : actionDrawings,
            alert_count   : actionAlerts,
            locked_count  : actionLocked
        };
    }

    if (rangeDrawings > 0) {
        _objects["range_lines"] = {
            has_data      : true,
            drawing_count : rangeDrawings,
            alert_count   : rangeAlerts,
            locked_count  : rangeLocked
        };
    }

    return _objects;
}

async function requestReceivedRemoveAllLines(status,_objects) {    

    if (status !== "success") {

        showTopLeftMessage(
            "Unable to fetch drawings",
            "error"
        );

        return;
    }

    const objects = _objects || {};

    let totalDrawings = 0;
    let totalAlerts = 0;
    let totalLocked = 0;
    let selected = [];

    // Check if any object has locked items
    let hasLocked = false;
    Object.entries(objects).forEach(([objectType, obj]) => {
        if (obj.has_data && Number(obj.locked_count || 0) > 0) {
            hasLocked = true;
        }
    });

    // Build grid columns dynamically
    let gridCols = "28px 1fr 70px 60px";
    let headerLockedCol = "";
    if (hasLocked) {
        gridCols += " 60px";
        headerLockedCol = '<div>Locked</div>';
    }

    let html = `
        <div class="alert-overlay" id="removeAllObjectsOverlay">
            <div class="alert-modal"
                style="
                    width:460px;
                    max-width:80vw;
                    padding:14px 18px;
                ">

                <h3 style="margin-top:0; margin-bottom:5px;">
                    \uD83D\uDDD1\uFE0F Remove Drawings
                </h3>

                <div style="
                    display:grid;
                    grid-template-columns: ${gridCols};
                    gap:4px;
                    margin-top:8px;
                    margin-bottom:2px;
                    font-weight:bold;
                    align-items:center;
                ">
                    <div></div>
                    <div>Object Type</div>
                    <div>Drawings</div>
                    <div>Alerts</div>
                    ${headerLockedCol}
                </div>
    `;

    Object.entries(objects).forEach(
        ([objectType, obj]) => {

            if (!obj.has_data) {
                return;
            }

            totalDrawings +=
                Number(obj.drawing_count || 0);

            totalAlerts +=
                Number(obj.alert_count || 0);
            
            totalLocked +=
                Number(obj.locked_count || 0);

            const displayName =
                objectType
                    .replaceAll("_", " ")
                    .replace(/\b\w/g,
                        c => c.toUpperCase()
                    );

            const lockedCount = Number(obj.locked_count || 0);
            let lockedCell = "";
            if (hasLocked) {
                lockedCell = '<div>' + lockedCount + '</div>';
            }

            html += `
                <div style="
                    display:grid;
                    grid-template-columns: ${gridCols};
                    gap:4px;
                    align-items:center;
                    margin-bottom:4px;
                ">

                    <input
                        type="checkbox"
                        class="remove-object-checkbox"
                        data-object-type="${objectType}"
                        checked
                        style="
                            margin:0;
                            width:14px;
                            height:14px;
                            cursor:pointer;
                        "
                    >

                    <div>${displayName}</div>

                    <div>
                        ${obj.drawing_count}
                    </div>

                    <div>
                        ${obj.alert_count}
                    </div>

                    ${lockedCell}

                </div>
            `;
        }
    );

    // Build totals section
    let totalsHtml = `
        <hr>

        <div style="
            margin-top:4px;
            margin-bottom:4px;
        ">
        <div style="
            margin-bottom:6px;
            line-height:1.3;
            font-weight:bold;
        ">

            <div>
                <b>Total Drawings:</b>
                ${totalDrawings}
            </div>

            <div>
                <b>Total Alerts:</b>
                ${totalAlerts}
            </div>
    `;

    if (hasLocked) {
        totalsHtml += `
            <div>
                <b>Total Locked:</b>
                ${totalLocked}
            </div>
        `;
    }

    totalsHtml += `
        </div>
    `;

    // Show unlock message if locked items exist
    if (hasLocked) {
        totalsHtml += `
            <div style="
                background:#ff9800;
                color:#fff;
                padding:8px 12px;
                border-radius:6px;
                margin-bottom:10px;
                font-size:13px;
                line-height:1.4;
            ">
                \u26A0\uFE0F Unlock locked drawings before you can delete them
            </div>
        `;
    }

    // Action buttons - hide Delete if locked
    if (hasLocked) {
        totalsHtml += `
            <div class="alert-actions" style="display:flex; gap:8px;">
                <button id="cancelRemoveObjectsBtn" style="flex:1;">
                    \u274C Close
                </button>
            </div>
        `;
    } else {
        totalsHtml += `
            <div class="alert-actions" style="display:flex; gap:8px;">
                <button id="removeSelectedObjectsBtn" style="flex:1;">
                    \u2705 Delete Selected
                </button>
                <button id="cancelRemoveObjectsBtn">
                    \u274C Cancel
                </button>
            </div>
        `;
    }

    totalsHtml += `
        </div>
        </div>
    `;

    html += totalsHtml;

    document.body.insertAdjacentHTML(
        "beforeend",
        html
    );

    // Cancel / Close
    document.getElementById(
        "cancelRemoveObjectsBtn"
    ).onclick = () => {

        document
            .getElementById(
                "removeAllObjectsOverlay"
            )
            ?.remove();
    };

    // Delete (only attached if button exists - not shown when locked)
    const deleteBtn = document.getElementById(
        "removeSelectedObjectsBtn"
    );
    
    if (deleteBtn) {
        deleteBtn.onclick = () => {

            document
                .querySelectorAll(
                    ".remove-object-checkbox:checked"
                )
                .forEach(cb => {

                    selected.push(
                        cb.dataset.objectType
                    );
                });

            console.log(
                "Selected Objects:",
                selected
            );

            document
                .getElementById(
                    "removeAllObjectsOverlay"
                )
                ?.remove();

            removeSelectedObjectIds(selected);
        };
    }

    console.log(
        "\uD83D\uDDD1\uFE0F User confirmed remove all drawings"
    );
}

function removeSelectedObjectIds(selected) {
    
    selected.forEach((obj,index) => {
        console.log("🗑️🗑️🗑️value under selected:",obj,index)
        if (obj === "action_lines") removeAllActionLines();
        if (obj === "range_lines") removeAllRangeLines();
        } 
    )
}

function removeAllActionLines(send_to_ws = true) {
    console.log('🗑️ Removing all chart actionLines...',send_to_ws);
    // Stop alerts
    stopAlertChecking();
    Object.keys(actionLines).forEach(key =>{
        removeActionLine(key,send_to_ws);
    });

    console.log("🧹 Clearing all local storage...");

    // Clear localStorage keys
    localStorage.removeItem(getStorageKey("actionLines")); // it is now action_lines only until simple_lines or other lines added
    localStorage.removeItem(getStorageKey("lots"));
    localStorage.removeItem('tempOrderLots');
    localStorage.removeItem('tempOrderLotsByType');
    // Reset in-memory data
    actionLines = {};
    console.log("✅ Local storage cleared AllActionLines");
    startAlertChecking();
}


function removeAllRangeLines(type,send_to_ws = true) {
    console.log('🗑️ Removing all range_lines...',send_to_ws);
    // Stop alerts
    stopAlertChecking();
    
    // Remove range_lines
    Object.keys(rangesRuntime).forEach(key => {
        removeRangeLine(key,send_to_ws);
    });
    // Clear for range only (always safe)
    rangesRuntime = {};
    ranges = {};
    console.log("🗑️ All range_lines cleared");
    clearAllWithLocalStorage(send_to_ws); // this is removing all lots, indicators,tempOrderLots, tempOrderLotsByType
    startAlertChecking();
}


function removeAllLines( send_to_ws = true) {
    console.log('🗑️ Removing all chart lines...',send_to_ws);
    // Stop alerts
    stopAlertChecking();
    Object.keys(actionLines).forEach(key =>{
        removeActionLine(key,send_to_ws);
    });
    
    // Remove range_lines
    Object.keys(rangesRuntime).forEach(key => {
        removeRangeLine(key);
    });
    // Clear for range only (always safe)
    rangesRuntime = {};
    ranges = {};
    console.log("🗑️ All lines cleared");
    clearAllWithLocalStorage(send_to_ws); // this is removing all lots, indicators,tempOrderLots, tempOrderLotsByType
}


// called from btn and initchart
function removeActionLine(type,send_to_ws = true) {
    // =========================
    // ⚠️⚠️⚠️⚠️remove alert at that line       (need to add)  
    // ACTION LINE
    // =========================


    // remove from global var actionLines
    if (type in actionLines) {
        console.log("⚠️⚠️⚠️⚠️actionLines type value::",actionLines[type])
        if (actionLines[type] != null && actionLines[type]["lock"]) {
            console.warn(`⚠️ ${type} line type locked:`);
            showLiveInstruction(
                `🔒 Unlock the line: ${type} before deletion`,
                5000
            );
            return
        } 
        
        actionLines[type] = null;
    } else {
        console.warn(`⚠️ ${type} line type not found:`);
        return;
    }
    const lineObject = actionLinesRuntime[type];

    // Remove from chart
    if (lineObject) {
        candlestickSeries.removePriceLine(lineObject);
        actionLinesRuntime[type] = null;
    }

    // Remove order button
    removeOrderButton(type);
    const storageKey = getStorageKey("actionLines");
    // Load existing actionLines for this session
    let storedLines = {};
    const saved = localStorage.getItem(storageKey);
    if (saved) {
        try {
            storedLines = JSON.parse(saved);
        } catch (e) {
            storedLines = {};
            return;
        }
    }

    if (storedLines && send_to_ws) {
        storedLines[type] = null;
        localStorage.setItem(storageKey, JSON.stringify(storedLines));
        console.log("📤📤📤🔴🔴🔴🔴🔴🔴🔴🔴",send_to_ws)
        sendWS({
            action_type     :"ACTION_LINE_DELETED",
            chart_object    : "action_lines",
            object_id       : type
        });
        console.log("📤📤📤 price line updated")    
    }


    // =========================
    // RANGE LINE
    // =========================
    else if (ranges[type]) {
        removeRangeLine(type);
    }

    // Update UI
    updateLinesPanel();
    updateOrderPanel();
    updateButtonStates();
}



// Update order panel with all buttons
function updateOrderPanel() {
    const content = document.getElementById('orderPanelContent');
    if (!content) return;
    
    content.innerHTML = '';
    
    // Sort buttons by type for better organization
    const sortedContainers = Array.from(orderButtons.values()).sort((a, b) => {
        const buttonA = a.querySelector('.order-btn');
        const buttonB = b.querySelector('.order-btn');
        const order = ['buy', 'sell', 'short', 'sl', 'target'];
        return order.indexOf(buttonA?.dataset.lineType) - order.indexOf(buttonB?.dataset.lineType);
    });
    
    sortedContainers.forEach(container => {
        content.appendChild(container);
    });
    
    // Update panel size based on content
    updatePanelSize();
}

// Update panel size based on content
function updatePanelSize() {
    const panel = document.getElementById('floatingOrderPanel');
    const buttonCount = orderButtons.size;
    
    if (buttonCount === 0) return;
    
    // Adjust width based on content (minimum 70px, maximum 140px)
    const newWidth = Math.min(140, Math.max(70, 70 + (buttonCount > 3 ? 20 : 0)));
    panel.style.width = newWidth + 'px';
    
    // Adjust height based on button count
    const buttonHeight = 36; // Fixed height of each button container
    const headerHeight = 36;
    const padding = 50;
    const newHeight = headerHeight + padding + (buttonCount * buttonHeight);
    panel.style.height = Math.min(400, newHeight) + 'px';

    // ✅ Save new state
    saveOrderPanelState();
}




// Safe toFixed helper
function safeToFixed(value, decimals = 2) {
    if (value === undefined || value === null || isNaN(value)) {
        return '0.00';
    }
    return Number(value).toFixed(decimals);
}

// mouse wheel update price in UI first than at wheel stop sent price to WS
function handleWheelLive(event, lineType) {
    event.preventDefault();
    const step = event.deltaY < 0 ? 1 : -1;
    const input = event.target;
    let line = null;
    let final_price = null;
    let r = null;
    // ---------- UI UPDATE ----------
    if (typeof lineType === "string") {
        line = actionLines[lineType];
        if (!line) return;
        if (line.lock) return;
        line.price += step;
        // chart line update only
        actionLinesRuntime[lineType].applyOptions({ price: line.price });
        // widget input value
        input.value = parseFloat(line.price.toFixed(2));
        updateOrderButtonPrice(lineType, line.price);
        final_price = parseFloat(line.price.toFixed(2)) ;
        saveLinesToStorage(lineType);
    } else {
        r = ranges[lineType.id];
        if (!r) return;
        if (r.lock) {
            showLiveInstruction(
                '🔒 Unlock the line before enabling',
                5000
            );
            return;
        }
        if (lineType.part === "top") {
            r.topPrice += step;
            rangesRuntime[lineType.id].top.applyOptions({ price: r.topPrice });
            input.value = parseFloat(r.topPrice.toFixed(2));
            final_price = parseFloat(r.topPrice.toFixed(2));
        }
        if (lineType.part === "bottom") {
            r.bottomPrice += step;
            rangesRuntime[lineType.id].bottom.applyOptions({ price: r.bottomPrice });
            input.value = parseFloat(r.bottomPrice.toFixed(2));
            final_price = parseFloat(r.bottomPrice.toFixed(2));
        }
        saveRangesToStorage();
    }

    // ---------- WHEEL STOP DETECTION ---------- final commit (DB / WS)
    clearTimeout(wheelStopTimer);
    wheelStopTimer = setTimeout(() => {
        console.log("clearTimeout>>>>>>>>>>>>",lineType,typeof lineType)
        if (typeof lineType == "string") {
            debouncedUpdateOverlay();  //***********************************************************************************
            sendWS({
                action_type : "PRICE_UPDATED",
                chart_object: "action_lines",                                   // "action_lines", "simple_lines", "trend_lines", "indicators"
                object_id   : lineType,
                data_field  : "price",
                price       : parseFloat(line.price.toFixed(2)),
                alert       : line.alert,
            });
        } else {    
            sendWS({
                action_type: "RANGE_LINE_UPDATED",
                chart_object: "range_lines",
                object_id: lineType.id,
                data_field: "topPrice",
                topPrice: r.topPrice,
                alert: r.alert,
            });

            sendWS({
                action_type: "RANGE_LINE_UPDATED",
                chart_object: "range_lines",
                object_id: lineType.id,
                data_field: "bottomPrice",
                bottomPrice: r.bottomPrice,
                alert: r.alert,
            });
        } 
    }, 200);
}




function debouncedUpdateOverlay() {
    if (overlayUpdateTimeout) {
        clearTimeout(overlayUpdateTimeout);
    }

    overlayUpdateTimeout = setTimeout(() => {
        syncTradingOverlay();
    }, 100); // smooth UI
}



function updateLinesPanel() {
    const panel = document.getElementById('linesPanel');
    if (!panel) return;

    panel.innerHTML = '';

    // Build combined actionLines
    const combinedLines = [
        ...Object.entries(actionLines)
            .filter(([_, l]) => l && l.price)
            .map(([type, l]) => ({
                id: type,
                type: type,
                price: l.price,
                hidden: l.hidden,
                alert: l.alert,
                lock: l.lock,
                isRange: false
            })),
        ...Object.entries(ranges)
            .map(([id, r]) => ({
                id: id,
                type: 'range',
                topPrice: r.topPrice,
                bottomPrice: r.bottomPrice,
                hidden: r.hidden,
                alert: r.alert,
                lock: r.lock,
                isRange: true
            }))
    ];

    console.log("⚠️⚠️⚠️⚠️⚠️⚠️⚠️⚠️⚠️⚠️⚠️⚠️⚠️⚠️⚠️ ",combinedLines);

    if (combinedLines.length === 0) {
        panel.innerHTML = '<div class="empty-state">No line added</div>';
        return;
    }

    combinedLines.forEach(line => {
        console.log("22222. ⚠️⚠️⚠️⚠️⚠️⚠️⚠️⚠️⚠️⚠️⚠️⚠️⚠️⚠️⚠️ ",line);
        const item = document.createElement('div');
        item.className = 'line-item';

        // =========================
        // ACTION LINES
        // =========================
        if (!line.isRange) {
            const row = document.createElement('div');
            row.className = 'line-controls';

            // Label
            const label = document.createElement('span');
            label.className = 'line-label';
            label.textContent = lineLabels[line.type];

            // Price input (with wheel support)
            const priceInput = document.createElement('input');
            priceInput.type = 'number';
            priceInput.value = line.price;
            priceInput.className = 'price-input';
            priceInput.onchange = e =>
                updateLinePriceInputWithLineLabel(line.type, e.target.value);

            priceInput.addEventListener("wheel", e => {
                handleWheelLive(e, line.type);
            });

            // LIVE button
            const liveBtn = document.createElement('button');
            liveBtn.textContent = activeLiveLine?.type === line.type ? '🛑' : 'LIVE';
            liveBtn.className =
                `line-btn ${activeLiveLine?.type === line.type ? 'active' : ''}`;
            liveBtn.title = 'Live mode';
            liveBtn.onclick = () => toggleLiveMode(line.type, false);

            // ALERT button
            const alertBtn = document.createElement('button');
            alertBtn.textContent = line.alert ? '🔔' : '🔕';
            alertBtn.className =
                `line-btn ${line.alert ? 'active' : ''}`;
            alertBtn.title = 'Toggle Alert';
            alertBtn.onclick = () => toggleLineAlert(line.type);

            // LOCK button
            const lockBtn = document.createElement('button');
            lockBtn.textContent = line.lock ? '🔒' : '🔓';
            lockBtn.className =
                `line-btn ${line.lock ? 'active' : ''}`;
            lockBtn.title = 'Toggle Lock';
            lockBtn.onclick = () => toggleLineLock(line.type);

            // hide button
            const hideBtn = document.createElement('button');
            hideBtn.textContent = line.hidden ? '👁️‍🗨️' : '👁️';
            hideBtn.className = `line-btn ${line.hidden ? 'active' : ''}`;
            hideBtn.onclick = () => toggleLineVisibility(line.type, false);

            // DELETE button
            const deleteBtn = document.createElement('button');
            deleteBtn.textContent = '🗑';
            deleteBtn.className = 'line-btn';
            deleteBtn.title = 'Delete Line';
            deleteBtn.onclick = () => removeActionLine(line.type);

            row.appendChild(label);
            row.appendChild(priceInput);
            row.appendChild(liveBtn);
            row.appendChild(alertBtn);
            row.appendChild(lockBtn);
            row.appendChild(hideBtn);
            row.appendChild(deleteBtn);

            item.appendChild(row);
        }

        // =========================
        // RANGE LINES
        // =========================
        else {
            updateRangeLinesPanel(panel,line);
        }

        panel.appendChild(item);
    });
}

function updateRangeLinesPanel(panel, range) {
    const item = document.createElement('div');
    item.className = 'line-item';

    const row = document.createElement('div');
    row.className = 'line-row';

    const label = document.createElement('span');
    label.textContent = '📦 ';

    /* TOP PRICE INPUT */

    const topInput = document.createElement('input');
    topInput.type = 'number';
    topInput.step = '0.5';
    topInput.value = range.topPrice;
    topInput.style.width = '60px';   // 👈 smaller size

    topInput.onchange = () => {
        updateRangePrice(range.id, 'top', parseFloat(topInput.value));
    };

    topInput.addEventListener("wheel", e => {
        handleWheelLive(e, {
            type: "range",
            id: range.id,
            part: "top"
        });
    });

    /* BOTTOM PRICE INPUT */

    const bottomInput = document.createElement('input');
    bottomInput.type = 'number';
    bottomInput.step = '0.5';
    bottomInput.value = range.bottomPrice;
    bottomInput.style.width = '60px';   // 👈 smaller size

    bottomInput.onchange = () => {
        updateRangePrice(range.id, 'bottom', parseFloat(bottomInput.value));
    };

    bottomInput.addEventListener("wheel", e => {
        handleWheelLive(e, {
            type: "range",
            id: range.id,
            part: "bottom"
        });
    });

    /* ALERT BUTTON */

    const alertBtn = document.createElement('button');
    alertBtn.textContent = range.alert ? '🔔' : '🔕';
    alertBtn.className = `line-btn ${range.alert ? 'active' : ''}`;
    alertBtn.onclick = () => toggleRangeAlert(range.id);

    /* LOCK BUTTON */
    const lockBtn = document.createElement('button');
    lockBtn.textContent = range.lock ? '🔒' : '🔓';
    lockBtn.className = `line-btn ${range.lock ? 'active' : ''}`;
    lockBtn.onclick = () => toggleRangeLock(range.id);

    const hideBtn = document.createElement('button');
    hideBtn.textContent = range.hidden ? '👁️‍🗨️' : '👁️';
    hideBtn.className = `line-btn ${range.hidden ? 'active' : ''}`;

    hideBtn.onclick = () => toggleLineVisibility(range.id, true);

    /* DELETE BUTTON */

    const deleteBtn = document.createElement('button');
    deleteBtn.textContent = '🗑';
    deleteBtn.className = 'line-btn';
    deleteBtn.onclick = () => removeRangeLine(range.id);

    /* APPEND ELEMENTS */

    row.appendChild(label);
    row.appendChild(topInput);
    row.appendChild(bottomInput);
    row.appendChild(alertBtn);
    row.appendChild(lockBtn);
    row.appendChild(hideBtn);
    row.appendChild(deleteBtn);

    item.appendChild(row);

    panel.appendChild(item);
}


function toggleLinesPanel() {
    const panel = document.getElementById('linesPanel');
    const btn = document.getElementById('linesPanelBtn');
    
    if (panel.style.display === 'none' || panel.style.display === '') {
        panel.style.display = 'block';
        btn.textContent = '📋 Hide Lines';
        btn.title = 'Hide Trading Lines';
    } else {
        panel.style.display = 'none';
        btn.textContent = '📋 Show Lines';
        btn.title = 'Show Trading Lines';
    }
}

function fitContent() {
    if (chart) {
        chart.timeScale().fitContent();
    }
}

function resetZoom() {
    if (chart) {
        chart.timeScale().resetTimeScale();
    }
}

function toggleTooltip() {
    tooltipEnabled = !tooltipEnabled;
    const btn = document.getElementById('tooltipBtn');
    const tooltip = document.getElementById('tooltip');
    
    if (tooltipEnabled) {
        btn.textContent = '👁️ Hide Tooltip';                    // 💬 🗪  🗨
        const el = document.getElementById('priceIndicator');
        if (el) el.style.display = 'none';

    } else {
        btn.textContent = '👁️ Show Tooltip';
        tooltip.style.display = 'none';
    }
}

function addChartLine(type, price,alert,lock,hidden,lots) {
    waitForChartReady(() => {
        console.log(`📈 Adding ${type} line at price: ${price}`);
        if (!price) {
            console.error(`Cannot add ${type} line: Invalid price`);
            return null;
        }
        if (!window.chart) {
            console.error(`Cannot add ${type} line: Chart not initialized`);
            return null;
        }
        // Remove old line
        removeActionLine(type);
        const send_to_ws=false;
        addActionLine(type,price,alert,lock,lots,hidden,send_to_ws);
        return actionLines[type];
    });
}

function addActionLine(type,price=null,alert=false,lock=false,lots=1,hidden=false,send_to_ws=false) {
    if (!chart || !allCandlestickData) return;   
    console.log("⚠️⚠️⚠️  addActionLine::::",type,price,alert,lots,hidden,send_to_ws)

    // Check if this type of line already exists
    if (actionLines[type] && actionLines[type].price) {
        alert(`⚠️ ${getLineLabel(type)} line already exists!\n\n` +
              `• You can adjust it using the +- buttons\n` +
              `• Or move it using the LIVE toggle button\n` +
              `• Or delete it and create a new one`);
        return;
    }    
    if (!price) {
        const lastCandle = allCandlestickData[allCandlestickData.length - 1];
        price = lastCandle.close;
        // creating price line through web browser
        send_to_ws = true;
    }

    if (isLiveMode) {
        isLiveMode = false;
        toggleLiveMode(activeLiveLine.type, activeLiveLine.isRange);
    }

    // Create price line on chart
    const priceLine = {
        price: price,
        color: lineColors[type] || '#ffffff',
        lineWidth: 2,
        lineStyle: LightweightCharts.LineStyle.Dashed,
        axisLabelVisible: true,
        title: getLineLabel(type) || type.toUpperCase(),
    };

    if (!hidden) {
        const lineObject = candlestickSeries.createPriceLine(priceLine);

        // Store chart object separately
        if (!actionLinesRuntime) {
            actionLinesRuntime = {};
        }

        // Store runtime chart object
        actionLinesRuntime[type] = lineObject;
    }

    // Store persistent data
    actionLines[type] = {
        price: price,
        alert: alert,
        lock: lock,
        hidden: hidden,
        lots: lots
    };

    console.log("⚠️⚠️⚠️⚠️⚠️ype,price=null,alert=false,lots=1,hidden=false,send_to_ws=>>>>>>>>>>>>",type,price,alert,lots,hidden,send_to_ws)
    // Add order button
    addOrderButton({
        id: type,
        type: type,
        price: price,
        alert: actionLines[type]?.alert || false,
        lock: actionLines[type]?.lock || false,
        hidden: actionLines[type]?.hidden || false,
        lots: lots,
        isRange: false        
    });

    // Send WebSocket message
    sendWS({
        action_type : "ACTION_LINE_ADDED",
        chart_object: "action_lines",                   // "action_lines", "simple_lines", "trend_lines", "indicators"
        object_id   : type,
        value       : {
            price       : price,
            alert       : actionLines[type]?.alert || false,
            lock        : actionLines[type]?.lock || false,
            hidden      : actionLines[type]?.hidden || false,
            lots        : lots
        }
        
    });

    // Save and update UI
    saveLinesToStorage(type);
    updateLinesPanel();
    updateOrderPanel();
    updateButtonStates();
    console.log(`✅ ${getLineLabel(type)} line added at ₹${price}`);
}



function updateButtonStates() {
    // Get all button elements
    const buyBtn = document.querySelector('.btn-buy[onclick*="addActionLine"]');
    const sellBtn = document.querySelector('.btn-sell[onclick*="addActionLine"]');
    const ssBtn = document.querySelector('.btn-ss[onclick*="addActionLine"]');
    const slBtn = document.querySelector('.btn-sl[onclick*="addActionLine"]');
    const targetBtn = document.querySelector('.btn-target[onclick*="addActionLine"]');
    
    // Check which actionLines exist
    const hasBuyLine = actionLines.buy && actionLines.buy.price;
    const hasSellLine = actionLines.sell && actionLines.sell.price;
    const hasSSLine = actionLines.ss && actionLines.ss.price;
    const hasSLLine = actionLines.sl && actionLines.sl.price;
    const hasTargetLine = actionLines.target && actionLines.target.price;
    
    // Update button states
    if (buyBtn) buyBtn.disabled = hasBuyLine;
    if (sellBtn) sellBtn.disabled = hasSellLine;
    if (ssBtn) ssBtn.disabled = hasSSLine;
    if (slBtn) slBtn.disabled = hasSLLine;
    if (targetBtn) targetBtn.disabled = hasTargetLine;
    
    // Update button text to show status
    if (buyBtn) {
        buyBtn.title = hasBuyLine ? 
            "Buy line already exists - adjust in panel" : 
            "Add Buy line at current price";
        buyBtn.innerHTML = hasBuyLine ? "✅ Buy" : "🟢 Buy";
    }
    
    if (sellBtn) {
        sellBtn.title = hasSellLine ? 
            "Sell line already exists - adjust in panel" : 
            "Add Sell line at current price";
        sellBtn.innerHTML = hasSellLine ? "✅ Sell" : "🔴 Sell";
    }
    
    if (ssBtn) {
        ssBtn.title = hasSSLine ? 
            "Short Sell line already exists - adjust in panel" : 
            "Add Short Sell line at current price";
        slBtn.innerHTML = hasSSLine ? "✅ SS" : "🔻 SS";
    }

    if (slBtn) {
        slBtn.title = hasSLLine ? 
            "Stop Loss line already exists - adjust in panel" : 
            "Add Stop Loss line at current price";
        slBtn.innerHTML = hasSLLine ? "✅ SL" : "🛑 SL";
    }
    
    if (targetBtn) {
        targetBtn.title = hasTargetLine ? 
            "Target line already exists - adjust in panel" : 
            "Add Target line at current price";
        targetBtn.innerHTML = hasTargetLine ? "✅ Target" : "🎯 Target";
    }
}

function toggleDarkMode() {
    isDarkMode = !isDarkMode;
    const body = document.body;
    const btn = document.getElementById('darkModeBtn');
    
    if (isDarkMode) {
        // Enable dark mode
        body.classList.add('dark-mode');
        btn.textContent = '☀️';
        btn.title = 'Switch to Light Mode';
        
        // Update chart theme if it exists
        if (chart) {
            chart.applyOptions({
                layout: {
                    background: { color: '#121826' },
                    textColor: '#d1d4dc',
                },
                grid: {
                    vertLines: { color: '#2d3241' },
                    horzLines: { color: '#2d3241' },
                },
                crosshair: {
                    color: '#7c7fff',
                },
                rightPriceScale: {
                    borderColor: '#2d3241',
                    textColor: '#a0a3b1',
                },
                timeScale: {
                    borderColor: '#2d3241',
                    textColor: '#a0a3b1',
                },
            });
            
            // Update series colors for dark mode
            if (candlestickSeries) {
                candlestickSeries.applyOptions({
                    wickUpColor: '#26a69a',
                    wickDownColor: '#ef5350',
                    borderUpColor: '#26a69a',
                    borderDownColor: '#ef5350',
                    upColor: '#26a69a',
                    downColor: '#ef5350',
                });
            }
            
            if (ema20Series) {
                ema20Series.applyOptions({
                    color: '#FF6B6B',
                });
            }
            
            if (ema50Series) {
                ema50Series.applyOptions({
                    color: '#4ECDC4',
                });
            }

            if (openInterestSeries) {
                openInterestSeries.applyOptions({
                    color: 'rgba(0, 0, 0, 0.6)' //'rgba(255, 255, 255, 0.05)'
                });
            }

            chart.removeSeries(openInterestSeries);
            chart.removeSeries(volumeSeries);
            addOIVolumeData();
        }
    } else {
        // Enable light mode
        body.classList.remove('dark-mode');
        btn.textContent = '🌙';
        btn.title = 'Switch to Dark Mode';
        
        // Update chart theme if it exists
        if (chart) {
            chart.applyOptions({
                layout: {
                    background: { color: '#ffffff' },
                    textColor: '#131722',
                },
                grid: {
                    vertLines: { color: '#f0f3fa' },
                    horzLines: { color: '#f0f3fa' },
                },
                crosshair: {
                    color: '#2962FF',
                },
                rightPriceScale: {
                    borderColor: '#e0e3eb',
                    textColor: '#787B86',
                },
                timeScale: {
                    borderColor: '#e0e3eb',
                    textColor: '#787B86',
                },
            });
            
            // Update series colors for light mode
            if (candlestickSeries) {
                candlestickSeries.applyOptions({
                    wickUpColor: '#26a69a',
                    wickDownColor: '#ef5350',
                    borderUpColor: '#26a69a',
                    borderDownColor: '#ef5350',
                    upColor: '#26a69a',
                    downColor: '#ef5350',
                });
            }
            
            if (ema20Series) {
                ema20Series.applyOptions({
                    color: '#FF6B6B',
                });
            }
            
            if (ema50Series) {
                ema50Series.applyOptions({
                    color: '#4ECDC4',
                });
            }
            // if (vwapSeries) {
            //     vwapSeries.applyOptions({
            //         color: '#ffffff', //
            //     });
            // }
            console.log("openInterestSeries::::::::::::",openInterestSeries)
            chart.removeSeries(openInterestSeries);
            chart.removeSeries(volumeSeries);
            addOIVolumeData();

            if (openInterestSeries) {
                openInterestSeries.applyOptions({
                    color: 'rgba(255, 255, 255, 0.6)'
                });
            }
        }
    }
    
    // Save preference to localStorage
    if (symbolKey) {
        const result1 = symbolKey.split('|').slice(1).join('|');
        const wm = updateChartTitle(result1);
        // Also update watermark if needed
        updateChartWatermark(wm);
    }
    localStorage.setItem('chartDarkMode', isDarkMode);
}

function getCurrentDateTime() {
    const now = new Date();
    
    // Get individual components
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0'); // Months are 0-indexed
    const day = String(now.getDate()).padStart(2, '0');
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    const seconds = String(now.getSeconds()).padStart(2, '0');
    
    // Format as "YYYY-MM-DD HH:MM:SS"
    return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
}


function loadDarkModePreference() {
    const savedMode = localStorage.getItem('chartDarkMode');
    if (savedMode !== null) {
        isDarkMode = savedMode === 'true';
        if (isDarkMode) {
            // Trigger dark mode after a short delay to ensure chart is loaded
            setTimeout(() => {
                const btn = document.getElementById('darkModeBtn');
                if (btn) {
                    // Simulate click on button to apply dark mode
                    // We'll call toggleDarkMode directly instead
                    toggleDarkMode();
                }
            }, 500);
        }
    }
}




function refreshAppliedIndicatorsDropdown() {
    const dropdown = document.getElementById("appliedIndicators");
    dropdown.innerHTML = "";

    const keys = Object.keys(appliedIndicators);
    if (keys.length === 0) {
        dropdown.innerHTML = `<option value="">(None)</option>`;
        return;
    }

    keys.forEach(k => {
        const opt = document.createElement("option");
        opt.value = k;
        opt.textContent = k.toUpperCase();
        dropdown.appendChild(opt);
    });
}




function convertTimeframe(candles, tfMinutes) {
    if (!(tfMinutes in timeframe_map)) {
        throw new Error(`Invalid timeframe: ${tfMinutes}`);
    }

    if (tfMinutes === "1m") return candles;

    const tfSeconds = timeframe_map[tfMinutes];

    const result = [];
    let bucket = null;

    for (const orig of candles) {
        const c = { ...orig };

        const t = c.time;
        const bucketTime = t - (t % tfSeconds);

        if (bucket === null || bucket.time !== bucketTime) {

            // NEW CANDLE BUCKET
            bucket = {
                time: bucketTime,
                open: c.open,
                high: c.high,
                low: c.low,
                close: c.close,

                // Always present
                volume: c.volume ?? 0,
                open_interest: c.open_interest ?? 0,
            };

            // Last-value fields
            if ("change_oi" in c) {
                bucket.change_oi = c.change_oi;
            }

            result.push(bucket);

        } else {

            // UPDATE BUCKET
            bucket.high = Math.max(bucket.high, c.high);
            bucket.low = Math.min(bucket.low, c.low);
            bucket.close = c.close;

            // Sum-based fields
            bucket.volume += (c.volume ?? 0);
            bucket.open_interest += (c.open_interest ?? 0);

            // Last-value fields
            if ("change_oi" in c) {
                bucket.change_oi = c.change_oi;
            }
        }
    }

    return result;
}

// function openIndicatorAlertSettings(type,index) {


function activateIndicatorAlert(indicator_id, alertKey,index,period,timeframe,condition, offset, source, once, trigger_mode, msg, expires_on){

    console.log("indicator_id,index,period,timeframe,condition,msg>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>",indicator_id,alertKey,index,period,timeframe,condition,msg)
    // dvwap 0 undefined null cross_above DVWAP Alert
    let cfg = null;
    let superKey = null;

    const ts = timeframe == null ? null : timeframe_map[timeframe];
    if (indicator_id === "vwap" || indicator_id === "dvwap"){
        cfg = indicators[indicator_id];

        cfg.alert = true;
        cfg.condition = condition;
        cfg.msg = msg;
        cfg.hidden = false;
        indicators [indicator_id] = cfg;

    } else {
        cfg = indicators[indicator_id];

        const newRow = JSON.parse(JSON.stringify(cfg));

        newRow.period = period;
        newRow.timeframe = ts;
        newRow.alert = true;
        newRow.condition = condition;
        newRow.msg = msg;
        newRow.hidden = false;

        indicators[alertKey] = newRow;
    }    

    // saveIndicators();
    updateIndicatorsPanel();

    // send message to web socket 
    console.log("timeframes>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>",ts)
    sendWS({
        action_type     : "ALERT_ENABLED",                  //"INDICATOR_ALERT_ENABLED",

        chart_object    : "indicators",
        object_id       : indicator_id,

        condition       : condition,                        // cross_above cross_below, above(stay_above) below(stay_below)
        offset          : offset,

        once            : once,
        trigger_mode    : trigger_mode,

        trigger_action  : "popup",

        expires_on      : expires_on,
        msg             : msg,

        lhs_object_type : "price",              // price, indicators
        lhs_object_id   : "ltp",                // "ltp", "open", "high", "low", "close", "prev_close", "vwap"
        lhs_timeframe   : Number(timeframe),

        rhs_object_type : "indicators",
        rhs_object_id   : indicator_id,                         // vwap, ema_20_5m, range_85455224.topPrice, buy
        rhs_object_period: get_period_from_indicator(indicator_id),
        rhs_object_delta: get_delta_from_indicator(indicator_id),
        rhs_timeframe   : Number(timeframe)
    });
}

function get_period_from_indicator(indicator_id) {
    const parts = indicator_id.split("_")
    if (parts[0] === "vwap" || parts[0] === "dvwap" ) {
        console.log("Null value of period");
        return null;
    }
    else if (parts[0] === "sma" || parts[0] === "ema" ){
        return Number(parts[1]);
    }
}

function get_delta_from_indicator(indicator_id) {
    const parts = indicator_id.split("_")
    return null;
}

function syncAlertIndicatorsAcrossChartTF(){

    Object.entries(indicators).forEach(([key,list])=>{

        if(!Array.isArray(list)) return;

        list.forEach((cfg,index)=>{

            if(!cfg.alert) return;

            if(key==="ema"){
                addEMAIndicator(
                    "ema",
                    cfg.alert,
                    cfg.hidden,
                    cfg.period,
                    cfg.color,
                    cfg.timeframe,
                    index
                );
            }

            if(key==="sma"){
                addSMAIndicator(
                    "sms",
                    cfg.alert,
                    cfg.hidden,
                    cfg.period,
                    cfg.color,
                    cfg.timeframe,
                    index
                );
            }
        });
    });
}

function expandHigherTFToLowerTF(htfValues, lowerCandles){

    const filled = [];

    let j = 0;
    let lastValue = null;

    for(let i=0;i<lowerCandles.length;i++){

        const t = lowerCandles[i].time;

        while(
            j < htfValues.length &&
            htfValues[j].time <= t
        ){
            lastValue = htfValues[j].value;
            j++;
        }

        if(lastValue != null){
            filled.push({
                time:t,
                value:lastValue
            });
        }
    }

    return filled;
}

function compressLowerTFToHigherTF(lowTfData, highTfCandles){

    const result = [];

    for(let i=0;i<highTfCandles.length;i++){

        const start = highTfCandles[i].time;
        const end =
            i < highTfCandles.length - 1
            ? highTfCandles[i+1].time
            : start + 900; // fallback 15m

        const bucket = lowTfData.filter(
            x => x.time >= start && x.time < end
        );

        if(bucket.length){

            result.push({
                time:start,
                value:bucket[bucket.length-1].value
            });
        }
    }

    return result;
}


function toggleIndicatorAlert(indicator_id, index,send_to_ws=true) {
    
    if (indicator_id === null || indicator_id     === undefined) return;
    if (index        === null || index   === undefined) return;


    let superKey = null;
    let alertKey = superKey;

    console.log("indicator indicator_id and index:::::::", indicator_id, index,indicators, indicators[indicator_id].alert)

    // CURRENT INDICATOR ALERT VALUE IS TRUE
    if (indicator_id === "vwap" || indicator_id === "dvwap") {
        superKey = indicator_id;
        // If already enabled -> disable it
        if (indicators[indicator_id]?.alert) {
            indicators[indicator_id].alert = false;
            updateIndicatorsPanel();

            if (send_to_ws) {
                // send message to web socket 
                sendWS({
                    action_type: "ALERT_DISABLED",
                    chart_object: "indicators",                         // "action_lines", "simple_lines", "trend_lines", "indicators"
                    object_id: indicator_id,
                    data_field: "alert",
                    period: null,
                    timeframe: null,
                    alert: false,
                    hidden: indicators[indicator_id].hidden
                });
            }
        } else {
            openIndicatorAlertSettings(indicator_id, index);
        }
        
        
    }
    else if (indicators[indicator_id].alert) {

        indicators[indicator_id].alert = false;

        const storageKey = getStorageKey("indicators");
        localStorage.setItem(storageKey, JSON.stringify(indicators));
        const period = indicators[indicator_id].period;
        const tf = indicators[indicator_id].timeframe;
        const hidden = indicators[indicator_id].hidden;
        delete indicators[indicator_id];
        updateIndicatorsPanel();

        const tfText = rev_timeframe_map[tf]

        const alert_id = `indicator_${indicator_id}`;

        if (send_to_ws) {
            // send message to web socket 
            sendWS({
                action_type: "ALERT_DISABLED",
                chart_object: "indicators",                             // "action_lines", "simple_lines", "trend_lines", "indicators"
                object_id: indicator_id,
                data_field:"alert",
                period: period,
                timeframe: tf,
                alert: false,
                hidden: hidden
            });
        }

        console.log("Indicator alert toggled:", indicator_id);
    } else {
        // CASE 3 WHEN INDICATOR WITH ALERT IS DEAVTIVE OR FALSE
        openIndicatorAlertSettings(indicator_id, index);
    }

    
}


function openIndicatorAlertSettings(indicator_id, index){
    console.log("indicator indicator_id and vlaues>>>>>>>>>>>>>::::::::",indicator_id, index)

    let cfg = null;
    let period = null;
    let timeframe = null;
    let superKey = null;

    if (indicator_id === "vwap" || indicator_id === "dvwap") {
        cfg = indicators[indicator_id];
        superKey = indicator_id;
    } else {
        cfg = indicators[indicator_id];
        period = cfg.period;
        superKey = indicator_id.split("_")[0];
    }
    console.log("??????????????????????????????????????????????????", indicator_id,superKey, index,cfg)
    
    if(!cfg) return;

    const isNoTF =
        indicator_id === "vwap" ||
        indicator_id === "dvwap";

    const overlay = document.createElement("div");
    overlay.className = "alert-overlay";
    overlay.id = "indicatorAlertOverlay";

    const defaultTF = "3m";

    overlay.innerHTML = `
        <div class="alert-modal">

            <h3>📈 Indicator Alert</h3>

            <div style="margin-bottom:10px;">
                <b>${indicator_id.toUpperCase()}</b>
                ${period ? '(' + period + ')' : ''}
            </div>

            ${
                isNoTF ? '' :
                `
                <label>Timeframe</label>
                <select id="ind_tf">
                    <option value="1m">1 Minute</option>
                    <option value="3m" selected>3 Minute</option>
                    <option value="5m">5 Minute</option>
                    <option value="10m">10 Minute</option>
                    <option value="15m">15 Minute</option>
                    <option value="30m">30 Minute</option>
                    <option value="1h">1 Hour</option>
                    <option value="4h">4 Hour</option>
                    <option value="1D">1 Day</option>
                </select>
                `
            }

            <label>Trigger Mode</label>
            <select id="ind_mode">
                <option value="tick">On Tick</option>
                <option value="candle_close" selected>
                    On Candle Close
                </option>
            </select>

            <label>Condition</label>
            <select id="ind_condition">
                <option value="cross_above">Cross Above</option>
                <option value="cross_below">Cross Below</option>
                <option value="above">Stay Above</option>
                <option value="below">Stay Below</option>
            </select>

            <label>Offset</label>
            <input
                id="ind_offset"
                type="number"
                step="0.1"
                value="0"
            />

            <label>Message</label>
            <input
                type="text"
                id="ind_msg"
                value="${indicator_id.toUpperCase()}${isNoTF ? '' : defaultTF} Alert"
            />

            <label>Expires On</label>
            <input
                type="datetime-local"
                id="ind_expires"
            />

            <label>
                <input type="checkbox" id="ind_once" checked />
                Trigger only once
            </label>

            <div class="alert-actions">
                <button id="ind_activate">Activate</button>
                <button id="alert_crossover" title="Cross Over">🔀</button>
                <button id="ind_cancel">Cancel</button>
            </div>

        </div>
    `;

    document.body.appendChild(overlay);

    const tf = document.getElementById("ind_tf");

    if(tf) {
        tf.addEventListener("change", () => {
            document.getElementById("ind_msg").value =
                `${indicator_id.toUpperCase()}${tf.value} Alert`;
        });
    }


    // cancel
    document.getElementById("ind_cancel").onclick = () => {
        overlay.remove();
    };

    document.getElementById("alert_crossover").onclick = () => {
        overlay.remove();
        openIndicatorCrossoverOverlay();
    };

    // activate
    document.getElementById("ind_activate").onclick = () => {

        const tfText = isNoTF
            ? null
            : document.getElementById("ind_tf").value;

        const tfSec = isNoTF
            ? null
            : timeframe_map[tfText];

        const trigger_mode =
            document.getElementById("ind_mode").value;

        timeframe = isNoTF
            ? "1m"
            : document.getElementById("ind_tf").value;

        const condition =
            document.getElementById("ind_condition").value;

        const offset = Number(
            document.getElementById("ind_offset").value
        );

        const msg =
            document.getElementById("ind_msg").value;

        const once =
            document.getElementById("ind_once").checked;

        const expiresRaw =
            document.getElementById("ind_expires").value;

        const expires_on =
            expiresRaw
                ? Math.floor(
                    new Date(expiresRaw).getTime() / 1000
                  )
                : null;

        let alertKey = superKey;
        let source = superKey;

        // EMA / SMA style
        if(period && tfText){

            alertKey =
                `${superKey}_${period}_${tfText}`;

            source =
                `${superKey}_${period}.${tfSec}`;
        }

        console.log("??????????????????????????????????????????????????", alertKey,period,tfText)

        activateIndicatorAlert(
            indicator_id,
            alertKey,                // ema_20_3m
            index,
            period,
            timeframe,
            condition,
            offset,
            source,             // ema_20.300
            once,
            trigger_mode,
            msg,
            expires_on,
        );

        overlay.remove();
    };
}

function getAvailableIndicators() {
    let list = [];

    Object.keys(indicators).forEach(key => {

        if (key === "ema") {
            indicators.ema.forEach(e => {
                list.push(`ema_${e.period}`);
            });
        } else {
            list.push(key);
        }

        // include derived indicators like ema_50_5
        if (key.startsWith("ema_")) {
            list.push(key);
        }
    });

    return list;
}

function openIndicatorCrossoverOverlay() {

    const indicatorsList = getAvailableIndicators();

    const overlay = document.createElement("div");
    overlay.className = "alert-overlay";

    overlay.innerHTML = `
        <div class="alert-modal">

            <h3>🔀 Indicator Crossover</h3>

            <!-- INDICATORS -->
            <label>Indicators</label>
            <div style="display:flex; gap:10px;">
                <select id="lhs_indicator"></select>
                <select id="rhs_indicator"></select>
            </div>

            <!-- TIMEFRAMES -->
            <label>Timeframes</label>
            <div style="display:flex; gap:10px;">
                <select id="lhs_tf"></select>
                <select id="rhs_tf"></select>
            </div>

            <!-- CONDITION -->
            <label>Condition</label>
            <select id="crossover_condition">
                <option value="cross_above">Left crosses above Right</option>
                <option value="cross_below">Left crosses below Right</option>
            </select>

            <!-- ✅ NEW: TRIGGER MODE -->
            <label>Trigger Mode</label>
            <select id="crossover_trigger_mode">
                <option value="tick">On Tick</option>
                <option value="candle_close" selected>On Candle Close</option>
            </select>

            <!-- ✅ NEW: OFFSET -->
            <label>Offset</label>
            <input id="crossover_offset" type="number" step="0.1" value="0"/>

            <!-- ✅ NEW: EXPIRES -->
            <label>Expires On</label>
            <input id="crossover_expiry" type="datetime-local"/>

            <!-- MESSAGE -->
            <label>Message</label>
            <input id="crossover_msg" type="text" placeholder="Optional message"/>

            <label>
                <input id="crossover_once" type="checkbox" checked>
                Trigger only once
            </label>

            <div class="alert-actions">
                <button id="crossover_submit">Activate</button>
                <button id="crossover_cancel">Cancel</button>
            </div>

        </div>
    `;

    document.body.appendChild(overlay);

    // Populate dropdowns
    populateIndicatorDropdowns(indicatorsList);
    populateTimeframeDropdowns();

    // Submit
    document.getElementById("crossover_submit").onclick = () => {
        submitCrossoverAlert();
        overlay.remove();
    };

    document.getElementById("crossover_cancel").onclick = () => {
        overlay.remove();
    };
}

function filterRightDropdown(selectedLeft) {
    const rhs = document.getElementById("rhs_indicator");

    [...rhs.options].forEach(opt => {
        opt.disabled = (opt.value === selectedLeft);
    });
}

function filterLeftDropdown(selectedRight) {
    const lhs = document.getElementById("lhs_indicator");

    [...lhs.options].forEach(opt => {
        opt.disabled = (opt.value === selectedRight);
    });
}

function populateIndicatorDropdowns(indicatorsList) {
    const lhs = document.getElementById("lhs_indicator");
    const rhs = document.getElementById("rhs_indicator");

    if (!lhs || !rhs) return;

    // Clear existing
    lhs.innerHTML = "";
    rhs.innerHTML = "";

    // Default option
    const defaultOpt1 = document.createElement("option");
    defaultOpt1.value = "";
    defaultOpt1.textContent = "Select";
    defaultOpt1.disabled = true;
    defaultOpt1.selected = true;

    const defaultOpt2 = defaultOpt1.cloneNode(true);

    lhs.appendChild(defaultOpt1);
    rhs.appendChild(defaultOpt2);

    // Populate
    indicatorsList.forEach(ind => {
        const opt1 = document.createElement("option");
        opt1.value = ind;
        opt1.textContent = formatIndicatorLabel(ind);

        const opt2 = opt1.cloneNode(true);

        lhs.appendChild(opt1);
        rhs.appendChild(opt2);
    });

    // =========================
    // ✅ Auto-select first valid pair
    // =========================
    if (lhs.options.length > 1) lhs.selectedIndex = 1;
    if (rhs.options.length > 2) rhs.selectedIndex = 2;

    // =========================
    // ✅ Prevent same selection immediately
    // =========================
    filterRightDropdown(lhs.value);
    filterLeftDropdown(rhs.value);

    // =========================
    // ✅ Attach listeners (real-time prevention)
    // =========================
    lhs.addEventListener("change", () => {
        filterRightDropdown(lhs.value);
    });

    rhs.addEventListener("change", () => {
        filterLeftDropdown(rhs.value);
    });
}

function formatIndicatorLabel(key) {
    if (key === "dvwap") return "DVWAP";

    if (key.startsWith("ema")) {
        const parts = key.split("_");

        if (parts.length >= 2) {
            const period = parts[1];
            const tf = parts[2] ? ` (${parts[2]})` : "";
            return `EMA ${period}${tf}`;
        }
    }

    return key.toUpperCase();
}

function submitCrossoverAlert() {

    const lhs = document.getElementById("lhs_indicator").value;
    const rhs = document.getElementById("rhs_indicator").value;

    const lhs_tf = Number(document.getElementById("lhs_tf").value);
    const rhs_tf = Number(document.getElementById("rhs_tf").value);

    const condition = document.getElementById("crossover_condition").value;

    // ✅ NEW
    const trigger_mode = document.getElementById("crossover_trigger_mode").value;
    const offset = Number(document.getElementById("crossover_offset").value);

    const msg = document.getElementById("crossover_msg").value;
    const once = document.getElementById("crossover_once").checked;

    // ✅ NEW: expiry
    const expiry_input = document.getElementById("crossover_expiry").value;
    let expires_on = null;

    if (expiry_input) {
        expires_on = new Date(expiry_input).getTime() / 1000;
    }


    let parts = lhs.spilt("_");
    let lhs_source ; 
    let rhs_source ; 
    if (parts[0] == "vwap" || parts[0] == dvwap) {
        lhs_source = parts[0] ;
    } else {
        const tf = timeframe_map[parts[2]]
        lhs_source = `${parts[0]}_${parts[1]}.${tf}`
    }

    parts = rhs.spilt("_");
    if (parts[0] == "vwap" || parts[0] == dvwap) {
        rhs_source = parts[0] ;
    } else {
        const tf = timeframe_map[parts[2]]
        rhs_source = `${parts[0]}_${parts[1]}.${tf}`
    }

    /*
    AT EVERY CORSSOVER BOTH INDICATORS WILL BE CREATED 
    BOTH INDICATOR OR LINE DATA WILL BE SAVED TO 
    RESPECTIVE DICTIONARIES =>  "action_lines", "simple_lines", "trend_lines", "indicators"
    WHERE ALERT WILL BE TRUE
    IN CASE OF CORSSOVER WITH ANY LINES(action,simple,trend)
    THEIR ALERT WILL NOT BE SEEN AS ACTIVE ALERT BUT
    ANY LINE/INDICATOR DELETION
    FIRST CHECK ANY ALERT IS ACTIVE AT THAT LINE OR INDICATOR
    INDEPENDENTLY OR CROSSOVER
    REMOVE ALERT WILL SHOW chart_object =>indicators_crossover,
    price_crossover and object_id
    BEFORE CONFIRMATION OF ALERT REMOVE OR DELETE LINE WITH ALERT HANDLING 
    */

    sendWS({
        action_type     : "ALERT_ENABLED_CROSSOVER",
        chart_object    : "indicators,indicators",                          // "action_lines", "simple_lines", "trend_lines", "indicators"
        object_id       : `${lhs},${rhs}`,

        condition       : condition,
        offset          : offset,

        once            : once,
        trigger_mode    : trigger_mode,

        trigger_action  : "popup",

        expires_on      : expires_on,
        msg             : msg,


        lhs_type        : "indicators",                 // price, indicators
        lhs_object_id   : lhs,                         // vwap, ema_20_5m, range_85455224.topPrice, buy
        lhs_timeframe   : lhs_tf,

        rhs_type        : "indicators",
        rhs_object_id   : rhs,                         // vwap, ema_20_5m, range_85455224.topPrice, buy
        rhs_timeframe   : rhs_tf,
   
    });

    console.log("🔀 Crossover alert created:", lhs, condition, rhs);
}

function populateTimeframeDropdowns() {
    const tfs = [
        { val: 60, label: "1m" },
        { val: 300, label: "5m" },
        { val: 900, label: "15m" }
    ];

    ["lhs_tf", "rhs_tf"].forEach(id => {
        const el = document.getElementById(id);
        tfs.forEach(tf => {
            const opt = document.createElement("option");
            opt.value = tf.val;
            opt.textContent = tf.label;
            el.appendChild(opt);
        });
    });
}

// ```python
// import pandas as pd
// import numpy as np
// import matplotlib.pyplot as plt

// # --- CORE EMA LOGIC (Remains unchanged as it only depends on Close) ---

// def generate_time_invariant_ema(df: pd.DataFrame, period: int = 20) -> pd.Series:
//     """
//     Calculates the EMA on the highest available resolution (assumed 1-minute)
//     and returns this signal series.
//     """
//     print("--- Step 1: Calculating EMA on highest resolution (1-Minute) ---")
//     # We only use the 'Close' price for the EMA calculation
//     ema_signal = df['Close'].ewm(span=period, adjust=False).mean()
//     return ema_signal

// def resample_indicator(ema_series: pd.Series, target_freq: str) -> pd.Series:
//     """
//     Resamples the calculated EMA signal (time-invariant) to the specified
//     target frequency by taking the value at the end of the new aggregation period.
//     """
//     print(f"\n--- Step 2: Resampling EMA signal to {target_freq} ---")

//     # Resample the indicator down. We use .last() to take the value
//     # calculated at the close of the new aggregation period.
//     resampled_signal = ema_series.resample(target_freq).last().ffill()

//     return resampled_signal

// # --- DATA SIMULATION (Updated to include Volume and OpenInterest) ---

// def create_simulated_data(start_date, periods):
//     """
//     Creates high-frequency OHLCV data for testing, simulating Volume and Open Interest.
//     """
//     np.random.seed(42)

//     # Base Price Simulation (OHLC)
//     price_changes = np.random.randn(periods) * 0.05
//     prices = [100.0]
//     for i in range(1, periods):
//         price = prices[-1] + np.random.uniform(-0.5, 0.5) + price_changes[i]
//         prices.append(price)

//     data = pd.DataFrame({
//         'Close': prices,
//     })
//     data['Open'] = data['Close'].shift(1).fillna(100)
//     data['High'] = data[['Open', 'Close']].max(axis=1) + np.random.uniform(0.1, 0.5, periods)
//     data['Low'] = data[['Open', 'Close']].min(axis=1) - np.random.uniform(0.1, 0.5, periods)

//     # New Variables Simulation (V, OI)
//     data['Volume'] = np.random.randint(1000, 5000, periods)
//     data['OpenInterest'] = np.random.randint(500, 3000, periods)

//     # Set the index to simulate 1-minute data
//     index = pd.date_range(start=start_date, periods=periods, freq='min')
//     data.index = index
//     return data

// # ========================================================
// # PRIMARY EXECUTION
// # =====================================================================

// # Parameters
// START_DATE = '2023-01-01'
// PERIODS = 200 # Data points needed for a sufficient test length
// EMA_PERIOD = 20

// # 1. Generate 1-Minute Data (Highest Resolution)
// df_1min = create_simulated_data(START_DATE, PERIODS)
// print(f"Data generated at 1-minute resolution ({len(df_1min)} points).")
// print("Available Columns:", df_1min.columns.tolist())


// # 2. Calculate the Ground Truth Signal (EMA on 1-min data)
// ema_1min_signal = generate_time_invariant_ema(df_1min, EMA_PERIOD)

// # 3. Resample the Signal for Different Timeframes
// ema_5min = resample_indicator(ema_1min_signal, '5T')
// ema_15min = resample_indicator(ema_1min_signal, '15T')


// # =====================================================================
// # VALIDATION AND VISUALIZATION
// # =========================================================================

// print("\n=====================================================")
// print("✨ Validation Check: Multi-Timeframe Consistency")
// print("==================================================")

// # Display a comparison for a specific date window
// sample_date = '2023-01-05'
// print(f"\n--- Comparison of EMA Signals around {sample_date} ---")

// # Create a dataframe combining the signals on the same time index range
// comparison = pd.DataFrame({
//     'EMA 5 Min': ema_5min,
//     'EMA 15 Min': ema_15min
// }).loc[sample_date:sample_date + pd.Timedelta(hours=1), :]

// print(comparison)
// print("\n(Notice that the signals track the underlying momentum despite the differing periods.)")


// # --- Plotting the Results ---
// fig, axes = plt.subplots(3, 1, figsize=(14, 12), sharex=True)

// # Plot 1: Volume/Volume Proxy (Optional, showing available data)
// fig.top.plot(y=df_volume.iloc[:50], label='Volume Proxy', alpha=0.5)
// fig.top.set_title("Volume / Volume Proxy (Simulated Time Series)")
// fig.top.set_ylabel("Volume")

// # Plot 2: EMA Signal
// fig.mid.plot(y=df['Close'].iloc[:50], label='Close Price', alpha=0.7)
// fig.mid.plot(y=df['Close'].iloc[:50], label='EMA Signal', linestyle='--', alpha=0.8)
// fig.mid.set_title("Price Action and EMA Signal")
// fig.mid.set_ylabel("Price")

// # Plot 3: Time Index (Bottom Plot)
// fig.bottom.set_title("Time Index")
// fig.bottom.set_ylabel("")


// plt.show()
// ```


// if(indicatorTF > chartTF)
//    expandHigherToLower();

// else if(indicatorTF < chartTF)
//    compressLowerToHigher();

// else
//    normalPlot();


function resetRefreshButton() {
    const refreshBtn = document.getElementById('refreshBtn');
    if (refreshBtn) {
        refreshBtn.innerHTML = '🔄';
        refreshBtn.disabled = false;
        refreshBtn.title = 'Refresh Chart Data';
        
        // Remove any animation classes
        refreshBtn.classList.remove('refreshing', 'cooldown-countdown');
        
        console.log('✅ Refresh button reset to normal state');
    }
    
    // Also hide loading if it's showing
    hideLoading();
}

// ✅ NEW: Clean up all localStorage entries for old symbol
function cleanupOldSymbolData(oldSymbol) {
    if (!oldSymbol) return;
    
    console.log(`🧹 Cleaning up localStorage for old symbol: ${oldSymbol}`);
    
    const keysToRemove = [];
    
    // Find all localStorage keys for the old symbol
    for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        
        // Check for various patterns that might belong to old symbol
        if (key && (
            key.includes(`${oldSymbol}::`) ||                    // Current format
            key === `${oldSymbol}_latest_state` ||              // Latest state reference
            key === `chart_state_${oldSymbol}` ||               // Legacy format
            key === `${oldSymbol}_chartState` ||                // Another legacy format
            key.startsWith(`${oldSymbol}_`) ||                  // Generic old symbol prefix
            (key.includes('::') && key.split('::')[0] === oldSymbol) // Pattern with layout_id
        )) {
            keysToRemove.push(key);
            console.log(`🗑️ Marked for removal: ${key}`);
        }
    }
    
    // Remove all marked keys
    keysToRemove.forEach(key => {
        localStorage.removeItem(key);
        console.log(`✅ Removed: ${key}`);
    });
    
    console.log(`🧹 Cleanup complete for ${oldSymbol}, removed ${keysToRemove.length} items`);
}


// let mouseDownX = null;
// let mouseDownY = null;
// let isMouseDown = false;

// Single function to handle all three events
function handleChartEvent(event) {
    // console.log("function handleChartEvent(event)")
    //const eventType = event.type; // 'mousedown', 'mousemove', 'wheel', 'mouseup'
    const mouseX = event.clientX - chartContainer.getBoundingClientRect().left;
    const mouseY = event.clientY - chartContainer.getBoundingClientRect().top;
    
    // Additional info for specific events:
    if (event.type === 'mousedown') {
        mouseDownX = mouseX;
        mouseDownY = mouseY;
        isMouseDown = true;

        // "Live mode enabled for" link to adjust code

        // ── Vertical line: click-anywhere-to-jump ─────────────────────────
        // Only fires when V-Line is ON and the user clicks on the chart canvas
        // (not on the hit-zone, which has its own mousedown handler).
        if (vlineEnabled) {
            // _vlineHandleChartClick(event.clientX);
        }
        //console.log('Mouse pressed at:', { x: mouseX, y: mouseY, button: event.button });
        //console.log('Mouse pressed at2:', { x: mouseDownX, y: mouseDownY, button: event.button });
    }
    if (event.type === 'wheel') {
        //console.log('Scroll event:', { deltaY: event.deltaY, deltaX: event.deltaX });
        return;
    }
    if (event.type === 'mousemove') {
        //console.log('Mouse moving:', { x: mouseX, y: mouseY });
        if (isMouseDown){
            mouseDownX = mouseX ;
            mouseDownY = mouseY ;
            isMouseDown = false;
            console.log('Mouse dragging:', { x: mouseDownX, y: mouseDownY });
        };

        // Get all canvas elements in chart
        const canvases = document.querySelectorAll('#chart canvas');

        // Find canvas with zIndex: 1
       // const zIndex1Canvas = Array.from(canvases).find(canvas => {
        //    return canvas.style.zIndex === '1';
        //});

        // Or with computed style
        const zIndex1Canvas = Array.from(canvases).find(canvas => {
            return window.getComputedStyle(canvas).zIndex === '3';
        });
        //console.log("array for check**********",zIndex1Canvas)
        //console.log("array2 for check**********",event.target)

        if (zIndex1Canvas) {
            zIndex1Canvas.addEventListener('mouseup', handleChartEvent2);
        }
    
    }

    if (event.type === 'mouseup') {
        //console.log("Mouse up event type::::",event.type)
        //console.log('Mouseup on:', event.target); // Mouseup on: <canvas width=​"1492" height=​"722" style=​"width:​ 1492px;​ height:​ 722px;​ position:​ absolute;​ z-index:​ 2;​ left:​ 0px;​ top:​ 0px;​">​

        isMouseDown = false;

        const canvas = event.target;

        // Get width/height attributes
        const width = canvas.width;        // 1492 (number)
        const height = canvas.height;      // 722 (number)
        
        // Get computed style
        const style = canvas.style;
        const styleWidth = style.width;    // "1492px"
        const styleHeight = style.height;  // "722px"
        const left = style.left;           // "0px"
        const top = style.top;             // "0px"
        const zIndex = style.zIndex;       // "2"
        
        console.log('Canvas:', { width, height, styleWidth, styleHeight, left, top, zIndex });

        //const visibleRange = chart.timeScale().getVisibleRange();
        //const priceRange = chart.priceScale('right').getVisibleRange();
        //const low = priceScale.getVisiblePriceRange().from;
        //const high = priceScale.getVisiblePriceRange().to;
        //console.log("priceScale:::",{"low":priceRange})

        if (isMouseDown) {
            isMouseDown = false;
            console.log('Mouse released after dragging');
        };                    
    }

    if (event.buttons > 0) {
        // Mouse is moving while button is pressed (dragging)
        //console.log('2. Mouse dragging:', { x: mouseX, y: mouseY });
        return;
    }
}

function handleChartEvent2(event) {
    console.log('z index value when mouse up>>>>>>>>>>>>>>>>>>>>>',event);
}

function removeEverythingFromChart() {
    clearAllWithLocalStorage(false);
    removeAllLines( send_to_ws = true)
    removeAllLines(false);      // removes price lines & buttons
    removeAllIndicators(false);
    // 🔥 RESET OLD STATE
    trading_tips = {};
    tipSignals = {
        buy: null,
        sell: null,
        target: null,
        sl: null
    };

    // remove old UI
    const oldContainer = document.getElementById("leftSignalContainer");
    if (oldContainer) oldContainer.remove();
    // 🔥 CLEAR markers when chart reloads
    chartMarkers = [];

    if (candlestickSeries) {
        try {
            candlestickSeries.setMarkers([]);
        } catch (e) {}
    }
}

// =============================================================================
// VERTICAL LINE — full implementation
// =============================================================================

/**
 * Toggle the vertical line on / off.
 * • ON  → places line at last candle, sets up listeners.
 * • OFF → hides line, tears down listeners.
 */

/**
 * Safely remove vertical line
 */
function removeVerticalLine() {
    if (!window.vLineSeries) return;

    try {
        chart.removeSeries(window.vLineSeries);
        console.log("Vertical line removed");
    } catch (error) {
        console.debug("Series already removed:", error.message);
    } finally {
        window.vLineSeries = null;
    }
}

function getCandleTimeForLineTime(lineTime, clamp = true) {
    if (!allCandlestickData || allCandlestickData.length === 0 || lineTime == null) {
        return null;
    }

    // allCandlestickData must be sorted ascending by time
    let leftIndex = 0;
    let rightIndex = allCandlestickData.length - 1;
    let resultIndex = -1;

    // Find greatest candle.time <= lineTime
    while (leftIndex <= rightIndex) {
        const mid = Math.floor((leftIndex + rightIndex) / 2);
        const midTime = allCandlestickData[mid].time;

        if (midTime <= lineTime) {
            resultIndex = mid;
            leftIndex = mid + 1;
        } else {
            rightIndex = mid - 1;
        }
    }

    // lineTime is before first candle
    if (resultIndex === -1) {
        return clamp ? allCandlestickData[0].time : null;
    }

    // lineTime is after last candle
    if (resultIndex === allCandlestickData.length - 1) {
        return clamp ? allCandlestickData[resultIndex].time : null;
    }

    // This candle satisfies:
    // allCandlestickData[resultIndex].time <= lineTime
    // allCandlestickData[resultIndex + 1].time > lineTime
    return allCandlestickData[resultIndex].time;
}

function addVerticalLineAtLastCandle(time=null, send_to_ws=false) {
    console.log("addvertical line>>>>>>>>>>>>",!chart, !allCandlestickData, allCandlestickData.length)
    if (!chart || !allCandlestickData || allCandlestickData.length === 0) return;

    // Always remove existing line first to prevent duplicates
    removeVerticalLine();

    const lineTime = time ?? allCandlestickData[allCandlestickData.length - 1].time;

    // const prices = allCandlestickData.map(c => [c.high, c.low]).flat();
    const prices = allCandlestickData.flatMap(c => [c.high, c.low]);

    // Get price range (to stretch full height)
    const pmax = Math.max(...prices);
    const pmin = Math.min(...prices);

    const valueDict = getVisiblePriceScaleRange();
    const vmax = valueDict["highestPrice"];
    const vmin = valueDict["lowestPrice"];

    const max = Math.max(pmax,vmax);
    const min = Math.min(pmin,vmin);

    
    // Create new vertical line series
    try {
        window.vLineSeries = chart.addLineSeries({
            color: 'yellow',
            lineWidth: 2,
            priceLineVisible: false,
            lastValueVisible: false,
            crosshairMarkerVisible: false,
        });

        const hasLineTime = allCandlestickData.some(candle => candle.time === lineTime);

        if (hasLineTime) {
            // Draw vertical line using 2 points
            window.vLineSeries.setData([
                { time: lineTime, value: min },
                { time: lineTime, value: max }
            ]);

            const start_time = allCandlestickData[0].time
            const istOffsetMs = (5 * 60 + 30) * 60 * 1000;
            const date = new Date(lineTime*1000 - istOffsetMs)

            // Get selected replay timeframe
            const replay_tf =
                document.getElementById("replay-timeframe-select")?.value || "tick";

            console.log("Replay TF:", replay_tf);

            if (send_to_ws) {
                sendWS({
                    action_type: "REPLAY_VLINE",

                    vline_time: lineTime,
                    start_time: start_time,
                    replay_timeframe: replay_tf
                });
            }            

            // Output the results in different formats
            // console.log(date.toString());       // Full string representation in local timezone
            // console.log(date.toLocaleString()); // Localized date and time string
            // console.log(date.toISOString());    // Standardized ISO format (UTC)
            console.log("🧹🧹🧹🧹🧹🧹🧹🧹🧹🧹🧹🧹🧹🧹🧹🧹🧹Vertical line added at time:", lineTime, date);
        } else {
            const newLineTime = getCandleTimeForLineTime(lineTime) ;
            // Draw vertical line using 2 points
            window.vLineSeries.setData([
                { time: newLineTime, value: min },
                { time: newLineTime, value: max }
            ]);

            const d = new Date(newLineTime)
            console.log("🧹🧹🧹🧹🧹🧹🧹🧹🧹🧹🧹🧹🧹🧹🧹🧹🧹Vertical line added at time2:", lineTime,newLineTime,d);

        }
        

        
    } catch (error) {
        console.error("Error adding vertical line:", error);
        window.vLineSeries = null;
    }
    
}


function toggleVerticalLine() {
    vlineEnabled = !vlineEnabled;

    const btn = document.getElementById('vlineBtn');
    const replayToolbar = document.getElementById("replay-toolbar");

    if (vlineEnabled) {
        // place at last candle initially
        if (allCandlestickData?.length > 0) {

            if (!verticalLinePrimitive) {
                vlineTime = allCandlestickData[allCandlestickData.length - 1].time;
                // vlineTime = lineTime //+ (5 * 60 + 30) * 60
                addVerticalLineAtLastCandle(vlineTime);
            }

            
            if (replayToolbar) {
                replayToolbar.style.display = "flex";
            }

            if (tooltipEnabled) toggleTooltip();
        } 

        btn.classList.add('vline-active');
        btn.innerHTML = '📏 V-Line <span style="font-size:9px;opacity:0.8">ON</span>';

    } else {

        // hide toolbar
        if (replayToolbar) {
            replayToolbar.style.display = "none";
        }

        console.log("vLineSeries>>>>>>>>>>>>>>>>>>>>>>>",window.vLineSeries)
        // remove vertical line


        try {

            chart.removeSeries(window.vLineSeries);


        } catch (e) {
            console.warn(
                "VLine remove failed",
                e
            );
        }

        verticalLinePrimitive = null;


        vlineTime = null;

        btn.classList.remove('vline-active');
        btn.innerHTML = '📏 V-Line';
    }
}





// =============================================================================
// END VERTICAL LINE
// =============================================================================

loadDarkModePreference();

function connectWebSocket() {
    console.log("=== DEBUG START ===");

    // Check 1: Is wsConfig defined?
    console.log("1. window.wsConfig exists?", !!window.wsConfig);
    if (window.wsConfig) {
        console.log("   wsConfig:", window.wsConfig);
        console.log("   host type:", typeof window.wsConfig.host, "value:", window.wsConfig.host);
        console.log("   port type:", typeof window.wsConfig.port, "value:", window.wsConfig.port);
    }

    // Get config safely
    console.log("windows.wsConfig:",JSON.stringify(window.wsConfig));
    const protocol = location.protocol === "https:" ? "wss" : "ws";
    const host = window.wsConfig.host;
    const port = window.wsConfig.port;

    let wsUrl = `${protocol}://${host}:${port}`;
    console.log("WS URL:", wsUrl);
    
    // CREATE ws variable here, not inside try block
    

    try {
        ws = new WebSocket(wsUrl);
    } catch (error) {
        wsUrl = `${protocol}://${host}:${port}`;
        console.error("Failed to create WebSocket:", error);
        return;
    }

    // Check if ws was created
    if (!ws) {
        console.error("WebSocket is null!");
        return;
    }

    ws.onopen = function() {
        // Send READY signal to server
        console.log("CHART_READYCHART_READYCHART_READYCHART_READYCHART_READYCHART_READYCHART_READYCHART_READY::::", window.wsConfig.layout_id)
        sendWS({
            action_type: "CHART_READY",
            message: "Chart loaded and ready for updates"
        });
    };

    ws.onmessage = function(event) {
        // console.log("📥 FROM BACKEND:", event.data);
        // ***at the time of swap or symbol change self.servers in ftFinal also update both dictionaries or update  single dict on symbol change*****

        const validActions = ['SYMBOLKEY_CHANGE', 'UPDATE_WEB_CHART'];
        try {
            const msg = JSON.parse(event.data);
            // console.log("^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^",msg)

            if (msg.action_type === "LIVE_TICK") {
                // console.log("LIVE_TICK",msg);
                getDataFmDB(msg);
            }

            else if (msg.action_type === "PNL_UPDATE") {
                updatePnL(msg.pnl, msg.pnl_percentage || 0);
            }

            else if (msg.action_type === "UPDATE_WEB_CHART_HISTORICAL_DATA") {
                
                const s  = symbolKey;
                const st = savedLayoutID;
                const tf = currentTimeframe;
                const df = msg.data_from;
                console.log("🔥🔥🔥❗❗❗❗❗❗got msg for UPDATE_WEB_CHART_HISTORICAL_DATA",tf, st, s, df)
                removeEverythingFromChart();
                initChart(tf, st, s, df);
            }

            else if (validActions.includes(msg.action_type)) {
                const s  = symbolKey;
                const st = savedLayoutID;
                const tf = currentTimeframe;
                const df = "";
                removeEverythingFromChart();
                initChart(tf, st, s, df);
            }

            
            else if (msg.action_type === "tradingTips") {

                data = {
                  "stock_name": "LARTOU",
                  "action_type": "buy",
                  "recommended_price_from": "3515",
                  "recommended_price_to": "3518",
                  "target_price": "3554",
                  "sltp_price": "3497"
                };
                window.currentTipData = data;
                loadTradingTips(data);
            }

            else if (msg.action_type === "ERROR_MSG_TO_WEB") {
                // showNotification('⚠️ Refresh timeout - Tkinter may be unavailable', 'warning');
                showTkinterNotification(
                    `⚠️${msg.status}: ${msg.msg}`,
                    'warning',
                    2000
                );
                return;
            }
            // MESSAGE_REMOVED_COLUMNS_LIST

            else if (msg.action_type === "REMOVE_ALL_LINES_REQUEST_DATA") {
                console.log("⚠️⚠️⚠️⚠️⚠️REMOVE_ALL_LINES_REQUEST_DATA⚠️⚠️⚠️⚠️")
                requestReceivedRemoveAllLines(msg.status,msg.objects);
            }

            //------------------------FINAL REMOVING OF OBJECTS FROM CHART----------------------
            else if (msg.action_type === "REMOVE_ALL_SIMPLE_LINES_OBJECTS") {
                const send_to_ws = false;
                // removeAllSimpleLines(send_to_ws);
            }

            else if (msg.action_type === "REMOVE_ALL_ACTION_LINES_OBJECTS") {
                console.log("⚠️⚠️⚠️⚠️⚠️ REMOVE_ALL_ACTION_LINES_OBJECTS ⚠️⚠️⚠️⚠️")
                const send_to_ws = false;
                removeAllActionLines(send_to_ws);
            }

            else if (msg.action_type === "REMOVE_ALL_RANGE_LINES_OBJECTS") {
                console.log("⚠️⚠️⚠️⚠️⚠️ REMOVE_ALL_RANGE_LINES_OBJECTS ⚠️⚠️⚠️⚠️")
                const send_to_ws = false;
                removeAllRangeLines(send_to_ws);
            }

            else if (msg.action_type === "REMOVE_ALL_TREND_LINES_OBJECTS") {
                const send_to_ws = false;
                // removeAllTrendLines(send_to_ws);
            }

            else if (msg.action_type === "REMOVE_ALL_INDICATORS_OBJECTS") {
                console.log("⚠️⚠️⚠️⚠️⚠️ REMOVE_ALL_INDICATORS_OBJECTS ⚠️⚠️⚠️⚠️")
                const send_to_ws = false;
                removeAllIndicators(send_to_ws);
            }
            //------------------------FINAL REMOVING OF OBJECTS FROM CHART----END------------------

            else if (msg.action_type === "ALERT_DISABLED") {
                console.log("msg🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥 Alert disabled::::",msg)
                if (savedLayoutID === msg.layout_id && 
                savedGridNo === msg.grid_no &&
                symbolKey === msg.symbolKey) {
                    if (msg.chart_object === "range_lines") {
                        const r = ranges[msg.object_id];
                        if (!r) return;
                        const alertBtn = document.getElementById(`range_alert_btn_${msg.object_id}`);
                        if (r.alert) {
                            r.alert = false;  //DISABLE ALERT
                            r.alertTriggered = false;
                            // change icon
                            if (alertBtn) {
                                alertBtn.innerHTML = "🔕"; // crossed bell
                            }
                            saveRangesToStorage();
                            // toggleRangeAlert(r);
                            updateLinesPanel();
                        }

                    } else if (msg.chart_object === "action_lines") {
                        const send_ws = false;
                        disableActionLineAlert(msg.object_id, send_ws);
                        updateLinesPanel();
                    } else if (msg.chart_object === "indicators") {
                        const indicator_key = msg.indicator_key
                        const index = 0;
                        const send_to_ws = false;
                        toggleIndicatorAlert(msg.object_id,send_to_ws)
                    }
                }
            }


            else if (msg.action_type === "ORDER_STATUS") {
                // Order status update from Tkinter
                handleOrderStatus(msg);
            }

            else if (msg.action_type === "NOTIFICATION") {
                // Direct notification from Tkinter
                showTkinterNotification(
                    msg.message || msg.content,
                    msg.notification_type || 'info',
                    msg.duration || 5000
                );
            }

            else if (msg.action_type === "ORDER_CONFIRMATION") {
                // Order confirmation
                showTkinterNotification(
                    `✅ Order ${msg.order_id ? msg.order_id + ' ' : ''}placed: ${msg.message}`,
                    'success',
                    5000
                );
                
                // Optional: Update order button visually
                if (msg.line_id) {
                    updateOrderButtonStatus(msg.line_id, 'filled');
                }
            }
            else if (msg.action_type === "ORDER_REJECTED") {
                // Order rejected
                showTkinterNotification(
                    `❌ Order rejected: ${msg.message || msg.reason}`,
                    'error',
                    5000
                );
                
                // Optional: Update order button visually
                if (msg.line_id) {
                    updateOrderButtonStatus(msg.line_id, 'rejected');
                }
            }
            else if (msg.action_type === "ORDER_PENDING") {
                // Order pending
                showTkinterNotification(
                    `⏳ Order pending: ${msg.message}`,
                    'info',
                    3000
                );
                
                if (msg.line_id) {
                    updateOrderButtonStatus(msg.line_id, 'pending');
                }
            }

            else if (msg.action_type === "LINE_ADDED") {
                handleLineAdded(msg);
            }
            else if (msg.action_type === "ACTION_LINE_UPDATED") {
                console.log("📤📤📤🔴🔴🔴🔴📤📤📤")
                handleLineUpdated(msg);
            }
            else if (msg.action_type === "LINE_DELETED") {
                handleLineDeleted(msg);
            }
            else if (msg.action_type === "LINE_HIDDEN") {
                handleLineHidden(msg);
            }
            
            
            // Handle other messages
            else if (msg.action_type === "ACTION_LINE_ADDED" || msg.action_type === "RANGE_LINE_ADDED") {
                // These are echoes of our own actions, ignore or handle as needed
                console.log("📨 Echo from server:", msg.action_type);
            }

            else if (msg.action_type === "MODE_CHANGED") {
                //📄 PAPER 💰 REAL
                // Only change mode if the key matches symbolKey
                if (msg.key === symbolKey || !msg.key) {
                    tradingMode = msg.mode.toUpperCase();
                    document.getElementById("modeToggleBtn").innerText = tradingMode;
                    console.log(`✅ Mode changed to: ${tradingMode} for symbol: ${symbolKey}`);
                } else {
                    console.log(`⚠️ Mode change ignored - key mismatch. Current: ${symbolKey}, Received: ${msg.key}`);
                }
            }

            //if (msg.action_type === "CANDLES_UPDATED" && msg.key === wsConfig.symbol) {
            //    console.log('Chart update received for:', wsConfig.symbol);
            // Add your chart refresh logic here
            // For example: initChart(currentTimeframe);
            //}
        } catch (error) {
            console.error('Error processing WebSocket message:', error);
        }
    };
    ws.onerror = function(error) {console.error('WebSocket error:', error);};
    ws.onclose = function(event) {console.log('WebSocket disconnected');};


    // ... rest of WebSocket handlers
}




function getCurrentDateTime() {
    const now = new Date();

    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');

    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    const seconds = String(now.getSeconds()).padStart(2, '0');

    return `${year}-${month}-${day}_${hours}:${minutes}:${seconds}`;
}


    // -----------------------------
    // APPLY DARK / LIGHT MODE
    // -----------------------------
    function applyThemeToCalendarHeadder() {
        const darkMode =
            document.body.classList.contains("dark") ||
            document.body.classList.contains("dark-mode") ||
            document.body.dataset.theme === "dark";

        if (darkMode) {
            popup.style.background = "#1e1e1e";
            popup.style.color = "#ffffff";
            popup.style.border = "1px solid #555";

            picker.style.background = "#2b2b2b";
            picker.style.color = "#ffffff";
            picker.style.border = "1px solid #666";
        } else {
            popup.style.background = "#ffffff";
            popup.style.color = "#000000";
            popup.style.border = "1px solid #ccc";

            picker.style.background = "#ffffff";
            picker.style.color = "#000000";
            picker.style.border = "1px solid #ccc";
        }
    }

    // -----------------------------
    // POSITION BELOW BUTTON
    // -----------------------------
    function positionPopup() {
        const rect = btn.getBoundingClientRect();

        popup.style.position = "fixed";
        popup.style.left = rect.left + "px";
        popup.style.top = (rect.bottom + 6) + "px";
        popup.style.zIndex = "99999";
    }

document.addEventListener('DOMContentLoaded', function() {

    startTimeUpdates();
    initChart('1m',savedLayoutID);            

    // Load saved preference
    const savedMode = localStorage.getItem('chartDarkMode');
    console.log("const savedMode >>>> ",savedMode,isDarkMode)
    if (savedMode === 'true') {
        // Apply dark mode after a short delay
        setTimeout(() => {
            isDarkMode = true;
            toggleDarkMode();
        }, 100);
    }

    // below code inside DOMContentLoaded is only for calendar button
    const btn = document.getElementById("calendarBtn");
    const popup = document.getElementById("calendarPopup");
    const picker = document.getElementById("calendarSelected");
    const cancelBtn = document.getElementById("calendarCancel");
    const submitBtn = document.getElementById("calendarSubmit");

    // -----------------------------
    // OPEN POPUP + CALENDAR
    // -----------------------------
    btn.onclick = function (e) {
        e.stopPropagation();

        applyThemeToCalendarHeadder();
        positionPopup();

        popup.style.display = "block";

        // delay fixes top-left issue
        setTimeout(() => {
            if (picker.showPicker) {
                picker.showPicker();
            } else {
                picker.focus();
                picker.click();
            }
        }, 50);
    };

    // -----------------------------
    // APPLY DARK / LIGHT MODE
    // -----------------------------
    function applyThemeToCalendarHeadder() {
        const darkMode =
            document.body.classList.contains("dark") ||
            document.body.classList.contains("dark-mode") ||
            document.body.dataset.theme === "dark";

        if (darkMode) {
            popup.style.background = "#1e1e1e";
            popup.style.color = "#ffffff";
            popup.style.border = "1px solid #555";

            picker.style.background = "#2b2b2b";
            picker.style.color = "#ffffff";
            picker.style.border = "1px solid #666";
        } else {
            popup.style.background = "#ffffff";
            popup.style.color = "#000000";
            popup.style.border = "1px solid #ccc";

            picker.style.background = "#ffffff";
            picker.style.color = "#000000";
            picker.style.border = "1px solid #ccc";
        }
    }

    // -----------------------------
    // POSITION BELOW BUTTON
    // -----------------------------
    function positionPopup() {
        const rect = btn.getBoundingClientRect();

        popup.style.position = "fixed";
        popup.style.left = rect.left + "px";
        popup.style.top = (rect.bottom + 6) + "px";
        popup.style.zIndex = "99999";
    }


    // -----------------------------
    // CANCEL
    // -----------------------------
    cancelBtn.onclick = function () {
        popup.style.display = "none";
    };

    // -----------------------------
    // SUBMIT
    // -----------------------------
    submitBtn.onclick = function () {
        const selectedDate = picker.value;

        if (!selectedDate) {
            alert("Please select date");
            return;
        }

        sendWS({
            action_type: "UPDATE_WEB_CHART_HISTORICAL_DATA",
            from: selectedDate
        })
        console.log("Selected:", selectedDate,typeof selectedDate);

        popup.style.display = "none";

        // your function here
        // jumpToDate(selectedDate)
    };

    // -----------------------------
    // CLOSE OUTSIDE CLICK
    // -----------------------------
    document.addEventListener("click", function (e) {
        if (!popup.contains(e.target) && e.target !== btn) {
            popup.style.display = "none";
        }
    });

    // -----------------------------
    // REPOSITION ON RESIZE
    // -----------------------------
    window.addEventListener("resize", function () {
        if (popup.style.display === "block") {
            positionPopup();
        }
    });

});


document.getElementById("addIndicatorBtn").onclick = () => {
    const ind = document.getElementById("availableIndicators").value;

    if (!ind) return;
    if (appliedIndicators[ind]) {
        showAlertNotification(ind + " already added", "warning");
        return;
    }

    // Add to browser UI
    appliedIndicators[ind] = true;
    refreshAppliedIndicatorsDropdown();

    // Send to Tkinter
    sendWS({
        action_type: "ADD_INDICATOR",
        indicator: ind
    });

    showAlertNotification(ind + " added", "info");
};

document.getElementById("removeIndicatorBtn").onclick = () => {
    const ind = document.getElementById("appliedIndicators").value;
    if (!ind) return;

    delete appliedIndicators[ind];
    refreshAppliedIndicatorsDropdown();

    sendWS({
        action_type: "REMOVED_INDICATOR",
        indicator: ind
    });

    showAlertNotification(ind + " removed", "info");
};

document.getElementById("modeToggleBtn").onclick = () => {
    tradingMode = tradingMode === "PAPER" ? "REAL" : "PAPER";
    document.getElementById("modeToggleBtn").innerText = tradingMode;
    
    console.log("🔄 Trading Mode Changed:", tradingMode);

    // Notify Python instantly
    sendWS({
        action_type: "MODE_CHANGE",
    });
};

// Add animation keyframes
const style = document.createElement('style');
style.textContent = `
    @keyframes slideUp {
        from {
            transform: translateY(100%);
            opacity: 0;
        }
        to {
            transform: translateY(0);
            opacity: 1;
        }
    }
    
    @keyframes orderPulse {
        0% { transform: scale(1); }
        50% { transform: scale(1.05); }
        100% { transform: scale(1); }
    }
`;
document.head.appendChild(style);

const chartContainer = document.getElementById('chart');

// 1. Mouse Button Press
chartContainer.addEventListener('mousedown', handleChartEvent);

// 2. Mouse Drag (while button pressed)
chartContainer.addEventListener('mousemove', handleChartEvent);

// 3. Scroll/Wheel
chartContainer.addEventListener('wheel', handleChartEvent);

// 4. Mouse Button Release
//chartContainer.addEventListener('mouseup', handleChartEvent);
document.addEventListener('mouseup', handleChartEvent);

// Add capture phase listener
document.addEventListener('mouseup', (e) => {
    console.log('DOCUMENT mouseup fired');
    isMouseDown = false;
    if (allCandlestickData && allCandlestickData.length > 0) {
        const firstCandle = allCandlestickData[0];

        // time is in UNIX seconds → convert to readable date
        const dt = new Date(firstCandle.time * 1000);
        // subtract 5 hours 30 minutes
        const adjusted = new Date(dt.getTime() - (5 * 60 + 30) * 60 * 1000);

        console.log("First Candle Time:", dt.toLocaleString());
        console.log("Adjusted Time:", adjusted.toLocaleString());


    } else {
        console.log("No candle data available");
    }
}, true);  // ← true = capture phase

// OR listen on window
window.addEventListener('mouseup', () => {
    console.log('WINDOW mouseup fired');
    isMouseDown = false;
});

window.onload = () => {
    connectWebSocket();
};