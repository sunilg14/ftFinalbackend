from flask import Flask, jsonify, request, render_template
import pandas as pd
import json
from datetime import datetime,date,timedelta, timezone, time as dtime
import pytz
xist = pytz.timezone("Asia/Kolkata")
ist = timezone(timedelta(hours=5, minutes=30))

import random
import sys
import os
from pathlib import Path
import numpy as np
import time as _time_module

# 1. Get the absolute path of C:\Users\user\ftFinalbackend
current_script_dir = Path(__file__).resolve().parent

# 2. Get the grandparent path (C:\Users\user)
shared_parent_dir = current_script_dir.parent

# 3. Add the grandparent directory to Python's module search path
sys.path.append(str(shared_parent_dir))

import ftWindows.ftlogger as ftlogger
from ftDatabase import initialize_dicts

import webbrowser

from ftDatabase import ftItems # web links, local drive locations,dict,list etc

import traceback
import pytz

app = Flask(__name__)

TODAY_MKT_OPEN = True 
TODAY_MKT_OPEN_TIME = "9:15"
TODAY_MKT_CLOSE_TIME = "15:30"

# ============================================================
# WebSocket Server Integration
# ============================================================

# Global WS server instance (started in __main__)
ws_server = None


def on_ws_message(data: dict, port: int):
    """
    Callback invoked when the browser sends a message via WebSocket.
    data: parsed JSON dict from the browser
    port: the WS server port that received the message
    """
    action = data.get("action_type", "")
    print(f" WS message on port {port}: action={action}")

    # Handle REFRESH_CHART_DATA — acknowledge the request
    if action == "REFRESH_CHART_DATA":
        layout_id = data.get("layout_id")
        user_id = data.get("user_id", "")
        if layout_id:
            try:
                layout_data = ftlogger.get_layout_state(user_id, layout_id)
                if layout_data:
                    # Broadcast refresh signal back to browser
                    ws_server.send({
                        "action_type": "REFRESH_CHART_DATA",
                        "status": "ok",
                        "layout_id": layout_id,
                    })
            except Exception as e:
                print(f"Warning: Refresh error: {e}")

    # Log other messages
    else:
        import json as _json
        print(f"  -> Full message: {_json.dumps(data, indent=2)[:500]}")


def start_ws_server(ws_port: int = 8765):
    """Start the WebSocket server on the given port in a background thread."""
    global ws_server
    if ws_server is not None:
        return  # already started

    # Lazy import so missing websockets pkg doesn't block Flask startup
    try:
        from ws_server import ChartWebSocketServer
    except ImportError as e:
        print(f"Warning: Could not start WS server - {e}")
        print("Install with: pip install websockets")
        return

    ws_server = ChartWebSocketServer(host="127.0.0.1", port=ws_port)
    ws_server.set_message_callback(on_ws_message)
    ws_server.start()
    print(f" WebSocket server started on ws://127.0.0.1:{ws_port}")

# ============================================================
# SAMPLE DATA — used when running standalone without DB
# ============================================================
SAMPLE_LAYOUT_ID = 1781841436948
SAMPLE_USER_ID = "sunil_21may2026_105257"

SAMPLE_LAYOUT_TABLE = {
    "user_id": SAMPLE_USER_ID,
    "layout_id": SAMPLE_LAYOUT_ID,
    "layout_format": "1x1",
    "grid_no": 0,
}

SAMPLE_LAYOUT_STATES = [
    {
        "user_id": SAMPLE_USER_ID,
        "layout_id": SAMPLE_LAYOUT_ID,
        "grid_no": 0,
        "symbolKey": "options|NIFTY|2026-06-23|24150|CE",
        "token": "4.1!56380",
        "layout_format": "1x1",
        "data_source": "icicidirect",
        "rev_pscale": 0,
        "data_series_from": "15-Jun-2026",
        "data_series_to": "19-Jun-2026",
        "timeframe": 60,
        "lot_size": 65,
        "simple_lines": {},
        "trend_lines": {},
        "action_lines": {
            "buy": {"price": 64.55, "alert": False, "lock": False, "hidden": False, "lots": 1},
            "sell": {"price": 67.15, "alert": False, "lock": False, "hidden": False, "lots": 1},
            "ss": None, "sl": None, "target": None
        },
        "range_lines": {},
        "indicators": {
            "ema": [
                {"period": 20, "timeframe": None, "color": ["green", "green"], "value": None, "alert": False, "hidden": False},
                {"period": 50, "timeframe": None, "color": ["red", "red"], "value": None, "alert": False, "hidden": False}
            ],
            "vwap": {"color": ["white", "black"], "value": None, "alert": False, "hidden": False},
            "dvwap": {"color": ["white", "black"], "value": None, "alert": False, "hidden": False},
        },
        "instructions": {},
        "trading_tips": {},
        "snapshot": {},
        "update_ts": 1781843491,
        "mode": "real",
        "indOrOption": "options",
        "interval": "1minute",
        "stock_code": "NIFTY",
        "expiry_date": "2026-06-23",
        "right": "call",
        "strike_price": 24150,
    }
]


def generate_sample_nifty_candles():
    """Generate ~200 realistic NIFTY option candles for standalone testing."""
    base_price = 64.0
    candles = []
    now_epoch = int(_time_module.time())
    start_ts = now_epoch - (200 * 60)  # 200 minutes ago
    price = base_price
    for i in range(200):
        ts = start_ts + (i * 60)
        move = random.gauss(0, 0.8)
        o = round(price, 2)
        c = round(price + move, 2)
        h = round(max(o, c) + random.uniform(0, 0.5), 2)
        l_ = round(min(o, c) - random.uniform(0, 0.5), 2)
        vol = int(random.randint(5000, 50000))
        oi = int(vol * random.uniform(0.8, 1.2))
        candles.append({
            "time": ts,
            "open": o,
            "high": h,
            "low": l_,
            "close": c,
            "volume": vol,
            "open_interest": oi,
        })
        price = c
    return candles


SAMPLE_GRID_DATA = [generate_sample_nifty_candles()]


def fetch_nifty_data_yahoo(interval="1m"):
    """
    Fetch real Nifty 50 data from Yahoo Finance for specified interval
    Fallback to realistic dummy data if API fails
    """
    try:
        import yfinance as yf
        
        # Map our interval strings to Yahoo Finance intervals
        # (3 2025-12-30 09:06:57.416968 -> 2026-01-09 09:06:57.416968) 
        # (Yahoo error = "Invalid input - interval=3 is not supported. Valid intervals: [1m, 2m, 5m, 15m, 30m, 60m, 90m, 1h, 4h, 1d, 5d, 1wk, 1mo, 3mo]")
        yf_interval_map = {
            "1m": "1m",
            "3m": "3m", 
            "5m": "5m",
            "10m": "15m",  # Yahoo doesn't have 10m, use 15m as closest
            "15m": "15m",
            "1h": "60m",
            "1d": "1d",
            "1wk": "1wk"
        }
        
        yf_interval = yf_interval_map.get(interval, "5m")
        
        # Calculate start date based on interval to get ~500 candles
        end_date = datetime.now()
        
        # Define periods for different intervals to get ~500 candles
        period_map = {
            "1m": timedelta(days=3),    # ~500 candles for 1m (390 per day)
            "3m": timedelta(days=5),    # ~500 candles for 3m (130 per day)
            "5m": timedelta(days=7),    # ~500 candles for 5m (97 per day)
            "10m": timedelta(days=10),  # ~500 candles for 10m (48 per day)
            "15m": timedelta(days=21),  # ~500 candles for 15m (32 per day)
            "1h": timedelta(days=63),   # ~500 candles for 1h (6.5 per day)
            "1d": timedelta(days=500),  # ~500 days
            "1wk": timedelta(weeks=500) # ~500 weeks
        }
        
        start_date = end_date - period_map.get(interval, timedelta(days=5))
        
        ticker = yf.Ticker("^NSEI")
        df = ticker.history(start=start_date, end=end_date, interval=yf_interval)
        
        if df.empty:
            raise Exception("No data from Yahoo Finance")
        
        # Limit to last 500 candles
        df = df.tail(500)

        # Add dummy volume and open_interest data
        data = []
        for index, row in df.iterrows():
            index = index.tz_localize("UTC").tz_convert("Asia/Kolkata")
            v = random.randint(10000, 200000)
            oi = v * random.uniform(0.5, 1.5)
            data.append({
                'time': int(index.index.timestamp()),
                'open': round(float(row['Open']), 2),
                'high': round(float(row['High']), 2),
                'low': round(float(row['Low']), 2),
                'close': round(float(row['Close']), 2),
                'volume': int(row['Volume']) if 'Volume' in row else v,
                'open_interest': oi
            })
        
        print(f"[OK] Successfully fetched {len(data)} candles for {interval} interval")
        return data
        
    except Exception as e:
        print(f"[WARN] Yahoo Finance error for {interval}: {e}")
        print(f"[DATA] Using realistic dummy Nifty data for {interval} instead")
        return generate_realistic_nifty_data(interval)

def generate_realistic_nifty_data(interval="1m"):
    """Generate realistic Nifty data for different intervals"""
    data = []
    
    # Start with recent Nifty levels
    base_price = 23500
    current_price = base_price
    
    # Map intervals to number of candles to generate (max 500)
    candles_map = {
        "1m": 500,    # 3 days worth
        "3m": 500,    # 5 days worth
        "5m": 500,    # 7 days worth
        "10m": 500,   # 10 days worth
        "15m": 500,   # 21 days worth
        "1h": 500,    # 63 days worth
        "1d": 500,    # 500 days
        "1wk": 500    # 500 weeks
    }
    
    num_candles = candles_map.get(interval, 500)
    
    # Calculate minutes per candle based on interval
    minutes_per_candle = {
        "1m": 1,
        "3m": 3,
        "5m": 5,
        "10m": 10,
        "15m": 15,
        "1h": 60,
        "1d": 1440,
        "1wk": 10080
    }
    
    interval_minutes = minutes_per_candle.get(interval, 1)
    
    # Start time
    start_time = datetime.now() - timedelta(days=num_candles * interval_minutes / (6.5 * 60))  # Approx trading hours
    
    for i in range(num_candles):
        timestamp = start_time + timedelta(minutes=interval_minutes * i)
        
        # Generate OHLC data with realistic movements
        open_price = current_price
        
        # Vary volatility based on timeframe
        if interval in ["1m", "3m", "5m"]:
            volatility = random.uniform(5, 20)
            trend = random.uniform(-10, 10)
        elif interval == "10m":
            volatility = random.uniform(8, 30)
            trend = random.uniform(-15, 15)
        elif interval == "15m":
            volatility = random.uniform(10, 40)
            trend = random.uniform(-20, 20)
        elif interval == "1h":
            volatility = random.uniform(20, 80)
            trend = random.uniform(-50, 50)
        else:  # Daily and weekly
            volatility = random.uniform(50, 200)
            trend = random.uniform(-100, 100)
        
        change = random.gauss(trend, volatility)
        close_price = open_price + change
        
        # High and low with realistic spreads
        spread_multiplier = interval_minutes / 5  # Larger spread for longer timeframes
        high_price = max(open_price, close_price) + random.uniform(5 * spread_multiplier, 25 * spread_multiplier)
        low_price = min(open_price, close_price) - random.uniform(5 * spread_multiplier, 25 * spread_multiplier)
        
        # Realistic volume (more for shorter timeframes)
        if interval in ["1m", "3m", "5m"]:
            volume = random.randint(10000, 200000)
        elif interval == "10m":
            volume = random.randint(30000, 300000)
        elif interval == "15m":
            volume = random.randint(50000, 400000)
        elif interval == "1h":
            volume = random.randint(100000, 800000)
        else:
            volume = random.randint(500000, 2000000)
        oi = volume * random.uniform(0.5, 1.5)
        
        data.append({
            'time': int(timestamp.timestamp()),
            'open': round(open_price, 2),
            'high': round(high_price, 2),
            'low': round(low_price, 2),
            'close': round(close_price, 2),
            'volume': volume,
            'open_interest':oi
        })
        
        current_price = close_price
    
    return data

def calculate_ema(data, period):
    """Calculate Exponential Moving Average"""
    ema_data = []
    multiplier = 2 / (period + 1)
    
    if len(data) < period:
        return []
    
    # Initial SMA
    sma = sum([candle['close'] for candle in data[:period]]) / period
    ema_data.append({
        'time': data[period - 1]['time'],
        'value': round(sma, 2)
    })
    
    # Calculate EMA
    for i in range(period, len(data)):
        ema = (data[i]['close'] - ema_data[-1]['value']) * multiplier + ema_data[-1]['value']
        ema_data.append({
            'time': data[i]['time'],
            'value': round(ema, 2)
        })
    
    return ema_data

def convert_ftlogger_time_to_epoch(dt_str):
    ist = pytz.timezone("Asia/Kolkata")

    # Parse naive datetime first
    naive_dt = datetime.strptime(dt_str, "%Y-%m-%d %H:%M:%S")
    # if (naive_dt.date() != datetime.now().date()) or (datetime.now().time()> dtime(15,30)) or (datetime.now().time()< dtime(9,15)): # 
    naive_dt = naive_dt + timedelta(hours=5,minutes=30)
    # ist_dt = naive_dt - timedelta(hours=5,minutes=30)

    # Localize to IST (very important)
    # ist_dt = ist.localize(ist_dt)

    # Convert to epoch seconds
    return int(naive_dt.timestamp())


@app.route('/open_tradingview')
def open_tradingview():
    def is_string_integer(x):
        if isinstance(x, str):
            try:
                int(x)
                print("string is integer",x)
                return True
            except ValueError:
                rint("Noooooooo string is integer")
                return False
        rint("Noopppppppppppppppp string is integer")
        return False

    def is_expiry(d):
        e = False
        try:
            result = date.fromisoformat(d)
            e = True
        except ValueError:
            e = False
        return e
    print("🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥",request.args.get('symbol'))
    key = request.args.get('symbol')

    if not key:
        print("key is None 🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥")
        return jsonify({"status": "error", "msg": "Key missing"})

    try:
        # 🔥 Extract symbol from key
        print(f"{key} is None 🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥")
        url = None
        key_list = key.split("|")
        # if "options" in key_list:
        #     print("A OPTION DATA not browsable")
        #     return
        print("options" in key_list,"options")
        print("future" in key_list,"future")
        print("cash" in key_list,"cash")
        print("index" in key_list,"index")

        if "options" in key_list:
            return jsonify({"status": "error", "msg": "FNO segment not allowed"})
            right  = "CE" if "CE" in key_list else "PE"
            expiry = [i for i in key_list if (len(i)==10 and is_expiry(i) )] [0]
            tv_expiry = datetime.strptime(expiry, "%Y-%m-%d").strftime("%y%b%d").upper()
            sp     = None
            new_list = []
            for i in key_list:
                if i in ["options",right,expiry,""]:
                    continue
                else:
                    new_list.append(i)

            for i in new_list:
                try:
                    sp = str(int(i))
                    break
                except:
                    sp = None

            print("rul--------------------------",right,expiry,tv_expiry,sp)
            # for i in key_list:
            symbol = [i for i in new_list if i!=sp] [0]
            print("symbol--------------------",symbol)
            full_symbol = f"{symbol}{tv_expiry}{sp}{right}"
            url = f"https://www.tradingview.com/chart/?symbol=NFO:{full_symbol}"
            print("rul--------------------------",url)
        elif "stock_options" in key_list:
            return jsonify({"status": "error", "msg": "FNO segment not allowed"})
        
        elif "future" in key_list:
            return jsonify({"status": "error", "msg": "FNO segment not allowed"})
            CHART_LAYOUT_ID = "fWojeDdL"  # your personal TradingView chart layout ID
            expiry = [i for i in key_list if (len(i)==10 and is_expiry(i) )] [0]
            print("expiry",expiry,type(expiry))
            tv_expiry = datetime.strptime(expiry, "%Y-%m-%d").strftime("%y%b%d").upper()
            print("tv_expiry",tv_expiry,type(tv_expiry))
            symbol = [i for i in key_list if (i not in ("","future","NSE","NFU","NOP",expiry)) and not is_string_integer(i)] [0]
            print("symbol",symbol,type(symbol))
            # if tv_expiry:
            #     # expiry format: YYMMMDD e.g. 25APR24
            #     full_symbol = f"{symbol}{tv_expiry}"
            # else:
            full_symbol = f"{symbol}1!"  # continuous front month
            print("full_symbol",full_symbol,type(full_symbol))
            url = f"https://www.tradingview.com/chart/{CHART_LAYOUT_ID}/?symbol=NFO:{full_symbol}"
            print("url>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>",url)

        elif "cash" in key_list:
            print("key_list>>>>>>>>>>>",key_list)
            symbol_list = [i for i in key_list if (i not in ("","cash","NSE","NFU","NOP"))]
            # not is_string_integer(i)

            print("symbol::::::::",symbol_list)
            if len(symbol_list)==1:
                symbol = symbol_list[0]
            else:
                symbol = [i for i in symbol_list if not is_string_integer(i)][0]
                
            exchange = "NSE"
            url = f"https://www.tradingview.com/chart/?symbol={exchange}:{symbol}"
            print("url>>>>>>>>>>>",url)

        elif "index" in key_list:
            symbol = [i for i in key_list if (i not in ("","cash","NSE","NFU","NOP")) and not is_string_integer(i)] [0]
            exchange = "NSE"
            url = f"https://www.tradingview.com/chart/?symbol={exchange}:{symbol}"

        else:
            jsonify({"status": "error", "msg": "Key missing"})
            print(f"THE REMAINING DATA IS {key_list} NOT BROWSEABLE")
            return 
        print(f"{url} is not None🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥🔥")
        # exchange = "NSE"
        # url = f"https://www.tradingview.com/chart/?symbol={exchange}:{symbol}"
        
        webbrowser.open(url)
        return jsonify({"status": "Success", "msg": "Key found"})
    except Exception as e:
        print(f"UNABLE TO EXCESS {key}- Error: {e}")
        return jsonify({"status": "error", "msg": "Key missing"})
        

@app.route('/')
def index():
    """Standalone chart using sample data (no DB required)."""
    print("[STANDALONE] Standalone chart using sample layout data")
    ws_port = int(os.environ.get("WS_PORT", "8765"))
    return render_template(
        'chart.html',
        layout_id=SAMPLE_LAYOUT_ID,
        user_id=SAMPLE_USER_ID,
        port=ws_port,
        host="127.0.0.1"
    )

@app.route('/tv')
def tv_layout():
    """Multi-layout TV chart view - shows all grids from a layout_id"""
    try:
        layout_id = request.args.get("layout_id", type=int)
        user_id = request.args.get("id", "")
        ws_port = request.args.get("port", type=int, default=8750)
        layout_format = request.args.get("layout_format", "1x1")

        if not layout_id:
            return "Missing layout_id", 400

        print(f"TV Layout route: layout_id={layout_id}, user_id={user_id}, port={ws_port}, format={layout_format}")

        return render_template(
            'tv_layout.html',
            layout_id=layout_id,
            user_id=user_id,
            port=ws_port,
            host="127.0.0.1",
            layout_format=layout_format
        )
    except Exception:
        traceback.print_exc()
        return "Internal Server Error", 500


@app.route('/favicon.ico')
def favicon():
    # return send_from_directory(
    #     os.path.join(app.root_path, 'static'),
    #     'favicon.ico',
    #     mimetype='image/vnd.microsoft.icon'
    # )
    return "", 204


@app.route('/layout/<int:layout_id>')
def layout(layout_id):
    try:
        ws_port = request.args.get("port", type=int)
        user_id = request.args.get("id")
        print(f"[LAYOUT] layout_id={layout_id}, user_id={user_id}, port={ws_port}")

        return render_template(
            'chart.html',
            layout_id=layout_id,
            user_id=user_id or SAMPLE_USER_ID,
            port=ws_port or 8750,
            host="127.0.0.1"
        )
    except Exception:
        traceback.print_exc()
        raise

@app.route('/api/data', methods=['GET'])
def get_data():
    """
    Fetch chart data for a layout_id.
    - Always tries DB first (ftlogger).
    - Falls back to sample data only if DB fails AND layout_id is SAMPLE_LAYOUT_ID.
    """
    layout_id = request.args.get("layout_id", 1781841436948, type=int)
    user_id = request.args.get('user_id', "sunil_21may2026_105257")

    if not layout_id:
        return jsonify({"status": "error", "message": "Missing layout_id"}), 400

    # ── Always try DB first (even for SAMPLE_LAYOUT_ID, which exists in DB) ──
    try:
        layout_table = ftlogger.get_layout_from_chart_layout_table(user_id, layout_id)
        layout_data = ftlogger.get_layout_state(user_id, layout_id)
        print("[DATA] layout_data:", layout_data)

        if layout_data is not None and len(layout_data) > 0:
            grid_data = []
            for params in layout_data:
                symbolKey = params.get("symbolKey")
                data_series_from = params.get("data_series_from")
                if data_series_from:
                    rows = ftlogger.load_candles_1m(symbolKey, data_series_from)
                else:
                    rows = ftlogger.load_candles_1m(symbolKey)

                candlestick_data = []
                for r in rows:
                    candlestick_data.append({
                        "time": convert_ftlogger_time_to_epoch(r["datetime"]),
                        "open": float(r["open"]),
                        "high": float(r["high"]),
                        "low": float(r["low"]),
                        "close": float(r["close"]),
                        "volume": int(r["volume"]),
                        "open_interest": int(r["open_interest"]),
                    })
                grid_data.append(candlestick_data)

            return jsonify({
                "layout_table": layout_table,
                "layout_states": layout_data,
                "grid_data": grid_data
            })

        # DB returned no data — only fallback to sample data for SAMPLE_LAYOUT_ID
        if layout_id == SAMPLE_LAYOUT_ID:
            print("[DATA] DB has no data for sample layout, falling back to hardcoded sample")
            return jsonify({
                "layout_table": SAMPLE_LAYOUT_TABLE,
                "layout_states": SAMPLE_LAYOUT_STATES,
                "grid_data": SAMPLE_GRID_DATA,
            })

        return jsonify({"status": "error", "message": "No layout data found"}), 404

    except Exception as e:
        print(f"[DB ERROR] layout_id={layout_id}: {e}")
        # Only fallback to sample data if the requested layout_id is the sample one
        if layout_id == SAMPLE_LAYOUT_ID:
            print("[DATA] DB error, falling back to hardcoded sample data")
            return jsonify({
                "layout_table": SAMPLE_LAYOUT_TABLE,
                "layout_states": SAMPLE_LAYOUT_STATES,
                "grid_data": SAMPLE_GRID_DATA,
            })
        return jsonify({"status": "error", "message": f"Database error: {e}"}), 500

# @app.route('/chart/<symbol>')
# def chart(symbol):
#     # print("aaccccccccccccccccccccccccccccccccccccccccccccccaa")
#     # Get ALL parameters from URL
#     port = request.args.get("port", type=int, default=8766)
#     host = request.args.get("host", default="127.0.0.1")

#     gid=str(int(datetime.now(ist).timestamp()) * 1000)
#     chart_id = int(request.args.get("chart_id", gid))
#     chart_format = request.args.get("chart_format","1x1")

#     grid_no= int(request.args.get("grid_no") or 1)
#     # Use render_template_string to process template variables
    
#     return render_template_string(
#         HTML_TEMPLATE,
#         symbol=symbol,
#         port=port,
#         host=host,
#         chart_id=chart_id,
#         chart_format=chart_format,
#         save_time=""
#     )

@app.route('/api/instruction', methods=["POST"])
def instruction_handler():
    # print("aaddddddddddddddddddddddddddddddddddddddddddddddddddda")
    try:
        # print("=== INSTRUCTION CALLED ===")
        data         = request.get_json(force=True)
        # print("data:::::::::",data)

        action_type = data.get("action_type", "")
        user_id = data.get("user_id","")
        key = data.get("key", "")

        gid=int(datetime.now(ist).timestamp() * 1000)
        chart_id = int(request.args.get("chart_id") or gid)
        chart_format = request.args.get("chart_format","1x1")

        grid_no= int(request.args.get("grid_no") or 1)

        save_time = data.get("save_time")
        timeframe = data.get("timeframe", "1m")

        data_from = data.get("data_from", "")

        initial_data = data.get('initial_data', '{}')
        # print("2..2222222222......aaaabbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb initial_data :::::::",initial_data)

        if action_type in  ["KEY_CHANGE","UPDATE_WEB_CHART"]:
            if action_type == "UPDATE_WEB_CHART":
                initial_data = dict(
                    ftlogger.get_chart_state(user_id, key, chart_id, grid_no) or {}
                )
            candles = ftlogger.load_candles_1m(key)
            # prams   = ftlogger.

            # Convert DB rows
            formatted = []
            for row in candles:
                ts = convert_ftlogger_time_to_epoch(row["datetime"])
                formatted.append({
                    "time": ts,
                    "open": row["open"],
                    "high": row["high"],
                    "low": row["low"],
                    "close": row["close"],
                    "volume": row["volume"],
                    "open_interest": row["open_interest"]
                })
            # print("formatted:::::",formatted)
            # formatted = convert_timeframe(formatted,data.get("currentTimeframe"))
            # print("convert_timeframe:::::::::::::",formatted)

            # ema20_data = calculate_ema(formatted, 20)
            # ema50_data = calculate_ema(formatted, 50)

            return jsonify({
                "status": "success",
                "action_type": action_type,

                "key": key,                  # symbol
                "chart_id": chart_id,
                "chart_format":chart_format,
                "grid_no": grid_no,
                "save_time": save_time,
                "timeframe": timeframe,
                "data_from": data_from,
                "user_id": user_id,

                "data": formatted,
                "initial_data": initial_data,                
            })
        elif action_type == "LIVE_TICK":
            return jsonify({
                "status": "success",
                "action_type": action_type,
                "key": key,
                "price": data.get("price"),
                "volume": data.get("volume",0),
                "open_interest": data.get("open_interest",0),
                "time": data.get("time"),
                
            })


        return jsonify({"status": "ignored"})

    except Exception as e:
        print("ERROR in /api/instruction:", str(e))
        return jsonify({"status": "error", "message": str(e)}), 500

@app.route('/api/symbols')
def get_symbols():
    # print("aaaaaaaaaaaffffffffffffffffffffffffffffffffffffffffffffffffffaa")
    # If you have a way to get available symbols from your database
    # For now, return a static list or query from candles_1m table
    try:
        # You might need to add a function in ftlogger to get distinct keys
        import sqlite3
        conn = sqlite3.connect(ftlogger.DB_PATH)
        cur = conn.cursor()
        cur.execute("SELECT DISTINCT key FROM candles_1m ORDER BY key")
        symbols = [row[0] for row in cur.fetchall()]
        conn.close()
        
        return jsonify({
            'success': True,
            'symbols': symbols
        })
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500



@app.errorhandler(Exception)
def handle_exception(e):
    # print("FLASK ERROR:", traceback.format_exc())
    return "Internal Server Error", 500

if __name__ == '__main__':
    print("=" * 70)
    print(" Nifty Advanced Trading Chart Server")
    print("=" * 70)

    # ── Config ──
    ws_port = int(os.environ.get("WS_PORT", "8765"))

    # ── Start WebSocket server (always in main process) ──
    # Using use_reloader=False to avoid parent/child process port conflicts.
    start_ws_server(ws_port)

    print(f" Flask HTTP : http://127.0.0.1:5000")
    print(f" WebSocket  : ws://127.0.0.1:{ws_port}")
    print(f" Sample URL : http://localhost:5000/layout/1781841436948?port={ws_port}&id=sunil_21may2026_105257")
    print(f" Standalone : http://127.0.0.1:5000/")
    print("=" * 70)
    app.run(debug=True, use_reloader=False, host='0.0.0.0', port=5000)