# ftlogger.py
from tkinter import messagebox
import sqlite3
import threading
import time

from datetime import datetime,date,timedelta, timezone, time as dtime
import pytz
xist = pytz.timezone("Asia/Kolkata")
ist = timezone(timedelta(hours=5, minutes=30))

import pandas as pd
import json,os
from typing import Dict, Any ,List, Tuple, Optional
import re
import copy
# from collections import defaultdict
# import bcrypt

from ftWindows.universal_option import UniversalOptionData
from ftWindows.option_data_converter import OptionDataConverter
from ftDatabase import initialize_dicts


import multiprocessing
from multiprocessing import Lock

import traceback

DB_DIR = r"C:\Users\user\ftDatabase"
os.makedirs(DB_DIR, exist_ok=True)
DB_PATH_M = os.path.join(DB_DIR, "market_data.db")
DB_PATH = os.path.join(DB_DIR, "trading_system.db")

_db_lock = threading.Lock()

def db_debug(msg):

    print(
        f"\n[DB DEBUG]"
        f"\nTIME     : {datetime.now()}"
        f"\nPROCESS  : {multiprocessing.current_process().name}"
        f"\nPID      : {os.getpid()}"
        f"\nTHREAD   : {threading.current_thread().name}"
        f"\nTID      : {threading.get_ident()}"
        f"\nMESSAGE  : {msg}\n"
    )



"""
Trades = truth
Orders = intent
Positions = cache
Risk = snapshot
{
  "paper": {
      "NIFTY:2025-01-30:18000:CALL": {
          "token": 12345,
          "symbol": "NIFTY",
          "expiry": "2025-01-30",
          "strike_price": 18000,
          "right": "CALL",
          "net_qty": 50,
          "avg_price": 112.5,
          "ltp": 134.0,
          "pnl": 1075.0,
          "exchange": "NFO"
      }
  },
  "real": {
      "BANKNIFTY:2025-01-30:45000:PUT": {
          "token": 88991,
          "symbol": "BANKNIFTY",
          "expiry": "2025-01-30",
          "strike_price": 45000,
          "right": "PUT",
          "net_qty": 25,
          "avg_price": 210.0,
          "ltp": 195.0,
          "pnl": -375.0,
          "exchange": "NFO"
      }
  }
}
"""
# ------------------------- CONNECTION -------------------------
def connect_market_tables(db_path: str = DB_PATH_M):
    return sqlite3.connect(
        db_path,
        timeout=30,
        check_same_thread=False,
        isolation_level=None
    )

def connect_user_tables(db_path: str = DB_PATH):
    db_debug("OPENING DB CONNECTION")
    conn = sqlite3.connect(
        db_path,
        timeout=30,
        check_same_thread=False,
        isolation_level=None
    )
    conn.execute("PRAGMA foreign_keys = ON;")
    conn.execute("PRAGMA journal_mode=WAL;")
    conn.execute("PRAGMA busy_timeout = 30000;")

    return conn
# ------------------------- INIT DB -------------------------
def init_db():
    with _db_lock:
        conn = connect_market_tables()
        cur = conn.cursor()
        cur.execute("PRAGMA journal_mode=WAL;")

        # Raw ticks table
        cur.execute("""
        CREATE TABLE IF NOT EXISTS ticks (
            symbolKey TEXT NOT NULL,
            epoch INTEGER NOT NULL,
            price REAL NOT NULL,            -- ltp
            volume REAL,                    -- traded qty
            bid REAL,
            ask REAL,
            open_interest REAL,
            PRIMARY KEY (symbolKey, epoch)
        )
        """);

        # index for fast tick lookup
        cur.execute("""
        CREATE INDEX IF NOT EXISTS idx_ticks_key_epoch
        ON ticks(symbolKey, epoch);
        """)

        cur.execute("""
        CREATE TABLE IF NOT EXISTS candles_1m (
            symbolKey TEXT NOT NULL,
            datetime TEXT NOT NULL,

            open REAL,
            high REAL,
            low REAL,
            close REAL,
            volume INTEGER,
            open_interest INTEGER,

            data_from INTEGER,
            update_ts INTEGER,

            PRIMARY KEY (symbolKey, datetime)
        );
        """)

        # index for fast tick lookup
        cur.execute("""
        CREATE INDEX IF NOT EXISTS idx_candles_key_dt
        ON candles_1m(symbolKey, datetime);
        """)
        conn.close()

        #==================================USER'S TABLES DB ===========================================================
        conn = connect_user_tables()
        cur = conn.cursor()
        cur.execute("PRAGMA journal_mode=WAL;")

        
        cur.execute("""
        CREATE TABLE IF NOT EXISTS trading_tips (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            symbolKey TEXT UNIQUE NOT NULL,
            save_time TEXT NOT NULL,
            tips_provider TEXT,
            record_time TEXT,
            recommended_date TEXT,
            company_name TEXT,
            brokerSymbol TEXT,
            nseSymbol TEXT,
            exchange_code TEXT,
            tips_type TEXT,
            instrument_type TEXT,
            expiry_date TEXT,
            strike_price TEXT,
            right TEXT,
            leg_no TEXT,
            lots TEXT,
            lot_size TEXT,
            action TEXT,
            intent_action TEXT,
            exit_price TEXT,
            status TEXT,
            entry_price TEXT,               --  338-339
            target TEXT,
            sl TEXT,
            update_tip TEXT,
            expected_profit_per_lot TEXT,
            expected_loss_per_lot TEXT,
            total_margin TEXT,
            modification_date TEXT,
            subscription_type TEXT,
            portfolio_name TEXT,
            portfolio_id TEXT,
            intent_links TEXT,
            raw_json TEXT
        );
        """);

        cur.execute("""
            CREATE TABLE IF NOT EXISTS lockDictAdmin (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                adminname TEXT UNIQUE NOT NULL,
                password_hash TEXT NOT NULL,
                role TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)

        #---------------new lockDict----------------------
        conn.execute('''
            CREATE TABLE IF NOT EXISTS appUsers (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id TEXT UNIQUE NOT NULL,
                username TEXT UNIQUE NOT NULL,
                mobile_no TEXT,
                email TEXT,
                address TEXT,
                added_by TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        ''')

        # index for fast lookup by public user_id
        cur.execute("""
        CREATE INDEX IF NOT EXISTS idx_appUsers_user_id
        ON appUsers(user_id)
        """)
            
        # MasterDict table (common settings for all appUsers)
        conn.execute('''
            CREATE TABLE IF NOT EXISTS masterDict (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id TEXT NOT NULL,
                key TEXT NOT NULL,
                value_str TEXT,
                var_type TEXT NOT NULL, -- 'bool', 'str'
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_by TEXT,
                FOREIGN KEY (user_id) REFERENCES appUsers(user_id) ON DELETE CASCADE,
                UNIQUE(user_id, key)
            )
        ''')
            
        # lockDict_paper table (paper trading privileges and settings)
        conn.execute('''
            CREATE TABLE IF NOT EXISTS lockDict_paper (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id TEXT NOT NULL,
                key TEXT NOT NULL,
                value_str TEXT,
                var_type TEXT NOT NULL, -- 'bool', 'str'
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_by TEXT,
                FOREIGN KEY (user_id) REFERENCES appUsers(user_id) ON DELETE CASCADE,
                UNIQUE(user_id, key)
            )
        ''')
            
        # lockDict_real table (real trading privileges and settings)
        conn.execute('''
            CREATE TABLE IF NOT EXISTS lockDict_real (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id TEXT NOT NULL,
                key TEXT NOT NULL,
                value_str TEXT,
                var_type TEXT NOT NULL, -- 'bool', 'str'
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_by TEXT,
                FOREIGN KEY (user_id) REFERENCES appUsers(user_id) ON DELETE CASCADE,
                UNIQUE(user_id, key)
            )
        ''')
            
        # currentStateDict_paper table (paper trading runtime metrics)
        conn.execute('''
            CREATE TABLE IF NOT EXISTS currentStateDict_paper (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id TEXT NOT NULL,
                key TEXT NOT NULL,
                value_str TEXT,
                var_type TEXT NOT NULL, -- 'str' (all are strings)
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_by TEXT,
                FOREIGN KEY (user_id) REFERENCES appUsers(user_id) ON DELETE CASCADE,
                UNIQUE(user_id, key)
            )
        ''')
            
        # currentStateDict_real table (real trading runtime metrics)
        conn.execute('''
            CREATE TABLE IF NOT EXISTS currentStateDict_real (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id TEXT NOT NULL,
                key TEXT NOT NULL,
                value_str TEXT,
                var_type TEXT NOT NULL, -- 'str' (all are strings)
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_by TEXT,
                FOREIGN KEY (user_id) REFERENCES appUsers(user_id) ON DELETE CASCADE,
                UNIQUE(user_id, key)
            )
        ''')

        # ---------- RISK RESET ----------
        cur.execute("""
            CREATE TABLE IF NOT EXISTS riskReset (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id TEXT NOT NULL,
                trade_date TEXT NOT NULL,   -- YYYY-MM-DD
                mode TEXT NOT NULL
                    CHECK(mode IN ('paper','real')),
                reset_type TEXT NOT NULL
                    CHECK (reset_type IN ('daily','startup','manual','forced')),
                reset_ts REAL NOT NULL,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES appUsers(user_id) ON DELETE CASCADE,
                UNIQUE(user_id, trade_date, mode)
            );
        """)

        
        cur.execute("""
        CREATE TABLE IF NOT EXISTS chart_layout (
            user_id         TEXT NOT NULL,

            layout_id       INTEGER NOT NULL,      -- time.time_ns() // 1_000_000
            layout_name     TEXT NOT NULL,

            layout_format    TEXT NOT NULL DEFAULT '1x1',

            is_default      INTEGER NOT NULL DEFAULT 0,

            created_ts      INTEGER NOT NULL,
            update_ts       INTEGER NOT NULL,

            PRIMARY KEY (user_id, layout_id)
        );
        """)

        cur.execute("""
        CREATE INDEX IF NOT EXISTS idx_layout_user ON chart_layout(user_id);
        """)

        cur.execute("""
        CREATE INDEX IF NOT EXISTS idx_layout_name ON chart_layout(user_id, layout_name);
        """)
        

        cur.execute("""
        CREATE TABLE IF NOT EXISTS chart_state (
                user_id TEXT NOT NULL,
                layout_id INTEGER NOT NULL,                 -- time.time_ns() // 1_000_000 in milliseconds
                grid_no  INTEGER NOT NULL DEFAULT 0,        -- int

                symbolKey TEXT NOT NULL,                    -- single tradeSymbol => options|NIFTY|2026-05-05|24200|CE
                                                            -- or multiple tradeSymbols options|NIFTY|2026-05-05|24200|CE_PLUS_options|NIFTY|2026-05-05|24200|PE
                data_source TEXT DEFAULT 'icicidirect',     -- currently icicidirect and other options are "yfinance,....
                token TEXT,                                 -- symbol (boker token or cb tick symbol)                

                layout_format TEXT DEFAULT '1x1',            -- "1x1", 1x2, 2x1, 2x2, 1x2(2x1) for three charts etc

                rev_pscale BOOLEAN NOT NULL DEFAULT 0,      -- reverse price scale
                
                data_series_from TEXT,                      -- currently use None or null value
                data_series_to TEXT,                        -- currently use None or null value

                timeframe TEXT,
                lot_size INTEGER,

                simple_lines TEXT,                          -- JSON key price : JSON alert,lock,hidden
                trend_lines TEXT,                           -- JSON key price : JSON alert,lock,hidden
                action_lines TEXT,                          -- JSON key buy/sell/ss/sl/target : JSON alert,lock,hidden
                range_lines TEXT,                           -- JSON key "range_"+id : JSON alert,lock,hidden
                indicators TEXT,                            -- JSON key vwap,dvwap, ema_20_1m : JSON alert,lock,hidden, ema_20_14_5m

                instructions TEXT,      -- JSON
                trading_tips TEXT,      -- broker maped snapshot
                snapshot TEXT,          -- broker TIPS snapshot

                update_ts INTEGER,      -- Unix timestamp for ordering

                PRIMARY KEY (user_id, layout_id, grid_no),

                FOREIGN KEY (user_id, layout_id)
                REFERENCES chart_layout(user_id, layout_id)
                ON DELETE CASCADE
            )
        """)

        cur.execute("""
        CREATE INDEX IF NOT EXISTS idx_chart_state_group ON chart_state(user_id, layout_id);
        """)

        cur.execute("""
        CREATE INDEX IF NOT EXISTS idx_chart_state_grid ON chart_state(user_id, layout_id, grid_no);
        """)

        cur.execute("""
        CREATE INDEX IF NOT EXISTS idx_chart_state_user_key ON chart_state(user_id, symbolKey);
        """)

        cur.execute("""
        CREATE INDEX IF NOT EXISTS idx_chart_layout ON chart_state(user_id, layout_id, layout_format);
        """)



        cur.execute("""
        CREATE TABLE IF NOT EXISTS alertData (
                id INTEGER PRIMARY KEY AUTOINCREMENT,

                user_id         TEXT NOT NULL,
                layout_id       INTEGER NOT NULL,   -- time.time_ns() // 1_000_000
                grid_no         INTEGER NOT NULL DEFAULT 0, 

                symbolKey       TEXT,               -- single tradeSymbol => options|NIFTY|2026-05-05|24200|CE
                                                    -- or multiple  options|NIFTY|2026-05-05|24200|CE_PLUS_options|NIFTY|2026-05-05|24200|PE
                token           TEXT,               -- symbol (boker token or cb tick symbol)
                source          TEXT,               -- example: action_lines.buy, range_lines.range_1772791397325.topPrice, indicators.ema_50_5m
                                                    -- trend_lines.1777390576546, simple_lines.1777390576546

                timeframe       TEXT,               -- 1m, 5m, 1h, 1d, 1mon, 1wk

                alert_id        TEXT NOT NULL,      -- f"action_line_buy" / f"range_1777390576546" / f"indicator_ema_20_5m" 
                                                    -- f"simple_line_1777390576546" (milliseconds) / f"trend_line_1777390576546" (milliseconds)

                alert_type      TEXT,               -- line_alert, range_alert, indicator_alert, crossover_alert
                aline           TEXT,               -- (action line)=> buy,sell,ss,sl,target
                                                    -- (range_line)=> topPrice,bottomPrice
                                                    -- (indicator)=> ema_20,sma_50,vwap
                                                    -- (trend line)=> calculated current value or price
                                                    -- (simple_line)=> price or value in float

                condition       TEXT,               -- cross_above cross_below, above(stay_above) below(stay_below)
                value           REAL,               -- action or range line value or can be other value / mostly depend upon current action_line.buy vaue
                offset          REAL DEFAULT 0,

                once            INTEGER,            -- true or false
                trigger_mode    TEXT,               -- tick, candle_close
                
                
                webhook         TEXT,
                msg             TEXT,
                
                created_ts      INTEGER,
                expires_on      INTEGER,            -- epoch

                lhs_type        TEXT,               -- can be current price / value, another indicator value (left hand side)
                lhs_indicator   TEXT,
                lhs_timeframe   INTEGER,            -- in seconds

                rhs_type        TEXT,               -- can be current price / value, another indicator value (right hand side)
                rhs_indicator   TEXT,               -- indicator value
                rhs_timeframe   INTEGER,            -- in seconds
                status          TEXT DEFAULT 'active',

                UNIQUE(user_id, layout_id, grid_no, alert_id),

                FOREIGN KEY (user_id, layout_id, grid_no)
                REFERENCES chart_state(user_id, layout_id, grid_no)
                ON DELETE CASCADE
        )
        """)

        # cur.execute("""
        #     CREATE INDEX IF NOT EXISTS idx_user_alert
        #     ON alertData(user_id, alert_id);
        # """)

        cur.execute("""
        CREATE INDEX IF NOT EXISTS idx_alert_token ON alertData(token);
        """)

        cur.execute("""
        CREATE INDEX IF NOT EXISTS idx_alert_tf ON alertData(token, timeframe);
        """)

        cur.execute("""
        CREATE INDEX IF NOT EXISTS idx_alert_user ON alertData(user_id);
        """)

        cur.execute("""
        CREATE INDEX IF NOT EXISTS idx_alert_id ON alertData(alert_id);
        """)

        cur.execute("""
        CREATE INDEX IF NOT EXISTS idx_alert_chart ON alertData(user_id, layout_id);
        """)


        

        '''
        🔍 REAL EXAMPLES
        max_trade_loss = 1500 | updated_by = "owner"
        max_daily_loss = 1000 | updated_by = "user"
        trading_enabled = false | updated_by = "risk"
        reset_time = 09:15 | updated_by = "system"
        max_daily_pct = 0.15 | updated_by = "import"
        '''

        # ---------- EVENTS ----------------------
        cur.execute("""
        CREATE TABLE IF NOT EXISTS events (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id TEXT NOT NULL,
            ts REAL,
            type TEXT,
            detail TEXT
        );
        """)

        cur.execute("""
        CREATE INDEX IF NOT EXISTS idx_events_user_ts
        ON events(user_id, ts);
        """)

        # ---------- DAILY RISK -----------------=================================Need to remove==========
        cur.execute("""
        CREATE TABLE IF NOT EXISTS dailyRisk (
        trade_date TEXT NOT NULL,       -- YYYY-MM-DD (UTC)
        mode TEXT CHECK(mode IN ('paper','real')) NOT NULL,

        -- 🔒 SNAPSHOT (written once)
        capital_allocated REAL,
        max_capital_per_trade REAL,
        max_daily_loss_amount REAL,
        max_trade_loss_amount REAL,

        -- 🔁 RUNTIME (updated many times)
        today_pnl REAL DEFAULT 0,
        total_trades INTEGER DEFAULT 0,
        winning_trades INTEGER DEFAULT 0,
        losing_trades INTEGER DEFAULT 0,
        consecutive_losses INTEGER DEFAULT 0,
        total_losses INTEGER DEFAULT 0,

        last_update_ts REAL,

        PRIMARY KEY (trade_date, mode)
        );
        """)

        # ---------- OPTION DATA--------------------------------START--------------
        # Create universal options table
        cur.execute("""
            CREATE TABLE IF NOT EXISTS universal_options_data (
                -- Core identifiers
                id INTEGER PRIMARY KEY AUTOINCREMENT,                      -- e.g., options|NIFTY|2025-08-28|CE REMOVED
                symbol TEXT NOT NULL,                             
                expiry TEXT NOT NULL,                             -- '2025-08-28' FORMAT CONFIRMED
                strike_price DECIMAL(10,2) NOT NULL,
                right TEXT NOT NULL,                        -- 'CE' or 'PE'
                
                -- Timestamps
                recorded_at TEXT NOT NULL,               -- ".strftime("%Y-%m-%d %H:%M:%S")" CONVERSION IN universal_option.py
                data_timestamp DATETIME,
                
                -- Price data
                ltp DECIMAL(10,2) NOT NULL,
                open DECIMAL(10,2) NOT NULL,
                high DECIMAL(10,2) NOT NULL,
                low DECIMAL(10,2) NOT NULL,
                close DECIMAL(10,2) NOT NULL,                           -- THIS IS PREVIOUS CLOSE
                previous_close DECIMAL(10,2),                           -- NEW ADDED

                
                -- Bid/Ask
                bid_price DECIMAL(10,2) NOT NULL,
                bid_qty INTEGER,
                ask_price DECIMAL(10,2) NOT NULL,
                ask_qty INTEGER,

                -- total buy and total sell qty
                total_bid_qty INTEGER,
                total_ask_qty INTEGER,
                
                -- Volume/OI
                volume INTEGER,
                open_interest INTEGER,
                change_oi INTEGER,
                
                -- Greeks
                delta DECIMAL(10,2) NOT NULL,
                gamma DECIMAL(10,2) NOT NULL,
                theta DECIMAL(10,2) NOT NULL,
                vega DECIMAL(10,2) NOT NULL,
                iv DECIMAL(10,2) NOT NULL,                              -- implied volatility
                
                -- Underlying
                spot_price REAL,                                        -- underlying price
                
                -- Additional metrics
                mid_price REAL GENERATED ALWAYS AS (
                    CASE WHEN bid_price > 0 AND ask_price > 0 
                         THEN (bid_price + ask_price) / 2 
                         ELSE ltp END
                ) VIRTUAL,
                spread REAL GENERATED ALWAYS AS (
                    CASE WHEN bid_price > 0 AND ask_price > 0 
                         THEN ask_price - bid_price 
                         ELSE 0 END
                ) VIRTUAL,
                moneyness TEXT GENERATED ALWAYS AS (
                    CASE 
                        WHEN spot_price = 0 THEN 'UNKNOWN'
                        WHEN right = 'CE' THEN
                            CASE 
                                WHEN strike_price < spot_price THEN 'ITM'
                                WHEN strike_price = spot_price THEN 'ATM'
                                ELSE 'OTM'
                            END
                        ELSE  -- PE
                            CASE 
                                WHEN strike_price > spot_price THEN 'ITM'
                                WHEN strike_price = spot_price THEN 'ATM'
                                ELSE 'OTM'
                            END
                    END
                ) VIRTUAL,
                
                -- Metadata
                broker TEXT,
                exchange TEXT,
                product TEXT,                           
                
                -- Raw data (for debugging/reference)
                raw_data_json TEXT,
                
                -- Indexes
                UNIQUE(recorded_at, symbol, expiry, strike_price, right)
            )
        """)
        
        # Create indexes for common queries
        cur.execute("""
            CREATE INDEX IF NOT EXISTS idx_symbol_expiry 
            ON universal_options_data(symbol, expiry)
        """)
        cur.execute("""
            CREATE INDEX IF NOT EXISTS idx_strike_price_type 
            ON universal_options_data(strike_price, right)
        """)
        cur.execute("""
            CREATE INDEX IF NOT EXISTS idx_recorded_at 
            ON universal_options_data(recorded_at DESC)
        """)
        cur.execute("""
            CREATE INDEX IF NOT EXISTS idx_moneyness 
            ON universal_options_data(moneyness, symbol, expiry)
        """)


        # ---------- ORDER SNAPSHOTS ----------
        '''
        ORDER_STATUS = {
        "NEW",
        "SENT",
        "ACK",
        "REJECTED",
        "PARTIAL",
        "FILLED",
        "CANCELLED",
        "ERROR"
        }
        🔹snapshot usage (best practice)
        json.dumps({
        "gui_payload": {...},
        "oms_payload": {...},
        "broker_payload": {...},
        "broker_response": {...},
        })
        paper_orders_his
        '''

def layout_slot_pk(user_id, layout_id, grid_no): # pk means primary key
    return (
        user_id,
        layout_id,
        grid_no
    )

def get_today_orders(user_id, mode: str = "paper"):
    table = order_requests #"real_orders" if mode == "real" else "paper_orders"

    with sqlite3.connect(DB_PATH) as conn:
        conn.row_factory = sqlite3.Row
        cur = conn.cursor()

        sql = f"""
        SELECT *
        FROM {table}
        WHERE DATE(created_at, 'localtime') = DATE('now', 'localtime')
        AND user_id = user_id
        ORDER BY created_at DESC
        """

        cur.execute(sql)
        rows = cur.fetchall()

        results = []

        for row in rows:
            item = dict(row)

            # Convert JSON text back to dict
            try:
                item["payload"] = json.loads(item["payload"]) if item.get("payload") else {}
            except:
                item["payload"] = {}

            try:
                item["osm"] = json.loads(item["osm"]) if item.get("osm") else {}
            except:
                item["osm"] = {}

            try:
                item["broker_res"] = json.loads(item["broker_res"]) if item.get("broker_res") else {}
            except:
                item["broker_res"] = {}

            results.append(item)

        return results

def get_open_orders(user_id, mode: str):
    table = "real_orders" if mode == "real" else "paper_orders"

    with sqlite3.connect(DB_PATH) as conn:
        conn.row_factory = sqlite3.Row
        cur = conn.cursor()

        sql = f"""
        SELECT *
        FROM {table}
        WHERE user_id = user_id AND
        status 
        ORDER BY created_at DESC
        """

        cur.execute(sql, (mode, user_id))
        rows = cur.fetchall()

        results = []

        for row in rows:
            item = dict(row)

            # Parse payload JSON
            try:
                payload = json.loads(item["payload"]) if item.get("payload") else {}
            except:
                payload = {}

            # Extract pending_quantity if stored inside payload / broker response style
            item["pending_quantity"] = payload.get("pending_quantity", 0)

            # Optional fresh fields from payload
            item["trade_type"] = payload.get("trade_type")
            item["exchange"] = payload.get("exchange")
            item["segment"] = payload.get("segment")

            item["payload"] = payload

            results.append(item)

        return results

def insert_tip(key,save_time,tip, raw):
    """
    Insert new tip or update existing tip using UNIQUE(key)

    data = dict
    """

    with connect_user_tables() as conn:
        cur = conn.cursor()

        cur.execute("""
        INSERT INTO trading_tips (
            key,
            save_time,
            tips_provider,
            record_time,
            recommended_date,
            company_name,
            brokerSymbol,
            nseSymbol,
            exchange_code,
            tips_type,
            instrument_type,
            expiry_date,
            strike_price,
            right,
            leg_no,
            lots,
            lot_size,
            action,
            intent_action,
            exit_price,
            status,
            entry_price,
            target,
            sl,
            update_tip,
            expected_profit_per_lot,
            expected_loss_per_lot,
            total_margin,
            modification_date,
            subscription_type,
            portfolio_name,
            portfolio_id,
            intent_links,
            raw_json
        )
        VALUES (
            ?,?,?,?,?,?,?,?,?,?,
            ?,?,?,?,?,?,?,?,?,?,
            ?,?,?,?,?,?,?,?,?,?,
            ?,?,?,?,?
        )

        ON CONFLICT(key) DO UPDATE SET
            save_time = excluded.save_time,
            tips_provider = excluded.tips_provider,
            record_time = excluded.record_time,
            recommended_date = excluded.recommended_date,
            company_name = excluded.company_name,
            brokerSymbol = excluded.brokerSymbol,
            nseSymbol = excluded.nseSymbol,
            exchange_code = excluded.exchange_code,
            tips_type = excluded.tips_type,
            instrument_type = excluded.instrument_type,
            expiry_date = excluded.expiry_date,
            strike_price = excluded.strike_price,
            right = excluded.right,
            leg_no = excluded.leg_no,
            lots = excluded.lots,
            lot_size = excluded.lot_size,
            action = excluded.action,
            intent_action = excluded.intent_action,
            exit_price = excluded.exit_price,
            status = excluded.status,
            entry_price = excluded.entry_price,
            target = excluded.target,
            sl = excluded.sl,
            update_tip = excluded.update_tip,
            expected_profit_per_lot = excluded.expected_profit_per_lot,
            expected_loss_per_lot = excluded.expected_loss_per_lot,
            total_margin = excluded.total_margin,
            modification_date = excluded.modification_date,
            subscription_type = excluded.subscription_type,
            portfolio_name = excluded.portfolio_name,
            portfolio_id = excluded.portfolio_id,
            intent_links = excluded.intent_links,
            raw_json = excluded.raw_json
        """, (
            key,
            save_time,
            tip.get("tips_provider",None),
            tip.get("record_time",None),
            tip.get("recommended_date",None),
            tip.get("company_name",None),
            tip.get("brokerSymbol",None),
            tip.get("nseSymbol",None),
            tip.get("exchange_code",None),
            tip.get("tips_type",None),
            tip.get("instrument_type",None),
            tip.get("expiry_date",None),
            tip.get("strike_price",None),
            tip.get("right",None),
            tip.get("leg_no",1),
            tip.get("lots",1),
            tip.get("lot_size",1),
            tip.get("action",None),
            tip.get("intent_action",None),
            tip.get("exit_price",None),
            tip.get("status",None),
            tip.get("entry_price",None),
            tip.get("target",None),
            tip.get("sl",None),
            tip.get("update_tip",None),
            tip.get("expected_profit_per_lot",None),
            tip.get("expected_loss_per_lot",None),
            tip.get("total_margin",None),
            tip.get("modification_date",None),
            tip.get("subscription_type",None),
            tip.get("portfolio_name",None),
            tip.get("portfolio_id",None),
            tip.get("intent_links",None),
            json.dumps(raw)
        ))
        
        db_debug("COMMIT insert_tip")

        return cur.lastrowid

def get_last_enter(self, tip):
    cursor = self.conn.cursor()

    cursor.execute("""
    SELECT save_time FROM trading_tips
    WHERE brokerSymbol=? 
    AND strike_price=? 
    AND option_type=? 
    AND intent_action='ENTER'
    ORDER BY id DESC LIMIT 1
    """, (
        tip["brokerSymbol"],
        tip["strike_price"],
        tip["option_type"]
    ))

    row = cursor.fetchone()
    return row[0] if row else None

def build_intent_links(db, tip):
    links = {}

    if tip["intent_action"] in ["EXIT", "MODIFY_ENTER"]:
        last_enter = db.get_last_enter(tip)

        if last_enter:
            links.append(last_enter)

    return links


def link_tips(db, tip):
    # find latest ENTER for same instrument
    query = """
    SELECT save_time FROM trading_tips
    WHERE brokerSymbol=? AND intent_action='ENTER'
    ORDER BY save_time DESC LIMIT 1
    """
    # attach that save_time to intent_links

#-------------new lockDict func start----------------------
# User management
def create_user(user_id, username, mobile_no, email, address, role='user',updated_by='admin'):
    masterDict = initialize_dicts.get_masterDict()
    lockDict = initialize_dicts.get_lockDict()
    currentStateDict = initialize_dicts.get_currentStateDict()
    """Create a new user with initial dictionary values"""
    with _db_lock:
        conn = connect_user_tables()
        cursor = conn.cursor()
        
        # try:
        # Create user
        cursor.execute('''
        INSERT INTO appUsers (user_id, username, mobile_no, email, address, added_by)
        VALUES (?, ?, ?, ?, ?, ?)
        ''', (user_id, username, mobile_no, email, address, role))
        
        # user_id = cursor.lastrowid
        # Initialize masterDict
        for key, (value, var_type) in masterDict.items():
            cursor.execute('''
            INSERT INTO masterDict (user_id, key, value_str, var_type, updated_by)
            VALUES (?, ?, ?, ?, ?)
            ''', (user_id, key, value, var_type, updated_by))
        
        # Initialize lockDict_paper)
        for key, (value, var_type) in lockDict.items():
            cursor.execute('''
            INSERT INTO lockDict_paper (user_id, key, value_str, var_type, updated_by)
            VALUES (?, ?, ?, ?, ?)
            ''', (user_id, key, value, var_type, updated_by))
        
        # Initialize lockDict_real (similar to paper)    
        for key, (value, var_type) in lockDict.items():
            cursor.execute('''
            INSERT INTO lockDict_real (user_id, key, value_str, var_type, updated_by)
            VALUES (?, ?, ?, ?, ?)
            ''', (user_id, key, value, var_type, updated_by))
        
        #****************************************************************************************************************
        # Initialize currentStateDict_paper
        for key, (value, var_type) in currentStateDict.items():
            cursor.execute('''
            INSERT INTO currentStateDict_paper (user_id, key, value_str, var_type, updated_by)
            VALUES (?, ?, ?, ?, ?)
            ''', (user_id, key, value, var_type, updated_by))
        
        # Initialize currentStateDict_real
        for key, (value, var_type) in currentStateDict.items():
            cursor.execute('''
            INSERT INTO currentStateDict_real (user_id, key, value_str, var_type, updated_by)
            VALUES (?, ?, ?, ?, ?)
            ''', (user_id, key, value, var_type, updated_by))
        
        db_debug("COMMIT create_user")

        return user_id
    # except Exception as e:
    #     conn.rollback()
    #     raise e
    # finally:
    #     conn.close()

# delete user
def delete_app_user(user_id):
    conn = connect_user_tables()
    try:
        conn.execute("DELETE FROM appUsers WHERE user_id = ?", (user_id,))
        conn.commit()
    except Exception as e:
        conn.rollback()
        raise
    finally:
        conn.close()

# Read operations
def get_all_appUsers():
    with _db_lock:
        conn    = connect_user_tables()
        cursor  = conn.cursor()
        rows = cursor.execute("SELECT id,username,mobile_no,email,user_id FROM appUsers").fetchall()
        conn.close()
    return rows

def get_currentStateDict(user_id,mode):
    table_name = "currentStateDict_paper" if mode == "paper" else "currentStateDict_real"
    conn = connect_user_tables()
    cursor = conn.cursor()
    data = {}
    cursor.execute(f'''SELECT key, value_str FROM {table_name} WHERE user_id=?''', (user_id,))
    for key, value_str in cursor.fetchall():
        data[key] = value_str
    conn.close()
    return dict(data)

def get_lockDict(user_id,mode):
    table_name = "lockDict_paper" if mode == "paper" else "lockDict_real"
    conn = connect_user_tables()
    cursor = conn.cursor()
    data = {}
    cursor.execute(f'''SELECT key, value_str, var_type FROM {table_name} WHERE user_id=?''', (user_id,))
    for key, value_str, var_type in cursor.fetchall():
        if var_type == 'bool':
            data[key] = value_str.lower() == 'true'
        else:
            data[key] = value_str
    conn.close()
    return dict(data)

# returns current values or current state
def load_daily_risk(user_id: int, mode: str, db_path=DB_PATH) -> dict:
    result = get_currentStateDict(user_id,mode)
    return result

def get_user_data(user_id):
    """Get all dictionary data for a specific user"""
    conn = connect_user_tables()
    cursor = conn.cursor()
    
    data = {
        "masterDict": {},
        "lockDict_paper": {},
        "lockDict_real": {},
        "currentStateDict_paper": {},
        "currentStateDict_real": {}
    }
    
    # Read masterDict
    cursor.execute('SELECT key, value_str, var_type FROM masterDict WHERE user_id=?', (user_id,))
    for key, value_str, var_type in cursor.fetchall():
        if var_type == 'bool':
            data["masterDict"][key] = value_str.lower() == 'true'
        else:
            data["masterDict"][key] = value_str
    
    # Read lockDict_paper
    cursor.execute('SELECT key, value_str, var_type FROM lockDict_paper WHERE user_id=?', (user_id,))
    for key, value_str, var_type in cursor.fetchall():
        if var_type == 'bool':
            data["lockDict_paper"][key] = value_str.lower() == 'true'
        else:
            data["lockDict_paper"][key] = value_str
    
    # Read lockDict_real
    cursor.execute('SELECT key, value_str, var_type FROM lockDict_real WHERE user_id=?', (user_id,))
    for key, value_str, var_type in cursor.fetchall():
        if var_type == 'bool':
            data["lockDict_real"][key] = value_str.lower() == 'true'
        else:
            data["lockDict_real"][key] = value_str
    
    # Read currentStateDict_paper
    cursor.execute('SELECT key, value_str FROM currentStateDict_paper WHERE user_id=?', (user_id,))
    for key, value_str in cursor.fetchall():
        data["currentStateDict_paper"][key] = value_str
    
    # Read currentStateDict_real
    cursor.execute('SELECT key, value_str FROM currentStateDict_real WHERE user_id=?', (user_id,))
    for key, value_str in cursor.fetchall():
        data["currentStateDict_real"][key] = value_str
    
    conn.close()
    return data

# Update operations for trading app (user with privilege check)
def update_from_trading_app(user_id, table_name, key, new_value, updated_by='user'):
    """
    Update value from trading app with privilege check
    Returns True if update successful, False if permission denied
    """
    conn = connect_user_tables()
    cursor = conn.cursor()
    
    try:
        # Determine which dictionary and check privilege
        if table_name == "lockDict_paper":
            # Check if this key has a corresponding privilege
            if key.startswith("use_") or key.endswith("_value"):
                # Extract base key name for privilege check
                if key.startswith("use_"):
                    base_key = key[4:]  # Remove "use_" prefix
                    privilege_key = f"{base_key}_privilege"
                else:  # ends with "_value"
                    base_key = key[:-6]  # Remove "_value" suffix
                    privilege_key = f"{base_key}_privilege"
                
                # Check privilege
                cursor.execute(
                    'SELECT value_str FROM lockDict_paper WHERE user_id=? AND key=?',
                    (user_id, privilege_key)
                )
                result = cursor.fetchone()
                
                if result and result[0].lower() == 'true':
                    # Privilege granted, proceed with update
                    var_type = 'bool' if isinstance(new_value, bool) else 'str'
                    value_str = 'True' if new_value is True else 'False' if new_value is False else str(new_value)
                    
                    cursor.execute('''
                    UPDATE lockDict_paper 
                    SET value_str=?, var_type=?, updated_at=CURRENT_TIMESTAMP, updated_by=?
                    WHERE user_id=? AND key=?
                    ''', (value_str, var_type, updated_by, user_id, key))
                    
                    db_debug("COMMIT update_from_trading_app")
                    conn.commit()
                    conn.close()
                    print("UPDATED IN DB LOGGER>>>>11>>>>>>>>>>lockDict_paper changed")
                    return True
                else:
                    # Permission denied
                    print("UPDATED IN DB LOGGER>>>222>>>>>>>>>>>lockDict_paper FAILED!!!!!!!!!!")
                    return False
        
        elif table_name == "lockDict_real":
            # Similar logic for real trading
            if key.startswith("use_") or key.endswith("_value"):
                if key.startswith("use_"):
                    base_key = key[4:]
                    privilege_key = f"{base_key}_privilege"
                else:
                    base_key = key[:-6]
                    privilege_key = f"{base_key}_privilege"
                
                cursor.execute(
                    'SELECT value_str FROM lockDict_real WHERE user_id=? AND key=?',
                    (user_id, privilege_key)
                )
                result = cursor.fetchone()
                
                if result and result[0].lower() == 'true':
                    var_type = 'bool' if isinstance(new_value, bool) else 'str'
                    value_str = 'True' if new_value is True else 'False' if new_value is False else str(new_value)
                    print("updated value in lockDict_real>>>",value_str, var_type, updated_by, user_id, key)
                    cursor.execute('''
                    UPDATE lockDict_real 
                    SET value_str=?, var_type=?, updated_at=CURRENT_TIMESTAMP, updated_by=?
                    WHERE user_id=? AND key=?
                    ''', (value_str, var_type, updated_by, user_id, key))
                    
                    db_debug("COMMIT update_from_trading_app2")
                    conn.commit()
                    conn.close()
                    print("UPDATED IN DB LOGGER>>>>>>>>>>>>>>lockDict_real changed")
                    return True
                else:
                    print("UPDATED IN DB LOGGER>>>>>>>>>>>>>>lockDict_real FAILED!!!!!!!!!!")
                    return False
        
        elif table_name in ["currentStateDict_paper", "currentStateDict_real"]:
            # Always allow updates to current state (runtime metrics)
            value_str = str(new_value)
            
            cursor.execute(f'''
            UPDATE {table_name} 
            SET value_str=?, updated_at=CURRENT_TIMESTAMP, updated_by=?
            WHERE user_id=? AND key=?
            ''', (value_str, updated_by, user_id, key))
            
            db_debug("COMMIT update_from_trading_app3")
            conn.commit()
            conn.close()
            print("UPDATED IN DB LOGGER>>>>>>>>>>>>>>")
            return True
        print("UPDATED IN DB LOGGER>>>>>>>>>>>>>>FAILED!!!!!!!!!!!!!!!!!!!!!!!")
        return False
        
    except Exception as e:
        conn.rollback()
        raise e
    finally:
        conn.close()



# Utility functions
def get_user_by_username(username):
    """Get user ID by username"""
    conn = connect_user_tables()
    cursor = conn.cursor()
    
    cursor.execute('SELECT id, username, mobile_no, email, address, added_by FROM appUsers WHERE username=?', (username,))
    result = cursor.fetchone()
    
    conn.close()
    return result


# Update operations for admin/owner app (no privilege check)
def update_from_admin_app(user_id, table_name, key, new_value, updated_by='admin'):
    """
    Update value from admin app - no privilege check
    """
    with _db_lock:
        conn = connect_user_tables()
        cursor = conn.cursor()
        
        try:
            # Determine var_type based on value
            if isinstance(new_value, bool):
                var_type = 'bool'
                value_str = 'True' if new_value else 'False'
            else:
                var_type = 'str'
                value_str = str(new_value)
            
            # Update the appropriate table
            if table_name == "masterDict":
                cursor.execute('''
                UPDATE masterDict 
                SET value_str=?, var_type=?, updated_at=CURRENT_TIMESTAMP, updated_by=?
                WHERE user_id=? AND key=?
                ''', (value_str, var_type, updated_by, user_id, key))
            
            elif table_name == "lockDict_paper":
                cursor.execute('''
                UPDATE lockDict_paper 
                SET value_str=?, var_type=?, updated_at=CURRENT_TIMESTAMP, updated_by=?
                WHERE user_id=? AND key=?
                ''', (value_str, var_type, updated_by, user_id, key))
            
            elif table_name == "lockDict_real":
                cursor.execute('''
                UPDATE lockDict_real 
                SET value_str=?, var_type=?, updated_at=CURRENT_TIMESTAMP, updated_by=?
                WHERE user_id=? AND key=?
                ''', (value_str, var_type, updated_by, user_id, key))
            
            elif table_name == "currentStateDict_paper":
                cursor.execute('''
                UPDATE currentStateDict_paper 
                SET value_str=?, updated_at=CURRENT_TIMESTAMP, updated_by=?
                WHERE user_id=? AND key=?
                ''', (value_str, updated_by, user_id, key))
            
            elif table_name == "currentStateDict_real":
                cursor.execute('''
                UPDATE currentStateDict_real 
                SET value_str=?, updated_at=CURRENT_TIMESTAMP, updated_by=?
                WHERE user_id=? AND key=?
                ''', (value_str, updated_by, user_id, key))
            
            conn.commit()
            conn.close()
            return True
            
        except Exception as e:
            conn.rollback()
            raise e
        finally:
            conn.close()

def check_user_permission_final(db_table_name,user_id, priKey):
    conn = connect_user_tables()
    cursor = conn.cursor()
    cursor.execute(f'''
    SELECT value_str FROM {db_table_name} WHERE user_id=? AND key=?
    ''', (user_id, priKey))
    
    result = cursor.fetchone()
    conn.close()
    print("result in ftlogger.py:::::::",result)
    return result and result[0].lower() == 'true'

# Batch operations for admin
def update_user_settings(user_id,db_table_name,key_name, value, updated_by='user'):
    print("user_id,db_table_name,key_name, value, updated_by>>>>>>>>>>>>>>",user_id,db_table_name,key_name, value, updated_by)
    if not user_id: return
    """
    Bulk update user settings from admin app
    settings_dict format: {
        'masterDict': {'key': value, ...},
        'lockDict_paper': {'key': value, ...},
        'lockDict_real': {'key': value, ...},
        'currentStateDict_paper': {'key': value, ...},
        'currentStateDict_real': {'key': value, ...}
    }
    """
    # check permission if updated_by is user
    if updated_by == "user":
        if db_table_name == "masterDict":
            return
        # if user updating following list dict than permission granted
        if db_table_name not in ["currentStateDict_paper","currentStateDict_real"]:
            if key_name.startswith("use_"):
                base_key = key_name[len("use_"):]
            elif key_name.endswith("_value"):
                base_key = key_name[:-len("_value")]
            else:
                base_key = key_name

            priKey    = f"{base_key}_privilege"
            permission = check_user_permission_final(db_table_name,user_id, priKey)
            if not permission:
                return

    with _db_lock:
        try:
            conn    = connect_user_tables()
            cursor  = conn.cursor()
            sql     = f'''
                    UPDATE {db_table_name} 
                    SET value_str=?, updated_at=CURRENT_TIMESTAMP, updated_by=?
                    WHERE user_id=? AND key=?
                    '''
            cursor.execute(sql,(value, updated_by, user_id, key_name))
            
            db_debug("COMMIT update_user_settings")
            conn.commit()
            return True
        except Exception as e:
            conn.rollback()
            raise e
        finally:
            conn.close()



#-------------new lockDict func end----------------------

def save_tick(symbolKey, tick):
    """
    tick = {
        "epoch": 1736914233,
        "price": 25400.5,
        "volume": 25,
        "bid": 25399.8,
        "ask": 25401.0,
        "open_interest": 36000
    }
    """
    if symbolKey is None:
        print("ERROR: symbolKey is None, skipping tick")
        return
    with _db_lock:
        with connect_market_tables() as conn:
            cur = conn.cursor()
            cur.execute("""
                INSERT OR REPLACE INTO ticks
                (symbolKey, epoch, price, volume, bid, ask, open_interest)
                VALUES (?, ?, ?, ?, ?, ?, ?)
            """, (
                symbolKey,
                tick["epoch"],
                tick["price"],
                tick.get("volume", 0),
                tick.get("bid", None),
                tick.get("ask", None),
                tick.get("open_interest", None),
            ))

            conn.commit()

def tick_to_candle_1m(symbolKey, tick):
    """
    Updates or inserts the 1-minute candle using incoming tick.
    Atomic UPSERT for 1-minute candle using incoming tick.
    Handles duplicates, race conditions, and correct OHLC aggregation.
    """
    # print("symbolKey, tick:::::::::::::::::::::::::::",symbolKey, tick)
    if symbolKey is None:
        print("ERROR2222: symbolKey is None, skipping tick")
        return

    try:
        epoch = tick["epoch"]
        bucket_epoch = epoch - (epoch % 60)   # 1-minute bucket
        dt_str = datetime.fromtimestamp(bucket_epoch).strftime("%Y-%m-%d %H:%M:%S")

        now_ts = int(time.time())
        past_ts = int(now_ts - 60)
        with _db_lock:
            with connect_market_tables() as conn:
                cur = conn.cursor()

                # Check if candle exists
                cur.execute("""
                    SELECT open, high, low, close, volume, open_interest
                    FROM candles_1m
                    WHERE symbolKey = ? AND datetime = ?
                """, (symbolKey, dt_str))

                row = cur.fetchone()

                price = float(tick["price"])
                vol = tick.get("volume", 0) or 0
                oi = tick.get("open_interest", 0) or 0


                if row is None:
                    # New candle
                    cur.execute("""
                        INSERT INTO candles_1m
                        (symbolKey, datetime, open, high, low, close, volume, open_interest, data_from, update_ts)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """, (
                        symbolKey, dt_str,
                        price, price, price, price,
                        vol, oi,
                        past_ts,
                        now_ts
                    ))
                else:
                    # Update existing candle
                    o, h, l, c, v, o_i = row

                    new_high = max(h, price)
                    new_low = min(l, price)
                    new_close = price
                    new_volume = v + vol
                    new_oi = oi  # last tick OI

                    cur.execute("""
                        UPDATE candles_1m
                        SET high=?, low=?, close=?, volume=?, open_interest=?, data_from=?, update_ts=?
                        WHERE symbolKey=? AND datetime=?
                    """, (
                        new_high,
                        new_low,
                        new_close,
                        new_volume,
                        new_oi,
                        past_ts,
                        now_ts,
                        symbolKey,
                        dt_str
                    ))

                conn.commit()


    except Exception as e:
        print("tick_to_candle_1m error:", e)

def process_tick(symbolKey, tick):
    save_tick(symbolKey, tick)
    tick_to_candle_1m(symbolKey, tick)


def save_candle_1m(symbolKey, candle):
    """
    Save or update a single 1-minute candle.
    Overwrites based on (symbolKey, datetime).
    """
    now_ts = int(time.time())
    past_ts = int(now_ts - 60)

    with _db_lock:
        with connect_market_tables() as conn:
            cur = conn.cursor()
            cur.execute(
                """
                INSERT INTO candles_1m
                (symbolKey, datetime, open, high, low, close, volume, open_interest, data_from, update_ts)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(symbolKey, datetime) DO UPDATE SET
                    open = excluded.open,
                    high = excluded.high,
                    low = excluded.low,
                    close = excluded.close,
                    volume = excluded.volume,
                    open_interest = excluded.open_interest,
                    data_from = excluded.data_from,
                    update_ts = excluded.update_ts
                """,
                (
                    symbolKey,
                    candle["datetime"],
                    candle["open"],
                    candle["high"],
                    candle["low"],
                    candle["close"],
                    candle["volume"],
                    candle["open_interest"],
                    past_ts,
                    now_ts,
                )
            )
            conn.commit()


def save_candles_bulk(symbolKey, candles):
    def get_earliest_datetime(candles):
        df = pd.DataFrame(candles)
        # 1. Convert the string column to pandas datetime objects
        df['datetime_parsed'] = pd.to_datetime(df['datetime'])

        # 2. Get the earliest time value
        earliest_time = df['datetime_parsed'].min()

        return int(earliest_time.timestamp())

    """
    Insert new rows.
    Update existing rows if (symbolKey, datetime) already exists.
    Keeps older unmatched rows untouched.
    """
    now_ts = int(time.time())

    past_ts = get_earliest_datetime(candles)

    rows = [
        (
            symbolKey,
            c["datetime"],                # "YYYY-MM-DD HH:MM:SS"
            c["open"],
            c["high"],
            c["low"],
            c["close"],
            c["volume"],
            c["open_interest"],
            past_ts,
            now_ts,
        )
        for c in candles
    ]

    with _db_lock:
        with connect_market_tables() as conn:
            cur = conn.cursor()

            # # Step 1: Delete old candles for this symbolKey
            # cur.execute(
            #     "DELETE FROM candles_1m WHERE symbolKey = ?",
            #     (symbolKey,)
            # )

            # Step 2: Insert new candles
            cur.executemany(
                """
                INSERT INTO candles_1m
                (symbolKey, datetime, open, high, low, close, volume, open_interest, data_from, update_ts)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(symbolKey, datetime) DO UPDATE SET
                    open = excluded.open,
                    high = excluded.high,
                    low = excluded.low,
                    close = excluded.close,
                    volume = excluded.volume,
                    open_interest = excluded.open_interest,
                    data_from = excluded.data_from,
                    update_ts = excluded.update_ts
                """,
                rows,
            )
            conn.commit()

def get_missing_days_and_counts(symbolKey, from_date, to_date, days_market_hours=None):
    """
    Returns each day in range with:
        - candle count found
        - missing flag (True if count is 0 OR less than expected market hour candles)

    Inputs:
        symbolKey         -> symbol/symbolKey
        from_date         -> 'YYYY-MM-DD'
        to_date           -> 'YYYY-MM-DD'
        days_market_hours -> dict or function to get custom {'start': 'HH:MM', 'end': 'HH:MM'} per date.
                             If None, defaults to 09:15 to 15:30.
    """
    # 1. Determine default market hours and expected candles
    # 09:15 to 15:30 is 6 hours and 15 minutes = 375 minutes -> 375 candles
    DEFAULT_START = "09:15"
    DEFAULT_END = "15:30"
    
    def get_expected_candles(start_str, end_str):
        fmt = "%H:%M"
        start = datetime.strptime(start_str, fmt)
        end = datetime.strptime(end_str, fmt)
        delta_minutes = int((end - start).total_seconds() / 60)
        return delta_minutes + 1  # Inclusive of both start and end minute

    # 2. Fetch data from SQLite filtering by time bounds dynamically if possible, 
    # but since hours might vary per day, we pull time strings to process.
    with _db_lock:
        with connect_market_tables() as conn:
            cur = conn.cursor()
            
            # Pull date, time string, and counts grouped by date and time
            # We filter globally by date first to keep it efficient
            cur.execute(
                """
                SELECT 
                    substr(datetime, 1, 10) as cdate,
                    substr(datetime, 12, 5) as ctime,
                    COUNT(*) as cnt
                FROM candles_1m
                WHERE symbolKey = ?
                  AND date(datetime) BETWEEN date(?) AND date(?)
                GROUP BY cdate, ctime
                ORDER BY cdate, ctime
                """,
                (symbolKey, from_date, to_date)
            )
            rows = cur.fetchall()

    # 3. Aggregate counts based on specific market hours allowed for that day
    # rows format: ( 'YYYY-MM-DD', 'HH:MM', count )
    found_counts = {}
    for row in rows:
        cdate, ctime, cnt = row
        
        # Determine market hours for this specific date
        if days_market_hours and cdate in days_market_hours:
            m_start = days_market_hours[cdate].get('start', DEFAULT_START)
            m_end = days_market_hours[cdate].get('end', DEFAULT_END)
        else:
            m_start = DEFAULT_START
            m_end = DEFAULT_END
            
        # Only count the candle if it falls within the market hours
        if m_start <= ctime <= m_end:
            found_counts[cdate] = found_counts.get(cdate, 0) + cnt

    # 4. Generate the complete timeline from from_date to to_date
    result = []
    start_dt = datetime.strptime(from_date, "%Y-%m-%d").date()
    end_dt   = datetime.strptime(to_date, "%Y-%m-%d").date()
    current = start_dt

    while current <= end_dt:
        d = current.strftime("%Y-%m-%d")
        
        # Resolve market hours and expected capacity for 'current' day
        if days_market_hours and d in days_market_hours:
            m_start = days_market_hours[d].get('start', DEFAULT_START)
            m_end = days_market_hours[d].get('end', DEFAULT_END)
        else:
            m_start = DEFAULT_START
            m_end = DEFAULT_END
            
        expected_candles = get_expected_candles(m_start, m_end)
        actual_candles = found_counts.get(d, 0)

        # It is marked missing if it has 0 candles OR fewer candles than expected
        is_missing = actual_candles < expected_candles

        result.append({
            "date": d,
            "candles_found": actual_candles,
            "expected_candles": expected_candles,
            "missing": is_missing
        })

        current += timedelta(days=1)

    return result

def load_candles_1m(symbolKey, from_date=None):
    """
    Load candles from from_date till latest candle.

    from_date examples:
        '2026-04-01'
        '2026-04-01 09:15:00'
    """
    print("getting one min data for::::::::::::::::::::::::::::::::::::::",symbolKey,from_date)
    with connect_market_tables() as conn:
        conn.row_factory = sqlite3.Row
        cur = conn.cursor()
        if from_date is None or from_date=="":
            cur.execute("""
            SELECT datetime, open, high, low, close, volume, open_interest
            FROM candles_1m
            WHERE symbolKey = ?
            ORDER BY datetime
            """, (symbolKey,))
            return [dict(row) for row in cur.fetchall()]

        cur.execute(
            """
            SELECT
                datetime,
                open,
                high,
                low,
                close,
                volume,
                open_interest
            FROM candles_1m
            WHERE symbolKey = ?
              AND datetime >= ?
            ORDER BY datetime
            """,
            (symbolKey, from_date)
        )

        return [dict(row) for row in cur.fetchall()]

def get_last_candle_datetime(symbolKey):
    with sqlite3.connect(DB_PATH_M) as conn:
        cur = conn.cursor()
        cur.execute("""
            SELECT datetime FROM candles_1m
            WHERE symbolKey=?
            ORDER BY datetime DESC LIMIT 1
        """, (symbolKey,))
        row = cur.fetchone()
    return row[0] if row else None

def get_last_candle_update_info(symbolKey):
    """
    Returns BOTH:
        - last update_ts (datetime object also)
        - last candle datetime
    as a dictionary:
        {
            "last_update_ts": int,
            "last_update_readable": "2025-01-15 12:55:12",
            "last_candle_datetime": "2025-01-15 15:25:00"
        }
    """
    with sqlite3.connect(DB_PATH_M) as conn:
        cur = conn.cursor()

        cur.execute("""
            SELECT 
                MAX(update_ts),
                (SELECT datetime 
                 FROM candles_1m 
                 WHERE symbolKey = ? 
                 ORDER BY datetime DESC 
                 LIMIT 1)
            FROM candles_1m
            WHERE symbolKey = ?
        """, (symbolKey, symbolKey))

        row = cur.fetchone()

        if not row:
            return None

    update_ts = row[0]
    candle_dt = row[1]

    return {
        "last_update_ts": update_ts,
        "last_update_readable": datetime.fromtimestamp(update_ts).strftime("%Y-%m-%d %H:%M:%S") if update_ts else None,
        "last_candle_datetime": candle_dt
    }

def get_candle_count(symbolKey):
    """
    Returns number of candle rows for the given symbolKey.
    """
    with sqlite3.connect(DB_PATH_M) as conn:
        cur = conn.cursor()

        cur.execute("SELECT COUNT(*) FROM candles_1m WHERE symbolKey = ?", (symbolKey,))
        row = cur.fetchone()

    return row[0] if row else 0

def to_epoch(dt_str, fmt="%d-%m-%Y %H:%M:%S"):
    return int(datetime.strptime(dt_str, fmt).timestamp())

def delete_candles_before(datetime_str):
    """
    Example:
    delete_candles_before("10-02-2025 15:30:00")
    """
    cutoff_ts = to_epoch(datetime_str)

    with connect_market_tables() as conn:
        cur = conn.cursor()
        cur.execute("""
        DELETE FROM candles_1m
        WHERE update_ts < ?
        """, (cutoff_ts,))
        conn.commit()

def build_layout_id(grid_no: int, timestamp_ms: int = None) -> int:
    """Build layout_id using IST timestamp in milliseconds plus 2-digit grid number."""
    if timestamp_ms is None:
        timestamp_ms = int(datetime.now(ist).timestamp() * 1000)
    return int(f"{timestamp_ms}{int(grid_no):02d}")


def ensure_chart_layout(
        cur,
        user_id,
        layout_id,
        layout_format="1x1",
        layout_name=None):

    now_ts = int(time.time())

    if not layout_name:
        layout_name = f"Layout_{layout_id}"

    cur.execute("""
        INSERT INTO chart_layout
        (
            user_id,
            layout_id,
            layout_name,
            layout_format,
            created_ts,
            update_ts
        )
        VALUES (?, ?, ?, ?, ?, ?)

        ON CONFLICT(user_id, layout_id)
        DO NOTHING
    """,
    (
        user_id,
        layout_id,
        layout_name,
        layout_format,
        now_ts,
        now_ts
    ))

def save_chart_state(user_id, state_dict):
    print("\n🔥 SAVE CHART STATE CALLED 🔥",user_id, state_dict)
    # print("\n👉 STATE SNAPSHOT:")
    # print(json.dumps(state_dict, indent=2))

    # print("\n👉 CALL STACK:")
    # traceback.print_stack(limit=10)
    """
    Save chart state with timestamp
    Args:
        key: Chart identifier
        state_dict: State dictionary with new structure
    Returns:
        int: Generated layout_id
    """
    layout_id = int(state_dict["layout_id"])
    layout_name = state_dict.get("layout_name",None)

    symbolKey = state_dict.get("symbolKey")
    token = state_dict.get("token")

    grid_no = int(state_dict.get("grid_no", 0))
    layout_id = int(state_dict.get("layout_id"))

    layout_format = state_dict.get("layout_format", "1x1")

    rev_pscale = bool(state_dict.get("rev_pscale", False))

    data_source = state_dict.get("data_source", "icicidirect")

    data_series_from = state_dict.get("data_series_from")
    data_series_to = state_dict.get("data_series_to")

    timeframe = state_dict.get("timeframe", "1m")

    lot_size = int(state_dict.get("lot_size", 1))

    update_ts = int(time.time())


    for attempt in range(5):
        try:
            with _db_lock:
                with connect_user_tables() as conn:
                    cur = conn.cursor()
                    cur.execute("PRAGMA journal_mode=WAL;")

                    ensure_chart_layout(
                        cur,
                        user_id,
                        layout_id,
                        layout_format
                        )
                    
                    cur.execute("""
                    INSERT INTO chart_state (
                        user_id,
                        layout_id,

                        symbolKey,
                        data_source,
                        token,

                        grid_no,

                        layout_format,
                        rev_pscale,

                        data_series_from,
                        data_series_to,

                        timeframe,
                        lot_size,

                        simple_lines,
                        trend_lines,
                        action_lines,
                        range_lines,
                        indicators,

                        instructions,
                        trading_tips,
                        snapshot,

                        update_ts

                    )
                    VALUES (
                        ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
                        ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
                    )

                    ON CONFLICT(user_id, layout_id, grid_no)
                    DO UPDATE SET

                        layout_id          = excluded.layout_id,

                        symbolKey          = excluded.symbolKey,
                        data_source        = excluded.data_source,
                        token              = excluded.token,

                        grid_no            = excluded.grid_no,

                        layout_format       = excluded.layout_format,
                        rev_pscale         = excluded.rev_pscale,

                        data_series_from   = excluded.data_series_from,
                        data_series_to     = excluded.data_series_to,

                        timeframe          = excluded.timeframe,
                        lot_size           = excluded.lot_size,

                        simple_lines       = excluded.simple_lines,
                        trend_lines        = excluded.trend_lines,
                        action_lines       = excluded.action_lines,
                        range_lines        = excluded.range_lines,
                        indicators         = excluded.indicators,

                        instructions       = excluded.instructions,
                        trading_tips       = excluded.trading_tips,
                        snapshot           = excluded.snapshot,

                        update_ts          = excluded.update_ts
                    """, (

                        user_id,
                        layout_id,

                        symbolKey,
                        data_source,
                        token,

                        grid_no,

                        layout_format,
                        int(rev_pscale),

                        data_series_from,
                        data_series_to,

                        timeframe,
                        lot_size,

                        json.dumps(state_dict.get("simple_lines", {})),

                        json.dumps(
                            state_dict.get("trend_lines", {})
                        ),

                        json.dumps(
                            state_dict.get("action_lines", {})
                        ),

                        json.dumps(
                            state_dict.get("range_lines", {})
                        ),

                        json.dumps(
                            state_dict.get("indicators", {})
                        ),

                        json.dumps(
                            state_dict.get("instructions", {})
                        ),

                        json.dumps(
                            state_dict.get("trading_tips", {})
                        ),

                        json.dumps(
                            state_dict.get("snapshot", {})
                        ),

                        update_ts
                    ))

                    conn.commit()

                    db_debug(
                        f"save_chart_state layout_id={layout_id}"
                    )

                    return layout_id, grid_no

        except sqlite3.OperationalError as e:

            if "locked" in str(e).lower():

                time.sleep(0.1)

                continue

            raise

    raise Exception("Database locked after retries")

# def load_chart_state(user_id, key, save_time): # need to remove
#     return get_chart_state(user_id, key, save_time)

# update_chart_state_items

def update_chart_state_column_value(user_id, layout_id, grid_no, column_name, updates_item):
    """
    Update a single chart_state column.

    Example:
        update_chart_state_column_value(
            user_id,
            layout_id,
            "lines",
            new_lines
        )
    """
    print("📤📤📤📤📤📤📤📤📤📤📤📤📤📤📤📤📤📤📤📤📤📤📤📤📤📤📤📤📤📤")
    allowed_columns = {
        "symbolKey",
        "token",
        "layout_id",
        "layout_format",
        "rev_pscale",
        "data_source",
        "data_series_from",
        "data_series_to",
        "timeframe",
        "lot_size",
        "simple_lines",
        "trend_lines",
        "action_lines",
        "range_lines",
        "indicators",
        "instructions",
        "trading_tips",
        "snapshot",
    }

    if column_name not in allowed_columns:
        return False

    value = updates_item

    if isinstance(value, (dict, list)):
        value = json.dumps(value)

    update_ts = int(time.time())

    with _db_lock:
        with connect_user_tables() as conn:

            cur = conn.cursor()

            sql = f"""
                UPDATE chart_state
                SET {column_name} = ?,
                    update_ts = ?
                WHERE user_id = ?
                AND layout_id = ?
                AND grid_no=?
            """

            cur.execute(
                sql,
                (
                    value,
                    update_ts,
                    user_id,
                    layout_id,
                    grid_no,
                ),
            )

            conn.commit()

            db_debug("COMMIT update_chart_state_column")
            return cur.rowcount > 0
            

# update_field_in_chart_state
def update_chart_state_by_path(user_id, layout_id, grid_no, update_path, new_value):

    """
    Update a specific value in chart state using dot notation path
    
    Args:
        key: Chart identifier
        layout_id: chart id value
        update_path: Dot notation path to the value (e.g., "action_lines.buy" or "indicators.ema.0.period")
        new_value: New value to set
    
    Returns:
        bool: True if update successful, False otherwise
    Eamples 1:
    update_chart_state_by_path(
        user_id,
        layout_id,
        grid_no,
        "action_lines.buy.price",
        25200
    )

    Eamples 2:
        update_chart_state_by_path(
        user_id,
        layout_id,
        grid_no,
        "range_lines.range_1772791397325.alert",
        True
    )

    Eamples 3:
    update_chart_state_by_path(
        user_id,
        layout_id,
        grid_no,
        "indicators.ema.0.period",
        21
    )

    Eamples 4:
    update_chart_state_by_path(
        user_id,
        layout_id,
        grid_no,
        "timeframe",
        "15m"
    )

    """
    print("✅✅✅✅✅✅✅✅✅✅✅✅✅✅✅✅✅✅✅✅✅✅✅✅✅")

    JSON_FIELDS = {
        "simple_lines",
        "trend_lines",
        "action_lines",
        "range_lines",
        "indicators",
        "instructions",
        "trading_tips",
        "snapshot",
    }

    SIMPLE_FIELDS = {
        "layout_id",
        "symbolKey",
        "token",
        "layout_format",
        "rev_pscale",
        "data_source",
        "data_series_from",
        "data_series_to",
        "timeframe",
        "lot_size",
    }

    PROTECTED_COLUMNS = {
        "layout_id",
        "grid_no",
        "update_ts"
    }

    def _set_nested_value(obj, path_parts, value):
        current = obj

        for part in path_parts[:-1]:

            if isinstance(current, list):
                idx = int(part)

                while idx >= len(current):
                    current.append({})

                current = current[idx]

            else:
                if part not in current:
                    current[part] = {}

                current = current[part]

        last = path_parts[-1]

        if isinstance(current, list):

            idx = int(last)

            while idx >= len(current):
                current.append(None)

            current[idx] = value

        else:
            current[last] = value

    with _db_lock:
        with connect_user_tables() as conn:

            conn.row_factory = sqlite3.Row

            cur = conn.cursor()

            path_parts = update_path.split(".")
            root_field = path_parts[0]

            # -------------------------------------------------
            # PROTECTED FIELDS
            # -------------------------------------------------

            if root_field in PROTECTED_COLUMNS:
                raise ValueError(
                    f"{root_field} cannot be modified"
                )

            update_ts = int(time.time())

            # -------------------------------------------------
            # SIMPLE COLUMN UPDATE
            # -------------------------------------------------

            if root_field in SIMPLE_COLUMNS:

                cur.execute(f"""
                    UPDATE chart_state
                    SET
                        {root_field} = ?,
                        update_ts = ?
                    WHERE user_id = ?
                    AND layout_id = ?
                    AND grid_no = ?
                """, (
                    new_value,
                    update_ts,
                    user_id,
                    layout_id,
                    grid_no
                ))

                conn.commit()

                db_debug(
                    f"update_chart_state_by_path "
                    f"{root_field}"
                )

                return cur.rowcount > 0

            # -------------------------------------------------
            # JSON COLUMN UPDATE
            # -------------------------------------------------

            if root_field not in JSON_COLUMNS:
                raise ValueError(
                    f"Unknown root field: {root_field}"
                )

            cur.execute("""
                SELECT *
                FROM chart_state
                WHERE user_id = ?
                AND layout_id = ?
                AND grid_no = ?
            """, (
                user_id,
                layout_id,
                grid_no
            ))

            row = cur.fetchone()

            if not row:
                return False

            row_dict = dict(row)

            json_data = row_dict.get(root_field)

            if json_data:
                try:
                    json_data = json.loads(json_data)
                except Exception:
                    json_data = {}
            else:
                json_data = {}

            if len(path_parts) == 1:
                json_data = new_value
            else:
                _set_nested_value(
                    json_data,
                    path_parts[1:],
                    new_value
                )

            cur.execute(f"""
                UPDATE chart_state
                SET
                    {root_field} = ?,
                    update_ts = ?
                WHERE user_id = ?
                AND layout_id = ?
                AND grid_no = ?
            """, (
                json.dumps(json_data),
                update_ts,
                user_id,
                layout_id,
                grid_no
            ))

            conn.commit()

            db_debug(
                f"update_chart_state_by_path "
                f"{update_path}"
            )

            return cur.rowcount > 0

# upsert_range_line
def add_item_in_column_of_chart_state(
    user_id,
    layout_id,
    grid_no,
    column_name,
    item_id,
    data_dict
):
    """
    Add / Replace item inside a JSON column.

    Example:

    add_item_in_column_of_chart_state(
        user_id,
        layout_id,
        "range_lines",
        "range_1772791397325",
        {
            "topPrice": 25000,
            "bottomPrice": 24950,
            "alert": False
        }
    )

    Example2:
    add_item_in_column_of_chart_state(
        user_id,
        layout_id,
        "range_lines",
        "range_1772791397325",
        {
            "topPrice":25000,
            "bottomPrice":24950,
            "alert":False,
            "hidden":False,
            "lock":False
        }
    )
    Produces:
    {
      "range_1772791397325": {
        "topPrice":25000,
        "bottomPrice":24950,
        "alert":false,
        "hidden":false,
        "lock":false
      }
    }
    Example3:
        add_item_in_column_of_chart_state(
        user_id,
        layout_id,
        "trend_lines",
        "trend_1772791397325",
        {
            "p1":25000,
            "p2":25100,
            "alert":False
        }
    )
    """

    allowed_json_columns = {
        "simple_lines",
        "trend_lines",
        "action_lines",
        "range_lines",
        "indicators",
        "instructions",
        "trading_tips",
        "snapshot",
    }

    if column_name not in allowed_json_columns:
        raise ValueError(
            f"Invalid JSON column: {column_name}"
        )

    with _db_lock:

        with connect_user_tables() as conn:

            cur = conn.cursor()

            update_ts = int(time.time())

            json_path = f"$.{item_id}"

            query = f"""
                UPDATE chart_state
                SET
                    {column_name} = json_set(
                        COALESCE({column_name}, '{{}}'),
                        ?,
                        json(?)
                    ),
                    update_ts = ?
                WHERE user_id = ?
                AND layout_id = ?
                AND grid_no = ?
            """

            cur.execute(
                query,
                (
                    json_path,
                    json.dumps(data_dict),
                    update_ts,
                    user_id,
                    layout_id,
                    grid_no
                )
            )

            conn.commit()

            db_debug(
                f"add_item_in_column_of_chart_state "
                f"{column_name}.{item_id}"
            )

            return cur.rowcount > 0


# move_chart_to_grid
# switch_or_create_new_layout_id
def reposition_chart_grid(
    user_id,
    layout_id,
    old_grid_no,
    new_grid_no
):
    """
    Reposition chart inside a layout.

    Examples:

        0 -> 5     (empty slot)
        0 -> 3     (swap with existing chart)

    layout_id = layout/session id
    grid_no  = chart slot number
    """

    if old_grid_no == new_grid_no:
        return True

    TEMP_GRID_NO = 999999

    with _db_lock:
        with connect_user_tables() as conn:

            cur = conn.cursor()

            # --------------------------------------------------
            # source chart must exist
            # --------------------------------------------------

            cur.execute("""
                SELECT 1
                FROM chart_state
                WHERE user_id = ?
                AND layout_id = ?
                AND grid_no = ?
            """, (
                user_id,
                layout_id,
                old_grid_no
            ))

            if not cur.fetchone():
                return False

            # --------------------------------------------------
            # destination chart exists?
            # --------------------------------------------------

            cur.execute("""
                SELECT 1
                FROM chart_state
                WHERE user_id = ?
                AND layout_id = ?
                AND grid_no = ?
            """, (
                user_id,
                layout_id,
                new_grid_no
            ))

            destination_exists = cur.fetchone() is not None

            # ==================================================
            # SIMPLE MOVE
            # ==================================================

            if not destination_exists:

                cur.execute("""
                    UPDATE chart_state
                    SET grid_no = ?
                    WHERE user_id = ?
                    AND layout_id = ?
                    AND grid_no = ?
                """, (
                    new_grid_no,
                    user_id,
                    layout_id,
                    old_grid_no
                ))

                _reposition_alert_grid(
                    cur,
                    user_id,
                    layout_id,
                    old_grid_no,
                    new_grid_no
                )

            # ==================================================
            # SWAP
            # ==================================================

            else:

                # ----- chart_state -----

                cur.execute("""
                    UPDATE chart_state
                    SET grid_no = ?
                    WHERE user_id = ?
                    AND layout_id = ?
                    AND grid_no = ?
                """, (
                    TEMP_GRID_NO,
                    user_id,
                    layout_id,
                    old_grid_no
                ))

                cur.execute("""
                    UPDATE chart_state
                    SET grid_no = ?
                    WHERE user_id = ?
                    AND layout_id = ?
                    AND grid_no = ?
                """, (
                    old_grid_no,
                    user_id,
                    layout_id,
                    new_grid_no
                ))

                cur.execute("""
                    UPDATE chart_state
                    SET grid_no = ?
                    WHERE user_id = ?
                    AND layout_id = ?
                    AND grid_no = ?
                """, (
                    new_grid_no,
                    user_id,
                    layout_id,
                    TEMP_GRID_NO
                ))

                # ----- alertData -----

                _reposition_alert_grid(
                    cur,
                    user_id,
                    layout_id,
                    old_grid_no,
                    TEMP_GRID_NO
                )

                _reposition_alert_grid(
                    cur,
                    user_id,
                    layout_id,
                    new_grid_no,
                    old_grid_no
                )

                _reposition_alert_grid(
                    cur,
                    user_id,
                    layout_id,
                    TEMP_GRID_NO,
                    new_grid_no
                )

            conn.commit()

            db_debug(
                f"reposition_chart_grid "
                f"layout_id={layout_id} "
                f"{old_grid_no}->{new_grid_no}"
            )

            return True

# _move_alerts_grid_no
# _shift_alerts_grid_no
def _reposition_alert_grid(
    cur,
    user_id,
    layout_id,
    source_grid_no,
    target_grid_no
):
    """
    Move alerts from one chart slot to another.
    """

    if source_grid_no == target_grid_no:
        return

    cur.execute("""
        UPDATE alertData
        SET grid_no = ?
        WHERE user_id = ?
        AND layout_id = ?
        AND grid_no = ?
    """, (
        target_grid_no,
        user_id,
        layout_id,
        source_grid_no
    ))



# duplicate_layout_to_new_layout_id
def duplicate_layout(
    user_id,
    old_layout_id,
    new_layout_id,
    new_layout_format=None
):
    """
    No need to duplicate alerts as now alerts are haveing new chart id
    Duplicate an entire layout.

    old_layout_id -> existing layout
    new_layout_id -> new duplicated layout

    Copies:
        chart_state
        alertData

    Preserves:
        grid_no
    """

    with _db_lock:
        with connect_user_tables() as conn:

            conn.row_factory = sqlite3.Row
            cur = conn.cursor()

            cur.execute("""
                SELECT *
                FROM chart_state
                WHERE user_id = ?
                AND layout_id = ?
                ORDER BY grid_no
            """, (
                user_id,
                old_layout_id
            ))

            chart_rows = cur.fetchall()

            if not chart_rows:
                return None

            copied_count = 0
            alerts_duplicated = 0

            # ------------------------------------------
            # duplicate chart_state
            # ------------------------------------------

            for row in chart_rows:

                row = dict(row)

                layout_format = (
                    new_layout_format
                    if new_layout_format
                    else row["layout_format"]
                )

                cur.execute("""
                    INSERT INTO chart_state (

                        user_id,
                        layout_id,

                        symbolKey,
                        data_source,
                        token,

                        layout_id,
                        grid_no,

                        layout_format,
                        rev_pscale,

                        data_series_from,
                        data_series_to,

                        timeframe,
                        lot_size,

                        simple_lines,
                        trend_lines,
                        action_lines,
                        range_lines,
                        indicators,

                        instructions,
                        trading_tips,
                        snapshot,

                        update_ts

                    )
                    VALUES (
                        ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
                        ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
                    )
                """, (

                    row["user_id"],
                    row["layout_id"],

                    row["symbolKey"],
                    row["data_source"],
                    row["token"],

                    new_layout_id,
                    row["grid_no"],

                    layout_format,
                    row["rev_pscale"],

                    row["data_series_from"],
                    row["data_series_to"],

                    row["timeframe"],
                    row["lot_size"],

                    row["simple_lines"],
                    row["trend_lines"],
                    row["action_lines"],
                    row["range_lines"],
                    row["indicators"],

                    row["instructions"],
                    row["trading_tips"],
                    row["snapshot"],

                    int(time.time())
                ))

                copied_count += 1

            # ------------------------------------------
            # duplicate alerts
            # ------------------------------------------

            cur.execute("""
                SELECT *
                FROM alertData
                WHERE user_id = ?
                AND layout_id = ?
            """, (
                user_id,
                old_layout_id
            ))

            alert_rows = cur.fetchall()

            for row in alert_rows:

                row = dict(row)

                cur.execute("""
                    INSERT INTO alertData (

                        user_id,
                        symbolKey,
                        token,
                        source,

                        layout_id,
                        grid_no,

                        alert_id,

                        alert_type,
                        aline,

                        condition,
                        value,
                        offset,

                        once,
                        trigger_mode,
                        timeframe,

                        webhook,
                        msg,

                        expires_on,

                        lhs_type,
                        lhs_indicator,
                        lhs_timeframe,

                        rhs_type,
                        rhs_indicator,
                        rhs_timeframe,

                        status

                    )
                    VALUES (
                        ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
                        ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
                        ?, ?, ?
                    )
                """, (

                    row["user_id"],
                    row["symbolKey"],
                    row["token"],
                    row["source"],

                    new_layout_id,
                    row["grid_no"],

                    f"{row['alert_id']}_{new_layout_id}",

                    row["alert_type"],
                    row["aline"],

                    row["condition"],
                    row["value"],
                    row["offset"],

                    row["once"],
                    row["trigger_mode"],
                    row["timeframe"],

                    row["webhook"],
                    row["msg"],

                    row["expires_on"],

                    row["lhs_type"],
                    row["lhs_indicator"],
                    row["lhs_timeframe"],

                    row["rhs_type"],
                    row["rhs_indicator"],
                    row["rhs_timeframe"],

                    row.get("status", "active")
                ))

                alerts_duplicated += 1

            conn.commit()

            return {
                "old_layout_id": old_layout_id,
                "new_layout_id": new_layout_id,
                "charts_copied": copied_count,
                "alerts_duplicated": alerts_duplicated
            }

def copy_chart_slots_between_layouts(
    user_id,
    old_layout_id,
    old_grid_list,
    new_layout_id,
    new_grid_list,
    new_layout_format="1x1"
):
    """
    Copy selected chart slots from one layout
    into another layout.

    Preserves all chart settings and alerts.

    Example:

        old_layout_id = 1001

        old_grid_list = [0, 2]

        new_layout_id = 2001

        new_grid_list = [5, 8]
    """

    if not old_grid_list or not new_grid_list:
        return False

    if len(old_grid_list) != len(new_grid_list):
        return False

    with _db_lock:
        with connect_user_tables() as conn:

            conn.row_factory = sqlite3.Row
            cur = conn.cursor()

            # --------------------------------------
            # load source slots
            # --------------------------------------

            cur.execute("""
                SELECT *
                FROM chart_state
                WHERE user_id = ?
                AND layout_id = ?
            """, (
                user_id,
                old_layout_id
            ))

            rows = cur.fetchall()

            if not rows:
                return False

            source_grid_map = {
                row["grid_no"]: dict(row)
                for row in rows
            }

            # verify requested source slots exist

            for grid_no in old_grid_list:

                if grid_no not in source_grid_map:
                    return False

            copied_charts = 0
            copied_alerts = 0

            # --------------------------------------
            # duplicate chart_state
            # --------------------------------------

            for old_grid_no, new_grid_no in zip(
                old_grid_list,
                new_grid_list
            ):

                row = source_grid_map[old_grid_no]

                cur.execute("""
                    INSERT INTO chart_state (

                        user_id,
                        layout_id,

                        symbolKey,
                        data_source,
                        token,

                        layout_id,
                        grid_no,

                        layout_format,
                        rev_pscale,

                        data_series_from,
                        data_series_to,

                        timeframe,
                        lot_size,

                        simple_lines,
                        simple_lines,
                        action_lines,
                        range_lines,
                        indicators,

                        instructions,
                        trading_tips,
                        snapshot,

                        update_ts

                    )
                    VALUES (
                        ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
                        ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
                    )
                """, (

                    row["user_id"],
                    row["layout_id"],

                    row["symbolKey"],
                    row["data_source"],
                    row["token"],

                    new_layout_id,
                    new_grid_no,

                    new_layout_format,

                    row["rev_pscale"],

                    row["data_series_from"],
                    row["data_series_to"],

                    row["timeframe"],
                    row["lot_size"],

                    row["simple_lines"],
                    row["trend_lines"],
                    row["action_lines"],
                    row["range_lines"],
                    row["indicators"],

                    row["instructions"],
                    row["trading_tips"],
                    row["snapshot"],

                    int(time.time())
                ))

                copied_charts += 1

            # --------------------------------------
            # duplicate alerts
            # --------------------------------------

            grid_mapping = dict(
                zip(old_grid_list, new_grid_list)
            )

            for old_grid_no, new_grid_no in grid_mapping.items():

                cur.execute("""
                    SELECT *
                    FROM alertData
                    WHERE user_id = ?
                    AND layout_id = ?
                    AND grid_no = ?
                """, (
                    user_id,
                    old_layout_id,
                    old_grid_no
                ))

                alerts = cur.fetchall()

                for alert in alerts:

                    alert = dict(alert)

                    cur.execute("""
                        INSERT INTO alertData (

                            user_id,
                            symbolKey,
                            token,
                            source,

                            layout_id,
                            grid_no,

                            alert_id,

                            alert_type,
                            aline,

                            condition,
                            value,
                            offset,

                            once,
                            trigger_mode,
                            timeframe,

                            webhook,
                            msg,

                            expires_on,

                            lhs_type,
                            lhs_indicator,
                            lhs_timeframe,

                            rhs_type,
                            rhs_indicator,
                            rhs_timeframe,

                            status

                        )
                        VALUES (
                            ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
                            ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
                            ?, ?, ?
                        )
                    """, (

                        alert["user_id"],
                        alert["symbolKey"],
                        alert["token"],
                        alert["source"],

                        new_layout_id,
                        new_grid_no,

                        alert["alert_id"],

                        alert["alert_type"],
                        alert["aline"],

                        alert["condition"],
                        alert["value"],
                        alert["offset"],

                        alert["once"],
                        alert["trigger_mode"],
                        alert["timeframe"],

                        alert["webhook"],
                        alert["msg"],

                        alert["expires_on"],

                        alert["lhs_type"],
                        alert["lhs_indicator"],
                        alert["lhs_timeframe"],

                        alert["rhs_type"],
                        alert["rhs_indicator"],
                        alert["rhs_timeframe"],

                        alert.get("status", "active")
                    ))

                    copied_alerts += 1

            conn.commit()

            return {
                "source_layout_id": old_chart_id,
                "target_chart_id": new_chart_id,
                "charts_copied": copied_charts,
                "alerts_copied": copied_alerts
            }

def open_chart_in_new_layout(
    user_id,
    source_layout_id,
    source_grid_no,
    new_layout_id,
    new_grid_no,
    new_layout_format = "1x1"
):
    """
    Open chart slot in a new standalone layout.
    """

    result = copy_chart_slots_between_layouts(
        user_id=user_id,
        old_layout_id=source_layout_id,
        old_grid_list=[source_grid_no],
        new_layout_id=new_layout_id,
        new_grid_list=[new_grid_no],
        new_layout_format=new_layout_format
    )

    if not result:
        return None

    return {
        "layout_id": new_layout_id,
        "layout_format": "1x1",
        "source_layout_id": source_layout_id,
        "source_grid_no": source_grid_no
    }








def deserialize_chart_state(row_dict):

    json_fields = [
        "simple_lines",
        "trend_lines",
        "action_lines",
        "range_lines",
        "indicators",
        "instructions",
        "trading_tips",
        "snapshot"
    ]

    for field in json_fields:
        try:
            row_dict[field] = (
                json.loads(row_dict[field])
                if row_dict.get(field)
                else {}
            )
        except Exception:
            row_dict[field] = {}

    row_dict["lot_size"] = row_dict.get("lot_size") or 1

    row_dict["grid_no"] = int(
        row_dict.get("grid_no", 0)
    )

    return row_dict

# # load_all_keys
# def load_all_chart_states_by_user(user_id):
#     """Load all distinct keys for a specific user"""
#     with _db_lock:
#         with connect_user_tables() as conn:
#             cur = conn.cursor()

#             cur.execute("""
#                 SELECT key, COUNT(*)
#                 FROM chart_state
#                 WHERE user_id=?
#                 GROUP BY key
#                 ORDER BY key
#             """, (user_id,))

#             """
#             Example:
#             [
#                 {"key":"BANKNIFTY","count":4},
#                 {"key":"NIFTY","count":12},
#                 {"key":"RELIANCE","count":2}
#             ]
#             """
#             return [{
#                         "key": row[0],
#                         "count": row[1]
#                     }
#                     for row in cur.fetchall()
#                     ]



# get_layout_chart_ids
# load_all_chart_layouts_by_user
# get_keys_by_chart_id removed because chart_id removed

def get_layout_from_chart_layout_table(user_id, layout_id):
    with _db_lock:
        with connect_user_tables() as conn:

            conn.row_factory = sqlite3.Row
            cur = conn.cursor()

            cur.execute("""
                SELECT
                    layout_id,
                    layout_name,
                    layout_format,
                    is_default,
                    created_ts,
                    update_ts
                FROM chart_layout
                WHERE user_id = ?
                AND layout_id = ?
            """, (user_id, layout_id))

            row = cur.fetchone()

            return dict(row) if row else None

def get_all_layouts_from_chart_layout_table(user_id):
    with _db_lock:
        with connect_user_tables() as conn:

            conn.row_factory = sqlite3.Row
            cur = conn.cursor()

            cur.execute("""
                SELECT
                    layout_id,
                    layout_name,
                    layout_format,
                    is_default,
                    created_ts,
                    update_ts
                FROM chart_layout
                WHERE user_id = ?
                ORDER BY update_ts DESC
            """, (user_id,))

            return [dict(row) for row in cur.fetchall()]

def get_all_layouts_from_chart_state_table(user_id):
    with _db_lock:
        with connect_user_tables() as conn:

            conn.row_factory = sqlite3.Row

            cur = conn.cursor()

            cur.execute("""
                SELECT
                    layout_id,
                    layout_format,
                    COUNT(*) AS chart_count,
                    MAX(update_ts) AS update_ts
                FROM chart_state
                WHERE user_id = ?
                GROUP BY layout_id, layout_format
                ORDER BY update_ts DESC
            """, (user_id,))

            return [
                dict(row)
                for row in cur.fetchall()
            ]


# get_chart_states_by_chart_id
def get_layout_state(user_id, layout_id):
    """
    RETURN VALUE CAN HAVE MULTIPLE CHARTS DATA IN LIST AND
    INSIDE EVERY ITEM IN LIST DICT VALUE IF IN DICT NEED TO CONVERT IN DICTIONARY USING json.loads
    """
    with _db_lock:
        with connect_user_tables() as conn:
            conn.row_factory = sqlite3.Row
            cur = conn.cursor()
            cur.execute("""
                SELECT *
                FROM chart_state
                WHERE user_id = ?
                AND layout_id = ?
                ORDER BY grid_no
            """, (
                user_id,
                layout_id
            ))

            return [
                deserialize_chart_state(dict(row))
                for row in cur.fetchall()
            ]

#get_state_details
# def get_chart_states(user_id, key, save_time=None): deleted because it is key based
"""Get all saved states for a specific key."""
# init_chart_state = initialize_dicts.get_init_chart_state()

def get_chart_slot(user_id, layout_id, grid_no):    
    with _db_lock:
        with connect_user_tables() as conn:

            conn.row_factory = sqlite3.Row

            cur = conn.cursor()

            cur.execute("""
                SELECT *
                FROM chart_state
                WHERE user_id = ?
                AND layout_id = ?
                AND grid_no = ?
            """, (
                user_id,
                layout_id,
                grid_no
            ))

            row = cur.fetchone()

            if not row:
                return None

            return deserialize_chart_state(
                dict(row)
            )


# def get_chart_state(user_id, key, chart_id, grid_no=None):

#     with _db_lock:
#         with connect_user_tables() as conn:

#             conn.row_factory = sqlite3.Row
#             cur = conn.cursor()

#             if grid_no is not None:
#                 cur.execute("""
#                     SELECT *
#                     FROM chart_state
#                     WHERE user_id = ?
#                     AND key = ?
#                     AND chart_id = ?
#                     AND grid_no = ?
#                 """,
#                 (user_id, key, chart_id, int(grid_no)))
#             else:
#                 cur.execute("""
#                     SELECT *
#                     FROM chart_state
#                     WHERE user_id = ?
#                     AND key = ?
#                     AND chart_id = ?
#                 """,
#                 (user_id, key, chart_id))

#             row = cur.fetchone()

#             if not row:
#                 return None
#             return deserialize_chart_state(dict(row))


# get_all_saved_states
# get_all_chart_states_by_symbolKey
def get_chart_slots_by_symbolKey(user_id, symbolKey): 
    """Get all saved states for a specific user and key"""
    with _db_lock:
        with connect_user_tables() as conn:
            conn.row_factory = sqlite3.Row
            cur = conn.cursor()

            cur.execute("""
                SELECT *
                FROM chart_state
                WHERE user_id = ? AND symbolKey = ?
                ORDER BY update_ts DESC
            """, (user_id, symbolKey))

            return [
                deserialize_chart_state(dict(row))
                for row in cur.fetchall()
            ]

def get_symbolKey_counts(user_id):
    with _db_lock:
        with connect_user_tables() as conn:

            conn.row_factory = sqlite3.Row
            cur = conn.cursor()

            cur.execute("""
                SELECT
                    symbolKey,
                    COUNT(*) AS cnt
                FROM chart_state
                WHERE user_id = ?
                GROUP BY symbolKey
                ORDER BY cnt DESC, symbolKey
            """, (user_id,))

            return [
                dict(row)
                for row in cur.fetchall()
            ]

# indicator_exists_in_db
# indicator_exists_in_chart_state
def indicator_exists(user_id, layout_id, grid_no, indicator_id):
    """
    Check if a derived indicator (like ema_50_5) exists in DB indicators JSON
    """

    # Only for derived indicators
    if len(indicator_id.split("_")) < 2 and indicator_id not in ["vwap", "dwvap"]:
        return False

    with _db_lock:
        try:
            with connect_user_tables() as conn:
                cur = conn.cursor()

                cur.execute("""
                    SELECT indicators
                    FROM chart_state
                    WHERE user_id=? AND layout_id = ? AND grid_no = ?
                """, (user_id, layout_id, grid_no))

                row = cur.fetchone()
                if not row:
                    return False

                indicators = json.loads(row[0] or "{}")

                # =====================================================
                # CASE 1: VWAP / DVWAP
                # =====================================================
                if indicator_id in ["vwap", "dvwap"]:
                    return True

                if indicator_id not in indicators:
                    return False

                # =====================================================
                # CASE 2: EMA
                # =====================================================
                elif indicator_id.startswith("ema"):

                    parts = indicator_id.split("_")

                    # ------------------------------
                    # CASE 2A: ema_50 → update list
                    # ------------------------------
                    if len(parts) < 3:
                        try:
                            period = int(parts[1])
                        except:
                            return False

                        ema_list = indicators.get("ema", [])
                        found = False

                        for item in ema_list:
                            if item.get("period") == period:
                                return True
                        return False

                # =====================================================
                # CASE 3: OTHER INDICATORS (future-safe)
                # =====================================================
                else:
                    return indicator_id in indicators

        except Exception:
            return False

# check_state_exists
# check_chart_state_exists
def chart_slot_exists(user_id, layout_id, grid_no):
    """Check if a state exists for given key and chart_id"""
    with _db_lock:
        with connect_user_tables() as conn:

            cur = conn.cursor()

            cur.execute("""
                SELECT 1
                FROM chart_state
                WHERE user_id = ?
                AND layout_id = ?
                AND grid_no = ?
            """, (
                user_id,
                layout_id,
                grid_no
            ))

            return cur.fetchone() is not None




# delete_chart_layout
def delete_layout(user_id, layout_id):

    with _db_lock:
        with connect_user_tables() as conn:

            cur = conn.cursor()

            # alerts first

            cur.execute("""
                SELECT COUNT(*)
                FROM alertData
                WHERE user_id = ?
                AND layout_id = ?
            """, (
                user_id,
                layout_id
            ))

            alert_count = cur.fetchone()[0]

            cur.execute("""
                SELECT COUNT(*)
                FROM chart_state
                WHERE user_id = ?
                AND layout_id = ?
            """, (
                user_id,
                layout_id
            ))

            chart_count = cur.fetchone()[0]

            cur.execute("""
                DELETE FROM chart_layout
                WHERE user_id = ?
                AND layout_id = ?
            """, (
                user_id,
                layout_id
            ))

            conn.commit()

            

            return {
                "alerts_deleted": alert_count,
                "charts_deleted": chart_count
            }

# def delete_chart_state(user_id, key, chart_id):
#     # Before deleting chart state, delete related alertData
#     delete_alerts_by_chart_id(user_id, chart_id)

#     """Delete a specific saved state"""
#     with _db_lock:
#         with connect_user_tables() as conn:
#             cur = conn.cursor()
#             cur.execute("DELETE FROM chart_state WHERE user_id = ? AND key = ? AND chart_id = ?", (user_id, key, chart_id))
            
#             db_debug("COMMIT delete_chart_state")

#             return cur.rowcount > 0


# def delete_chart_state_by_chart_id(user_id, chart_id):
#     with _db_lock:
#         with connect_user_tables() as conn:
#             cur = conn.cursor()
#             cur.execute("""
#                 DELETE FROM chart_state
#                 WHERE user_id = ?
#                 AND chart_id = ?
#             """, (
#                 user_id,
#                 chart_id
#             ))
#             deleted_rows = cur.rowcount
#             conn.commit()
#             return deleted_rows

# delete_key
# delete_chart_state_by_Key
def delete_chart_state_by_symbolKey(user_id, symbolKey):
    with _db_lock:
        with connect_user_tables() as conn:
            cur = conn.cursor()

            cur.execute("""
                SELECT COUNT(*)
                FROM chart_state
                WHERE user_id = ?
                AND symbolKey = ?
            """, (
                user_id,
                symbolKey,
            ))

            count = cur.fetchone()[0]

            return count

# delete_range_line
# delete_item_from_column_of_chart_state
def remove_chart_state_item(user_id, layout_id, grid_no, column_name, item_id):
    """
    Remove an item from a chart_state JSON column.

    Examples:

        range_lines.range_123

        action_lines.buy

        trend_lines.trend_456

        indicators.vwap
    """


    ALLOWED_JSON_COLUMNS = {
        "simple_lines",
        "trend_lines",
        "action_lines",
        "range_lines",
        "indicators",
        "instructions",
        "trading_tips",
        "snapshot"
    }

    if column_name not in ALLOWED_JSON_COLUMNS:
        raise ValueError(
            f"Invalid JSON column: {column_name}"
        )
        return False

    with _db_lock:
        with connect_user_tables() as conn:
            cur = conn.cursor()

            update_ts = int(time.time())
            json_path = f'$.{item_id}'

            query = f"""
                UPDATE chart_state
                SET {column_name} = json_remove(
                        COALESCE({column_name}, '{{}}'),
                        ?
                    ),
                    update_ts = ?
                WHERE user_id = ? AND layout_id = ? AND grid_no = ?
            """

            cur.execute(query, (
                json_path,
                update_ts,
                user_id,
                layout_id,
                grid_no,
            ))

            cur.commit()

            db_debug("COMMIT delete_item_from_column_of_chart_state")

            return cur.rowcount > 0

"""
add_item_in_column_of_chart_state()
remove_chart_json_item()
update_chart_state_by_path()
Together these three functions already give you: CREATE,UPDATE,DELETE

Create a rule for chart_state table:

Layout-level functions
Use:
chart_id

Examples:
get_chart_states_by_chart_id()
delete_chart_layout()
duplicate_layout()

Chart-level functions
Use:
chart_id
grid_no

Examples:
get_chart_state()
update_chart_state()
add_item_in_column()

Search functions
Use:
key
save_time

only for lookup windows and filtering.
"""

def resolve_alert_price(
    user_id,
    layout_id,
    grid_no,
    source,
    offset=0
):
    """
    Resolve a numeric value from chart_state.

    Examples:

        action_lines.buy.price

        range_lines.range_123.topPrice

        indicators.vwap.value

        indicators.dvwap.value

        indicators.ema.0.value

    OR with indicators schema 
    "indicators":{"ema"         :[{"period":20,"timeframe":None, "color":["green","green"],"value":None,"alert":False,"hidden":False},
                                      {"period":50,"timeframe":None, "color":["red","red"],"value":None,"alert":False,"hidden":False}],
                      "vwap"        :{"color":["white","black"],"value":None,"alert":False,"hidden":False},
                      "dvwap"       :{"color":["white","black"],"value":None,"alert":False,"hidden":False}},
    OR
    indicators = {
        "ema": [
            {
                "period":20,
                "timeframe":None,
                "value":123.45
            },
            {
                "period":50,
                "timeframe":None,
                "value":125.78
            }
        ],

        "vwap":{
            "value":124.25
        },

        "dvwap":{
            "value":124.90
        }
    }
    Example 2:
    resolve_alert_price(
        user_id,
        layout_id,
        0,
        "action_lines.buy.price"
    )
    Example 3:
        resolve_alert_price(
        user_id,
        layout_id,
        0,
        "range_lines.range_1772791397325.topPrice"
    )
    Example 4:
    resolve_alert_price(
        user_id,
        layout_id,
        0,
        "indicators.vwap.value"
    )
    Example 5:
    resolve_alert_price(
        user_id,
        layout_id,
        0,
        "indicators.ema.0.value"
    )
    Example 6:
    ema = resolve_alert_price(
        user_id,
        layout_id,
        grid_no,
        "indicators.ema.0.value"
    )

    """

    state = get_chart_slot(
        user_id,
        layout_id,
        grid_no
    )

    if not state:
        return None

    value = state

    try:

        for part in source.split("."):

            if isinstance(value, dict):

                value = value.get(part)

            elif isinstance(value, list):

                value = value[int(part)]

            else:
                return None

            if value is None:
                return None

        return float(value) + float(offset)

    except (
        ValueError,
        TypeError,
        IndexError,
        KeyError
    ):
        return None



# def resolve_dynamic_value(chart_state, expression):

#     if not expression.startswith("$"):
#         return float(expression)

#     path = expression[1:]  # remove $

#     parts = path.split(".")

#     value = chart_state

#     for p in parts:
#         if isinstance(value, dict):
#             value = value.get(p)
#         else:
#             return None

#     return value

# def resolve_expression(chart_state, expr):

#     if not expr.startswith("$"):
#         return float(expr)

#     m = re.match(r"\$(.*?)\s*([+-]?)\s*(\d*\.?\d*)", expr)

#     path = m.group(1)
#     operator = m.group(2)
#     offset = float(m.group(3)) if m.group(3) else 0

#     value = resolve_dynamic_value(chart_state, "$"+path)

#     if operator == "+":
#         value += offset
#     elif operator == "-":
#         value -= offset

#     return value

# add_alertData
def save_alert(alert_data: dict):
    """
    Insert or update alertData row.
    """
    REQUIRED = [
        "user_id",
        "layout_id",
        "grid_no",
        "alert_id"
    ]


    user_id   = alert_data.get("user_id")
    layout_id = alert_data.get("layout_id")
    grid_no   = alert_data.get("grid_no")
    alert_id  = alert_data.get("alert_id")

    if (
        user_id is None
        or layout_id is None
        or grid_no is None
        or not alert_id
    ):
        print(
            f"Missing required fields. "
            f"user_id={user_id} "
            f"layout_id={layout_id} "
            f"grid_no={grid_no} "
            f"alert_id={alert_id}"
        )
        return False

    with _db_lock:
        with connect_user_tables() as conn:

            cur = conn.cursor()

            cur.execute("""
                INSERT INTO alertData (

                    user_id,
                    symbolKey,
                    token,
                    source,

                    layout_id,
                    grid_no,

                    timeframe,

                    alert_id,

                    alert_type,
                    aline,

                    condition,
                    value,
                    offset,

                    once,
                    trigger_mode,

                    webhook,
                    msg,

                    expires_on,

                    lhs_type,
                    lhs_indicator,
                    lhs_timeframe,

                    rhs_type,
                    rhs_indicator,
                    rhs_timeframe

                )
                VALUES (
                    ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
                    ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
                )

                ON CONFLICT(
                    user_id,
                    layout_id,
                    grid_no,
                    alert_id
                )
                DO UPDATE SET

                    symbolKey      = excluded.symbolKey,
                    token          = excluded.token,
                    source         = excluded.source,

                    timeframe      = excluded.timeframe,

                    alert_type     = excluded.alert_type,
                    aline          = excluded.aline,

                    condition      = excluded.condition,
                    value          = excluded.value,
                    offset         = excluded.offset,

                    once           = excluded.once,
                    trigger_mode   = excluded.trigger_mode,

                    webhook        = excluded.webhook,
                    msg            = excluded.msg,

                    expires_on     = excluded.expires_on,

                    lhs_type       = excluded.lhs_type,
                    lhs_indicator  = excluded.lhs_indicator,
                    lhs_timeframe  = excluded.lhs_timeframe,

                    rhs_type       = excluded.rhs_type,
                    rhs_indicator  = excluded.rhs_indicator,
                    rhs_timeframe  = excluded.rhs_timeframe
            """, (

                alert_data.get("user_id"),

                alert_data.get("symbolKey"),
                alert_data.get("token"),
                alert_data.get("source"),

                layout_id,
                int(grid_no),

                alert_data.get("timeframe"),

                alert_id,

                alert_data.get("alert_type"),
                alert_data.get("aline"),

                alert_data.get("condition"),
                alert_data.get("value"),
                alert_data.get("offset", 0),

                int(bool(alert_data.get("once", True))),
                alert_data.get("trigger_mode", "tick"),

                alert_data.get("webhook"),
                alert_data.get("msg", ""),

                alert_data.get("expires_on"),

                alert_data.get("lhs_type"),
                alert_data.get("lhs_indicator"),
                alert_data.get("lhs_timeframe"),

                alert_data.get("rhs_type"),
                alert_data.get("rhs_indicator"),
                alert_data.get("rhs_timeframe")
            ))

            conn.commit()

            db_debug(
                f"save_alert "
                f"{alert_id} "
                f"layout={layout_id} "
                f"grid={grid_no}"
            )

            return True
    # source = alert_data.get("source")
    # msg = f"INDICATOR ALERT {source} ADDED SUCCESSFULLY"
    # return True, msg

# =========================================
# UPDATE PRICE
# =========================================
# BELOW FUNCTION CAN BE IGNORE AND USE save_alert(alert)
# AND THIS WILL UPDATE PRICE WHEN CHECK ON CONFLICT DO UPDATE
# BUT IF FOLLOWING IS DONE REPETEADLY THAN FOLLOWING FUNCTION IS FINE
"""
buy line moved
→ update buy alert

sell line moved
→ update sell alert

range top moved
→ update range alert
"""
def update_alertData_price(user_id, layout_id, grid_no, alert_id, new_price):
    with _db_lock:
        with connect_user_tables() as conn:

            cur = conn.cursor()

            cur.execute("""
                UPDATE alertData
                SET value = ?
                WHERE user_id = ?
                AND layout_id = ?
                AND grid_no = ?
                AND alert_id = ?
            """, (
                new_value,
                user_id,
                layout_id,
                grid_no,
                alert_id
            ))

            conn.commit()
            
            db_debug(
                f"update_alert_value "
                f"{alert_id}"
            )


            return cur.rowcount > 0


# =========================================
# GET ALERT DATA
# =========================================
# get_alertData
"""
Following version supports:
1. get_alerts(user_id)

2. get_alerts(
        user_id,
        layout_id=1001
    )

3. get_alerts(
        user_id,
        layout_id=1001,
        grid_no=5
    )

4. get_alerts(
        user_id,
        layout_id=1001,
        grid_no=5,
        alert_id="action_line_buy"
    )

"""

# def get_all_alerts(user_id):
#     with _db_lock:
#         with connect_user_tables() as conn:
#             conn.row_factory = sqlite3.Row
#             cur = conn.cursor()

#             cur.execute("""
#                 SELECT *
#                 FROM alertData
#                 WHERE user_id = ?
#                 ORDER BY chart_id DESC, alert_id
#             """, (user_id,))

#             return [dict(r) for r in cur.fetchall()]

def get_alerts(
    user_id,
    layout_id=None,
    grid_no=None,
    alert_id=None
):
    """
    Generic alert lookup.

    Examples:

        get_alerts(user_id)

        get_alerts(
            user_id,
            layout_id=1001
        )

        get_alerts(
            user_id,
            layout_id=1001,
            grid_no=5
        )

        get_alerts(
            user_id,
            layout_id=1001,
            grid_no=5,
            alert_id="action_line_buy"
        )
    """


    with _db_lock:
        with connect_user_tables() as conn:

            conn.row_factory = sqlite3.Row

            cur = conn.cursor()

            query = """
                SELECT *
                FROM alertData
                WHERE user_id = ?
            """

            params = [user_id]

            if layout_id is not None:
                query += """
                    AND layout_id = ?
                """
                params.append(layout_id)

            if grid_no is not None:
                query += """
                    AND grid_no = ?
                """
                params.append(int(grid_no))

            if alert_id is not None:
                query += """
                    AND alert_id = ?
                """
                params.append(alert_id)

            query += """
                ORDER BY
                    layout_id,
                    grid_no,
                    alert_id
            """

            cur.execute(query, params)

            rows = [
                dict(row)
                for row in cur.fetchall()
            ]

            return rows

def get_alert(user_id, layout_id, grid_no, alert_id):
    with _db_lock:
        with connect_user_tables() as conn:

            conn.row_factory = sqlite3.Row

            cur = conn.cursor()

            cur.execute("""
                SELECT *
                FROM alertData
                WHERE user_id = ?
                AND layout_id = ?
                AND grid_no = ?
                AND alert_id = ?
            """, (
                user_id,
                layout_id,
                grid_no,
                alert_id
            ))

            row = cur.fetchone()

            return dict(row) if row else None

# Convenience wrappers
def get_alerts_by_layout(user_id, layout_id):
    return get_alerts( user_id=user_id, layout_id=layout_id)

def get_alerts_by_slot(user_id, layout_id, grid_no):
    return get_alerts(user_id=user_id, layout_id=layout_id, grid_no=grid_no)

"""
delete_alerts(user_id)

delete_alerts(
    user_id,
    layout_id=1001
)

delete_alerts(
    user_id,
    layout_id=1001,
    grid_no=5
)

delete_alerts(
    user_id,
    layout_id=1001,
    grid_no=5,
    alert_id="action_line_buy"
)
"""
# def delete_alerts(
#     user_id,
#     layout_id=None,
#     grid_no=None,
#     alert_id=None
# ):
#     """
#     Delete alerts.

#     Examples:

#         # delete all user alerts
#         delete_alerts(user_id)

#         # delete all alerts in a layout
#         delete_alerts(
#             user_id,
#             layout_id=1001
#         )

#         # delete all alerts in a chart slot
#         delete_alerts(
#             user_id,
#             layout_id=1001,
#             grid_no=5
#         )

#         # delete one alert
#         delete_alerts(
#             user_id,
#             layout_id=1001,
#             grid_no=5,
#             alert_id="action_line_buy"
#         )
#     """

#     if (
#         layout_id is None
#         and grid_no is None
#         and alert_id is None
#     ):
#         raise ValueError(
#             "At least one filter must be provided."
#         )
#         return 0

#     with _db_lock:
#         with connect_user_tables() as conn:

#             cur = conn.cursor()

#             query = """
#                 DELETE FROM alertData
#                 WHERE user_id = ?
#             """

#             params = [user_id]

#             if layout_id is not None:
#                 query += """
#                     AND layout_id = ?
#                 """
#                 params.append(layout_id)

#             if grid_no is not None:
#                 query += """
#                     AND grid_no = ?
#                 """
#                 params.append(int(grid_no))

#             if alert_id is not None:
#                 query += """
#                     AND alert_id = ?
#                 """
#                 params.append(alert_id)

#             cur.execute(query, params)

#             deleted_count = cur.rowcount

#             conn.commit()

#             db_debug(
#                 f"delete_alerts "
#                 f"deleted={deleted_count}"
#             )

#             return deleted_count
# # Convenience wrappers
# def delete_layout_alerts(
#     user_id,
#     layout_id
# ):
#     return delete_alerts(
#         user_id=user_id,
#         layout_id=layout_id
#     )

# def delete_slot_alerts(
#     user_id,
#     layout_id,
#     grid_no
# ):
#     return delete_alerts(
#         user_id=user_id,
#         layout_id=layout_id,
#         grid_no=grid_no
#     )

# def delete_alert(
#     user_id,
#     layout_id,
#     grid_no,
#     alert_id
# ):
#     return delete_alerts(
#         user_id=user_id,
#         layout_id=layout_id,
#         grid_no=grid_no,
#         alert_id=alert_id
#     )

# use prams ={} to send attributes
"""
Examples: 
    delete_alerts(
        user_id,
        layout_id=layout_id
    )
    delete_alerts(
        user_id,
        layout_id=layout_id,
        grid_no=grid_no
    )
    delete_alerts(
        user_id,
        layout_id=layout_id,
        grid_no=grid_no,
        alert_id="action_line_buy"
    )
    delete_alerts(
        user_id,
        symbolKey=symbolKey
    )
    delete_alerts(
        user_id,
        token=token
    )
    delete_alerts(
        user_id,
        expires_before=int(time.time())
    )
    delete_alerts(
        user_id,
        delete_all=True
    )
"""
def delete_alerts(
    user_id,
    layout_id=None,
    grid_no=None,
    alert_id=None,
    symbolKey=None,
    token=None,
    expires_before=None,
    delete_all=False
):
    """
    Delete alerts using one or more filters.

    Returns:
        number of rows deleted
    """

    with _db_lock:
        with connect_user_tables() as conn:

            cur = conn.cursor()

            query = """
                DELETE FROM alertData
                WHERE user_id = ?
            """

            params = [user_id]

            if layout_id is not None:
                query += " AND layout_id = ?"
                params.append(layout_id)

            if grid_no is not None:
                query += " AND grid_no = ?"
                params.append(int(grid_no))

            if alert_id is not None:
                query += " AND alert_id = ?"
                params.append(alert_id)

            if symbolKey is not None:
                query += " AND symbolKey = ?"
                params.append(symbolKey)

            if token is not None:
                query += " AND token = ?"
                params.append(token)

            if expires_before is not None:
                query += " AND expires_on <= ?"
                params.append(int(expires_before))

            # --------------------------------------------------
            # SAFETY CHECK
            # --------------------------------------------------

            has_filter = any([
                layout_id is not None,
                grid_no is not None,
                alert_id is not None,
                symbolKey is not None,
                token is not None,
                expires_before is not None,
            ])

            if not has_filter and not delete_all:
                raise ValueError(
                    "Refusing to delete all alerts. "
                    "Use delete_all=True."
                )

            cur.execute(query, params)

            deleted_count = cur.rowcount

            conn.commit()

            db_debug(
                f"delete_alerts "
                f"deleted={deleted_count}"
            )

            return deleted_count

def delete_expired_alerts(user_id):

    return delete_alerts(
        user_id=user_id,
        expires_before=int(time.time())
    )

# get_alerts_by_key_save_time
# def get_alerts_by_key_chart_id(user_id, key, chart_id):
#     with _db_lock:
#         with connect_user_tables() as conn:
#             conn.row_factory = sqlite3.Row
#             cur = conn.cursor()
#             cur.execute("""
#                 SELECT alert_id, aline, source, token, offset,
#                        condition, once, msg,
#                        trigger_mode, timeframe, expires_on
#                 FROM alertData
#                 WHERE user_id=? AND key=? AND chart_id=?
#                 ORDER BY alert_id
#             """, (user_id, key, chart_id))

#             rows = cur.fetchall()
#             return [dict(r) for r in rows]

# get_alerts_by_key_save_time = get_alerts_by_key
# get_alerts_by_chart_id_grid_no
# def get_alerts_by_layout_id_grid_no(user_id, layout_id, grid_no):
#     with _db_lock:
#         with connect_user_tables() as conn:
#             conn.row_factory = sqlite3.Row
#             cur = conn.cursor()
#             cur.execute("""
#                 SELECT alert_id, aline, source, token, offset,
#                        condition, once, msg,
#                        trigger_mode, timeframe, expires_on
#                 FROM alertData
#                 WHERE user_id=? AND layout_id=? AND grid_no=?
#                 ORDER BY alert_id
#             """, (user_id, layout_id, grid_no))

#             rows = cur.fetchall()
#             return [dict(r) for r in rows]


# =========================================
# REMOVE BY ALERT ID in case there is no chart 
# created than chart_id will be when alert was created
# =========================================
# remove_alertData_by_alert_id
# def remove_alertData_by_key_chart_id_alert_id(user_id, key, chart_id, alert_id):
#     with _db_lock:
#         conn = connect_user_tables()
#         cur = conn.cursor()

#         cur.execute(
#             """
#             DELETE FROM alertData
#             WHERE user_id = ? AND key=? AND chart_id=? AND alert_id = ?
#             """,
#             (user_id, key, chart_id, alert_id)
#         )

#         db_debug("COMMIT remove_alertData_by_alert_id")
#         conn.commit()
#         conn.close()


# =========================================
# REMOVE EXPIRES ALERTS
# =========================================
# add delete by symbolKey
# def remove_alertData_by_expires_on(expires_on_value, user_id=None):
#     with _db_lock:
#         conn = connect_user_tables()
#         cur = conn.cursor()

#         if user_id:
#             cur.execute(
#                 """
#                 DELETE FROM alertData
#                 WHERE expires_on = ? AND user_id = ?
#                 """,
#                 (expires_on_value, user_id)
#             )
#         else:
#             cur.execute(
#                 """
#                 DELETE FROM alertData
#                 WHERE expires_on = ?
#                 """,
#                 (expires_on_value,)
#             )

#         db_debug("COMMIT remove_alertData_by_expires_on")
#         conn.commit()
#         conn.close()


# =========================================
# REMOVE BY TOKEN
# =========================================
# def remove_alertData_by_token(user_id, token):
#     with _db_lock:
#         conn = connect_user_tables()
#         cur = conn.cursor()

#         cur.execute(
#             """
#             DELETE FROM alertData
#             WHERE user_id = ? AND token = ?
#             """,
#             (user_id, token)
#         )

#         db_debug("COMMIT remove_alertData_by_token")
#         conn.commit()
#         conn.close()

# # delete_alerts_by_key
# def delete_alerts_by_chart_id(user_id, chart_id):
#     with _db_lock:
#         with connect_user_tables() as conn:
#             cur = conn.cursor()
#             cur.execute("""
#                 DELETE FROM alertData
#                 WHERE user_id = ?
#                 AND chart_id = ?
#             """, (user_id, chart_id))
#             conn.commit()
#             db_debug("COMMIT delete_alerts_by_chart_id")

#             return cur.rowcount


# delete_alerts_by_key_alert_id
# delete_alerts_by_key_save_time_alert_id
# delete_alerts_by_chart_id_grid_no_alert_id
# def delete_alerts_by_chart_id_alert_id(user_id, chart_id, alert_id):
#     with _db_lock:
#         with connect_user_tables() as conn:
#             cur = conn.cursor()
#             cur.execute("""
#                 DELETE FROM alertData
#                 WHERE user_id = ?
#                 AND chart_id = ?
#                 AND alert_id = ?
#             """, (user_id, chart_id, alert_id))
#             conn.commit()

#             db_debug("COMMIT delete_alerts_by_chart_id_alert_id")

#             return cur.rowcount




#-------save lockDict privileges data to db------------------ need to check and remove table and functions
def load_privilege_map(user_id,mode, db_path=DB_PATH):
    user_data = get_user_data(user_id) # get********************************
    mDict = user_data.get("masterDict")
    # print("mDict>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>::::::::::::",user_data)
    if not all([
        mDict,
        user_data.get("currentStateDict_paper"),
        user_data.get("currentStateDict_real"),
        user_data.get("lockDict_paper"),
        user_data.get("lockDict_real"),
    ]):
        messagebox.showwarning("Error", "Missing data for new lockDict Var. Initialize first using db manager Unable to get details")
        return False
    else:
        if mode == "paper":
            lockDict = user_data.get("lockDict_paper")
            stateDict = user_data.get("currentStateDict_paper")
        else:
            lockDict = user_data.get("lockDict_real")
            stateDict = user_data.get("currentStateDict_real")        
        
        master = {}
        # Extract only bool value from masterDict
        # print("mDict::::::::::::",mDict)
        for key,vtuple in mDict.items():
            master[key] = vtuple

        user_lockDict = {}
        for key,value in lockDict.items():
            if key.endswith("_privilege"):
                base_key = key[:-len('_privilege')]
                # print("base_key:::::::::",base_key)
                # print("==================",lockDict[f"use_{base_key}"],lockDict[f"{base_key}_value"])

                active = lockDict[f"use_{base_key}"]
                cvalue = lockDict[f"{base_key}_value"]                
                vtype = "bool" if isinstance(cvalue,bool) else "str"
                privilege = value
                user_lockDict[base_key] = (active,cvalue,vtype,privilege) # (active=>t/f,cvalue,vtype, privilege)

        user_currentState = {}
        for key,value in stateDict.items():
            if key.endswith("_privilege"):
                base_key = key[:-len('_privilege')]
                active = stateDict[f"use_{base_key}"]
                cvalue = stateDict[f"{base_key}_value"]
                vtype = "bool" if isinstance(cvalue,bool) else "str"
                privilege = value
                user_currentState[base_key] = (active,cvalue,vtype,privilege) # (active=>t/f,cvalue,vtype, privilege)
        
        privilege_map ={"master":master,"user_currentState":stateDict,"user_lockDict":user_lockDict}
    return privilege_map

# How OWNER changes privilege (single function)
def set_privilege(setting_key, mode, allowed, reason=""):
    save_setting_privilege(
        setting_key=setting_key,
        mode=mode,
        allowed=allowed,
        updated_by="owner",
        reason=reason
    )

# ------------------------- GENERIC EVENT -------------------------
def log_event(user_id, event_type: str, detail: str, db_path: str = DB_PATH):
    return
    ts = time.time()

    if isinstance(detail, dict):
        detail = json.dumps(detail)

    with _db_lock:
        conn = connect_user_tables()
        conn.execute(
            "INSERT INTO events (user_id, ts, type, detail) VALUES (?, ?, ?, ?)",
            (user_id, ts, event_type, detail)
        )

        db_debug("COMMIT log_event")
        conn.commit()
        conn.close()

def get_events_between(user_id, ts_from, ts_to, db_path: str = DB_PATH):

    with _db_lock:
        conn = connect_user_tables()
        cur = conn.cursor()

        cur.execute("""
            SELECT ts, type, detail
            FROM events
            WHERE user_id = ?
            AND ts BETWEEN ? AND ?
            ORDER BY ts ASC
        """, (user_id, ts_from, ts_to))

        rows = cur.fetchall()
        conn.close()

    return rows

def delete_all_events(user_id, db_path: str = DB_PATH):

    with _db_lock:
        conn = connect_user_tables()
        conn.execute(
            "DELETE FROM events WHERE user_id = ?",
            (user_id,)
        )

        db_debug("COMMIT delete_all_events")
        conn.commit()
        conn.close()
#------------------Events--------------------------------------


#-----------------------------------------dailyRisk--------------------------start
"""
2️⃣ ONE-TIME SNAPSHOT FUNCTION (CALLED ON RESET / STARTUP)
✅ This runs ONCE PER DAY PER MODE
🔑 Why this is correct
DO NOTHING → snapshot never overwritten
restart-safe
initialize_daily_risk
"""
def snapshot_daily_limits(user_id, mode, db_path=DB_PATH):
    print("user_id, mode:::::::::::",user_id, mode)
    db_debug("ENTER snapshot_daily_limits1")
    if mode == "paper":
        table = "currentStateDict_paper"
    else:
        table = "currentStateDict_real"

    with _db_lock:
        conn = connect_user_tables()
        cur = conn.cursor()

        init_dict = initialize_dicts.get_currentStateDict()
        print("init_dict>>>>>>>>",init_dict)
        for key, (value, var_type) in init_dict.items():
            db_debug("BEFORE EXECUTE")
            cur.execute(f"""
                INSERT INTO {table}
                (user_id, key, value_str, var_type, updated_at, updated_by)
                VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP, ?)
                ON CONFLICT(user_id, key) DO UPDATE SET
                    value_str = excluded.value_str,
                    updated_at = CURRENT_TIMESTAMP,
                    updated_by = excluded.updated_by
            """, (user_id, key, value, var_type, "system_init"))
            db_debug("AFTER EXECUTE")
        
        db_debug("BEFORE COMMIT")
        db_debug("COMMIT snapshot_daily_limits")
        conn.commit()
        db_debug("AFTER COMMIT")
        conn.close()
        db_debug("AFTER CLOSE")

"""
3️⃣ RUNTIME UPDATE FUNCTION (CALLED AFTER EACH TRADE)
✅ save and update current state of user
"""
def save_daily_risk_stats(user_id, mode, stats_dict, db_path=DB_PATH):
    if mode == "paper":
        table = "currentStateDict_paper"
    else:
        table = "currentStateDict_real"

    with _db_lock:
        conn = connect_user_tables()
        cur = conn.cursor()

        for key, value in stats_dict.items():
            cur.execute(f"""
                INSERT INTO {table}
                (user_id, key, value_str, var_type, updated_at, updated_by)
                VALUES (?, ?, ?, 'str', CURRENT_TIMESTAMP, ?)
                ON CONFLICT(user_id, key) DO UPDATE SET
                    value_str = excluded.value_str,
                    updated_at = CURRENT_TIMESTAMP,
                    updated_by = excluded.updated_by
            """, (user_id, key, str(value), "system_update"))

        db_debug("COMMIT save_daily_risk_stats")
        conn.commit()
        conn.close()

#-----------------------------------------dailyRisk--------------------------end


#-------------------------END---------------riskRest------------------------
def mark_reset_done(user_id: int, mode: str, reset_type="daily", db_path=DB_PATH):
    """
    Mark risk reset as done for the current trading day (IST)

    Args:
        conn        : DB connection
        user_id     : user id
        mode        : 'paper' or 'real'
        reset_type  : 'daily', 'startup', 'manual', 'forced'
    """



    mode = mode.lower()
    assert mode in ("paper", "real")
    assert reset_type in ("daily", "startup", "manual", "forced")

    # ✅ Always store UTC epoch (correct)
    ts = int(datetime.now(ist).timestamp())
    trade_date = datetime.now(ist).date().isoformat()
    # trade_date = datetime.now(timezone.utc).date().isoformat()
    print("user_id,mode,reset_type,trade_date,ts>>>>>>>>>>>>>>>>::::::::::::::::::::::::",user_id,mode,reset_type,trade_date,ts)
    for attempt in range(5):   # retry 5 times
        try:
            with _db_lock:
                conn = connect_user_tables()
                conn.execute(
                    """
                    INSERT INTO riskReset (user_id, trade_date, mode, reset_type, reset_ts)
                    VALUES (?, ?, ?, ?, ?)
                    ON CONFLICT(user_id, trade_date, mode)
                    DO UPDATE SET
                        reset_type = excluded.reset_type,
                        reset_ts = excluded.reset_ts,
                        updated_at = CURRENT_TIMESTAMP
                    """,
                    (user_id, trade_date, mode, reset_type, ts)
                )

                db_debug("COMMIT mark_reset_done")
                conn.commit()
                conn.close()
        except sqlite3.OperationalError as e:
            if "locked" in str(e):
                time.sleep(0.1)  # wait 100ms
                continue
            else:
                raise
    print("Mark Reset Done**********************")

# instead of using following function following code in app will do same
def has_reset_today(user_id: int, mode: str, trade_date: str, db_path=DB_PATH) -> bool:
    print("user_id: int, mode: str, trade_date:::::::::::::::::",user_id, mode, trade_date)
    mode = mode.lower()
    assert mode in ("paper", "real")

    with _db_lock:
        conn = connect_user_tables()
        cur = conn.cursor()
        cur.execute(
            """
            SELECT 1
            FROM riskReset
            WHERE user_id = ?
              AND trade_date = ?
              AND mode = ?
            """,
            (user_id, trade_date, mode)
        )
        row = cur.fetchone()
        conn.close()
        print("has_reset_today>>>>>>>>>>>",row)
        return bool(row)

def remove_reset_today(user_id: int, mode: str, trade_date: str, db_path=DB_PATH) -> bool:
    mode = mode.lower()
    assert mode in ("paper", "real")

    with _db_lock:
        conn = connect_user_tables()
        cur = conn.cursor()

        cur.execute(
            """
            DELETE FROM riskReset
            WHERE user_id = ?
              AND trade_date = ?
              AND mode = ?
            """,
            (user_id, trade_date, mode)
        )

        deleted = cur.rowcount  # number of rows removed

        db_debug("COMMIT remove_reset_today")
        conn.commit()
        conn.close()

        return deleted > 0

def remove_all_resets_dates_for_mode(user_id: int, mode: str, db_path=DB_PATH) -> int:
    mode = mode.lower()
    assert mode in ("paper", "real")

    with _db_lock:
        conn = connect_user_tables()
        cur = conn.cursor()

        cur.execute(
            """
            DELETE FROM riskReset
            WHERE user_id = ?
              AND mode = ?
            """,
            (user_id, mode)
        )

        deleted = cur.rowcount

        db_debug("COMMIT remove_all_resets_dates_for_mode")
        conn.commit()
        conn.close()

        return deleted


def get_last_reset_date(user_id: int, mode: str, db_path=DB_PATH):
    """
    Returns the most recent daily reset timestamp
    for the given user and mode.
    """
    mode = mode.lower()
    assert mode in ("paper", "real")

    with _db_lock:
        conn = connect_user_tables()
        cur = conn.cursor()
        cur.execute("""
            SELECT reset_ts
            FROM riskReset
            WHERE user_id = ?
              AND mode = ?
              AND reset_type = 'daily'
            ORDER BY reset_ts DESC
            LIMIT 1
        """, (user_id, mode))
        row = cur.fetchone()
        conn.close()

    return float(row[0]) if row else None


def get_last_reset_ts(user_id: int, mode: str, db_path=DB_PATH):
    """
    Returns the most recent daily reset timestamp
    for the given user and mode.
    """
    mode = mode.lower()
    assert mode in ("paper", "real")

    with _db_lock:
        conn = connect_user_tables()
        cur = conn.cursor()
        cur.execute("""
            SELECT reset_ts
            FROM riskReset
            WHERE user_id = ?
              AND mode = ?
              AND reset_type = 'daily'
            ORDER BY reset_ts DESC
            LIMIT 1
        """, (user_id, mode))
        row = cur.fetchone()
        conn.close()

    return float(row[0]) if row else None


def has_open_positions(mode, ltp_map=None):
    mode = mode.lower()
    assert mode in ("paper", "real")
    open_pos = reconstruct_open_positions(mode, ltp_map)
    return len(open_pos) > 0

def startup_position_check(mode="paper", ltp_map=None):
    if not has_open_positions(mode, ltp_map) and not has_any_open_orders(mode):
        mark_reset_done(mode, reset_type="startup")
        log_event("STARTUP_OK", f"{mode} startup: flat, trading allowed")
        return False
    else:
        log_event(
            "STARTUP_BLOCKED",
            f"{mode} startup: open positions/orders exist"
        )
        return True
        # GUI warning only — NO reset

#forced markReset risk
def safe_mark_reset(mode, ltp_map=None):
    if has_open_positions(mode, ltp_map) or has_any_open_orders(mode):
        raise RuntimeError(
            f"Cannot reset {mode}: open positions/orders exist."
        )

    mark_reset_done(mode, reset_type="manual")
    log_event("RESET_MANUAL", f"{mode} manually reset")




#-------------------------END---------------riskRest------------------------



# ------------------------- ORDER LOGGER -------------------------
def log_order_snapshot(user_id, params: Dict[str, Any]):
    """
    Call this on:
    - place_order
    - open
    - filled
    - rejected
    - sl/tg update
    """

    ts = time.time()
    mode = params.get("mode", "paper")
    table = "paper_orders" if mode=="paper" else "real_orders"

    snapshot = json.dumps(params, default=str)

    with _db_lock:
        conn = connect_user_tables()
        conn.execute(f"""
            INSERT INTO {table} (
                user_id,
                type,
                mode,
                placement_mode,
                order_id,
                source,
                created_at,
                created_ts,
                payload,
                risk_message,
                osm,
                broker_res,
                status
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            params.get("user_id"),
            params.get("type", "ORDER"),
            params.get("mode"),
            params.get("placement_mode"),
            params.get("order_id"),
            params.get("source"),
            params.get("created_at"),
            params.get("created_ts"),
            json.dumps(params.get("payload"),{}),
            params.get("risk_message"),
            json.dumps(params.get("osm", {})),
            json.dumps(params.get("broker_res", {})),
            params.get("status", "NEW")
        ))

        db_debug("COMMIT log_order_snapshot")
        conn.commit()
        conn.close()

'''
Terminal states (DONE)
FILLED              → Fully executed (terminal)
CANCELLED           → Cancelled (terminal)
REJECTED            → Rejected by broker (terminal)
ERROR               → Error occurred (terminal)

Non-terminal states (WAITING)
NEW                 → Order created by your app
SENT                → Order sent to broker API
ACK = Acknowledged  → Broker accepted the order
PARTIAL             → Partially executed
'''


def has_any_open_orders(mode: str) -> bool:
    """
    Returns True if there are any open/pending orders
    waiting for completion for the given mode (PAPER / REAL).
    Reset-aware.
    """
    mode = mode.lower()
    assert mode in ("paper", "real")

    pending = get_open_orders(mode)
    return len(pending) > 0

# ------------------------- FINAL TRADE LOGGER -------------------------

def has_any_open_positions(mode, ltp_map=None) -> bool:
    """
    True if ANY open position exists (regardless of trade date).
    """
    open_pos = get_open_positions(mode, ltp_map)
    return bool(open_pos)

def log_final_trade(user_id, params: Dict[str, Any]):
    """
    Call ONLY when trade is EXECUTED / CLOSED
    """
    ts = time.time()
    mode = params.get("mode", "paper")
    table = "paper_trades" if mode == "paper" else "real_trades"

    snapshot = json.dumps(params, default=str)

    with _db_lock:
        conn = connect_user_tables()
        conn.execute(f"""
            INSERT INTO {table} (
                user_id,
                type,
                mode,
                placement_mode,
                order_id,
                source,
                created_at,
                created_ts,
                payload,
                risk_message,
                osm,
                broker_res,
                status
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            params.get("user_id"),
            params.get("type", "ORDER"),
            params.get("mode"),
            params.get("placement_mode"),
            params.get("order_id"),
            params.get("source"),
            params.get("created_at"),
            params.get("created_ts"),
            json.dumps(params.get("payload"),{}),
            params.get("risk_message"),
            json.dumps(params.get("osm", {})),
            json.dumps(params.get("broker_res", {})),
            params.get("status", "NEW")
        ))

        db_debug("COMMIT log_final_trade")
        conn.commit()
        conn.close()


# ------------------------- READ HELPERS -------------------------

def get_last_orders(user_id, mode="paper", limit=50) -> List[Tuple]:
    mode = mode.lower()
    assert mode in ("paper", "real")
    table = "paper_orders" if mode == "paper" else "real_orders"
    with _db_lock:
        conn = connect_user_tables()
        cur = conn.cursor()
        cur.execute(f"""
            SELECT ts, order_id, status, action, tradeSymbol,
                   qty, price, pnl
            FROM {table}
            WHERE user_id = ?
            ORDER BY ts DESC
            LIMIT ?
        """, (user_id,limit,))
        rows = cur.fetchall()
        conn.close()
    return rows


def get_last_trades(usr_id, mode="paper", limit=50) -> List[Tuple]:
    mode = mode.lower()
    assert mode in ("paper", "real")
    table = "paper_trades" if mode == "paper" else "real_trades"
    with _db_lock:
        conn = connect_user_tables()
        cur = conn.cursor()
        cur.execute(f"""
            SELECT ts, order_id, action, tradeSymbol,
                   qty, price, pnl
            FROM {table}
            WHERE user_id = ?
            ORDER BY ts DESC
            LIMIT ?
        """, (user_id, limit,))
        rows = cur.fetchall()
        conn.close()
    return rows


def load_order_snapshot(user_id, order_id: str, mode="paper") -> Dict[str, Any]:
    mode = mode.lower()
    assert mode in ("paper", "real")
    table = "paper_orders" if mode == "paper" else "real_orders"
    with _db_lock:
        conn = connect_user_tables()
        cur = conn.cursor()
        cur.execute(f"""
            SELECT snapshot
            FROM {table}
            WHERE user_id=? AND order_id=?
            ORDER BY ts DESC
            LIMIT 1
        """, (user_id,order_id,))
        row = cur.fetchone()
        conn.close()

    return json.loads(row[0]) if row else {}


def load_last_n_snapshots(table_name, n=50):
    conn = sqlite3.connect(DB_PATH)
    cur = conn.cursor()
    cur.execute(f"""
        SELECT ts, snapshot
        FROM {table_name}
        ORDER BY ts DESC
        LIMIT ?
    """, (n,))

    rows = cur.fetchall()
    conn.close()

    return [(ts, json.loads(snapshot)) for ts, snapshot in rows]


def get_today_pnl(user_id, mode: str, db_path: str = DB_PATH) -> float:
    """
    Returns REALIZED PnL since the last reset for the given mode.
    If no reset exists, falls back to UTC midnight.
    """
    mode = mode.lower()
    assert mode in ("paper", "real")
    table = "paper_trades" if mode == "paper" else "real_trades"

    # 🔑 Get reset anchor
    reset_ts = get_last_reset_ts(user_id,mode)

    # Fallback: UTC midnight
    if reset_ts is None:
        IST = timezone(timedelta(hours=5, minutes=30))
        reset_ts = (
            datetime.now(IST)
            .replace(hour=0, minute=0, second=0, microsecond=0)
            .timestamp()
        )
        
    with _db_lock:
        conn = connect_user_tables()
        cur = conn.cursor()
        cur.execute(
            f"""
            SELECT COALESCE(SUM(pnl), 0)
            FROM {table}
            WHERE ts >= ? AND user_id = ?
            """,
            (reset_ts, user_id)
        )
        val = cur.fetchone()[0]
        conn.close()

    return float(val or 0.0)

def get_last_paperTrades(user_id, limit: int = 50, db_path: str = DB_PATH) -> List[Tuple]:
    with _db_lock:
        conn = connect_user_tables()
        cur = conn.cursor()
        cur.execute("SELECT id, ts, tradeSymbol, action, qty, price, pnl FROM paper_trades ORDER BY ts WHERE user_id = ? DESC LIMIT ?", (user_id, limit,))
        rows = cur.fetchall()
        conn.close()
    return rows

def get_last_realTrades(limit: int = 50, db_path: str = DB_PATH) -> List[Tuple]:
    with _db_lock:
        conn = connect_user_tables()
        cur = conn.cursor()
        cur.execute("SELECT id, ts, tradeSymbol, action, qty, price, pnl FROM real_trades ORDER BY ts DESC LIMIT ?", (limit,))
        rows = cur.fetchall()
        conn.close()
    return rows


def reconstruct_open_positions(user_id, mode="paper", ltp_map=None):
    """
    ltp_map = { tradeSymbol: latest_ltp }
    3️⃣ OPEN POSITIONS (NETTED, REAL-TIME)
    Reconstruct OPEN positions from TRADES only.
    🔑 RULES

    BUY → +qty
    SELL → −qty
    Avg price recalculated only on entry trades

    Reconstruct open positions from TRADES only.
    Supports:
    - Long first
    - Short first
    - Partial cover
    - Reversal (short → long, long → short)

    IF last_reset_ts exists:
        WHERE ts >= last_reset_ts
    ELSE:
        no WHERE clause (use full history)

    """
    mode = mode.lower()
    # print("ffffffff:::::::::::::::::")
    assert mode in ("paper", "real")
    # print("Ee:::::::::::::::::::::::")
    table = "paper_trades" if mode == "paper" else "real_trades"

    # 🔑 Get reset anchor (may be None)
    reset_ts = get_last_reset_ts(user_id,mode)
    # print("nnnn::::::::::::::::::::")
    query = f""" SELECT tradeSymbol, action, qty, price FROM {table} """
    params = []

    # Add WHERE conditions dynamically
    conditions = []

    if user_id is not None:
        conditions.append("user_id = ?")
        params.append(user_id)

    if reset_ts is not None:
        conditions.append("ts >= ?")
        params.append(reset_ts)

    if conditions:
        query += " WHERE " + " AND ".join(conditions)

    query += " ORDER BY ts ASC"

    with _db_lock:
        conn = connect_user_tables()
        cur = conn.cursor()
        cur.execute(query, params)
        trades = cur.fetchall()
        conn.close()

    positions = {}
    # print("trades::::::::::",trades)

    for tradeSymbol, action, qty, price in trades:
        qty = int(qty)
        price = float(price)

        pos = positions.setdefault(tradeSymbol, {
            "tradeSymbol": tradeSymbol,
            "net_qty": 0,          # can be negative
            "avg_price": 0.0,      # avg entry price
            "realized_pnl": 0.0,
            "unrealized_pnl": 0.0,
            "total_pnl": 0.0
        })

        # ---------- BUY ----------
        if action.lower() == "buy":
            # covering short
            if pos["net_qty"] < 0:
                cover_qty = min(qty, abs(pos["net_qty"]))
                pos["realized_pnl"] += (pos["avg_price"] - price) * cover_qty
                pos["net_qty"] += cover_qty
                qty -= cover_qty

            # opening/increasing long
            if qty > 0:
                total_cost = pos["avg_price"] * pos["net_qty"]
                total_cost += price * qty
                pos["net_qty"] += qty
                pos["avg_price"] = total_cost / pos["net_qty"]

        # ---------- SELL ----------
        elif action.lower() == "sell":
            # closing long
            if pos["net_qty"] > 0:
                exit_qty = min(qty, pos["net_qty"])
                pos["realized_pnl"] += (price - pos["avg_price"]) * exit_qty
                pos["net_qty"] -= exit_qty
                qty -= exit_qty

            # opening/increasing short
            if qty > 0:
                total_proceeds = pos["avg_price"] * abs(pos["net_qty"])
                total_proceeds += price * qty
                pos["net_qty"] -= qty
                pos["avg_price"] = total_proceeds / abs(pos["net_qty"])

    # ---------- Unrealized PnL ----------
    # print("tyyyyyyyyy:::::::::",trades)
    for sym, pos in positions.items():
        ltp = ltp_map.get(sym) if ltp_map else None
        if ltp is not None and pos["net_qty"] != 0:
            if pos["net_qty"] > 0:
                pos["unrealized_pnl"] = (ltp - pos["avg_price"]) * pos["net_qty"]
            else:
                pos["unrealized_pnl"] = (pos["avg_price"] - ltp) * abs(pos["net_qty"])

        pos["total_pnl"] = pos["realized_pnl"] + pos["unrealized_pnl"]

    # return only open positions
    # print("tcccccccc:::::::::",trades)
    return {k: v for k, v in positions.items() if v["net_qty"] != 0}


def reconstruct_realized_pnl(user_id, mode="paper"):
    """
    Reconstruct REALIZED PnL from trades only.
    Handles:
    - long first
    - short first
    - partial exits
    - reversals
    Reset-anchor aware.
    """
    mode = mode.lower()
    assert mode in ("paper", "real")
    table = "paper_trades" if mode == "paper" else "real_trades"
    reset_ts = get_last_reset_ts(user_id,mode)

    query = f""" SELECT tradeSymbol, action, qty, price FROM {table} """
    params = []

    # Add WHERE conditions dynamically
    conditions = []

    if user_id is not None:
        conditions.append("user_id = ?")
        params.append(user_id)


    if reset_ts is not None:
        query += " WHERE ts >= ?"
        params.append(reset_ts)

    if conditions:
        query += " WHERE " + " AND ".join(conditions)

    query += " ORDER BY ts ASC"

    with _db_lock:
        conn = connect_user_tables()
        cur = conn.cursor()
        cur.execute(query, params)
        rows = cur.fetchall()
        conn.close()

    realized = defaultdict(float)
    net_qty = defaultdict(int)
    avg_price = {}

    for tradeSymbol, action, qty, price in rows:
        qty = int(qty)
        price = float(price)
        action = action.lower()

        # ---------- BUY ----------
        if action == "buy":
            # covering short
            if net_qty[tradeSymbol] < 0:
                cover_qty = min(qty, abs(net_qty[tradeSymbol]))
                realized[tradeSymbol] += (
                    avg_price[tradeSymbol] - price
                ) * cover_qty
                net_qty[tradeSymbol] += cover_qty
                qty -= cover_qty

            # opening/increasing long
            if qty > 0:
                total_cost = avg_price.get(tradeSymbol, 0.0) * net_qty[tradeSymbol]
                total_cost += price * qty
                net_qty[tradeSymbol] += qty
                avg_price[tradeSymbol] = total_cost / net_qty[tradeSymbol]

        # ---------- SELL ----------
        elif action == "sell":
            # closing long
            if net_qty[tradeSymbol] > 0:
                exit_qty = min(qty, net_qty[tradeSymbol])
                realized[tradeSymbol] += (
                    price - avg_price[tradeSymbol]
                ) * exit_qty
                net_qty[tradeSymbol] -= exit_qty
                qty -= exit_qty

            # opening/increasing short
            if qty > 0:
                total_proceeds = avg_price.get(tradeSymbol, 0.0) * abs(net_qty[tradeSymbol])
                total_proceeds += price * qty
                net_qty[tradeSymbol] -= qty
                avg_price[tradeSymbol] = total_proceeds / abs(net_qty[tradeSymbol])

    return dict(realized)


def reconstruct_account_state(mode="paper", ltp_map=None):
    """
    MASTER FUNCTION (WHAT UI / ENGINE SHOULD CALL)
    """

    return {
        "open_orders": get_open_orders(mode),
        "open_positions": reconstruct_open_positions(mode, ltp_map),
        "realized_pnl": reconstruct_realized_pnl(mode)
    }


"""---------------------------------------
To compute following below four func are imp:
1.total_trades  2.winning_trades  3.losing_trades  4.consecutive_losses
"""
def get_utc_day_range(trade_date: date):
    """
    Returns (start_ts, end_ts) for a given date in UTC.
    """

    IST = timezone(timedelta(hours=5, minutes=30))
    # start = datetime.combine(trade_date, datetime.min.time(), tzinfo=timezone.utc)
    start = datetime.combine(trade_date, datetime.min.time(), tzinfo=IST)
    end = start + timedelta(days=1)
    return start.timestamp(), end.timestamp()

#-----Number of executed trades (rows in trades table)-----------------
def get_total_trades(user_id, trade_date, mode="paper", db_path=DB_PATH) -> int:
    table = "paper_trades" if mode.upper() == "PAPER" else "real_trades"
    start_ts, end_ts = get_utc_day_range(trade_date)

    with _db_lock:
        conn = connect_user_tables()
        cur = conn.cursor()
        cur.execute(f"""
            SELECT COUNT(*)
            FROM {table}
            WHERE user_id = ? AND ts >= ? AND ts < ?
        """, (user_id, start_ts, end_ts))
        count = cur.fetchone()[0]
        conn.close()

    return int(count)

#---------------Trades where pnl > 0-------------------------------------
def get_winning_trades(user_id, trade_date, mode="paper", db_path=DB_PATH) -> int:
    table = "paper_trades" if mode.upper() == "PAPER" else "real_trades"
    start_ts, end_ts = get_utc_day_range(trade_date)

    with _db_lock:
        conn = connect_user_tables()
        cur = conn.cursor()
        cur.execute(f"""
            SELECT COUNT(*)
            FROM {table}
            WHERE user_id = ? AND ts >= ? AND ts < ?
              AND pnl > 0
        """, (user_id, start_ts, end_ts))
        count = cur.fetchone()[0]
        conn.close()
    return int(count)

#-----------Trades where pnl < 0------------------------
def get_losing_trades(user_id, trade_date, mode="paper", db_path=DB_PATH) -> int:
    table = "paper_trades" if mode.upper() == "PAPER" else "real_trades"
    start_ts, end_ts = get_utc_day_range(trade_date)

    with _db_lock:
        conn = connect_user_tables()
        cur = conn.cursor()
        cur.execute(f"""
            SELECT COUNT(*)
            FROM {table}
            WHERE user_id = ? AND ts >= ? AND ts < ?
              AND pnl < 0
        """, (user_id, start_ts, end_ts))
        count = cur.fetchone()[0]
        conn.close()

    return int(count)

#------Number of continuous losing trades at the END of the day----------
#------Stops counting when a winning trade is found.------------------
def get_consecutive_losses(user_id, trade_date, mode="paper", db_path=DB_PATH) -> int:
    table = "paper_trades" if mode.upper() == "PAPER" else "real_trades"
    start_ts, end_ts = get_utc_day_range(trade_date)

    with _db_lock:
        conn = connect_user_tables()
        cur = conn.cursor()
        cur.execute(f"""
            SELECT pnl
            FROM {table}
            WHERE user_id = ? AND ts >= ? AND ts < ?
            ORDER BY ts DESC
        """, (user_id, start_ts, end_ts))
        rows = cur.fetchall()
        conn.close()

    streak = 0
    for (pnl,) in rows:
        if pnl < 0:
            streak += 1
        else:
            break
    return streak





"""
🔄 BULK SYNC (FROM BROKER OR RECONSTRUCT)

Use this after:

Breeze get_portfolio_positions()

reconstruct_open_positions()
"""
def sync_positions_from_dict(positions: dict, mode: str):
    """
    positions = {
        tradeSymbol: {
            right, strike_price, expiry,
            qty, avg_price, ltp, pnl, exchange
        }
    }
    """
    mode = mode.lower()
    assert mode in ("paper", "real")
    table = "paper_positions" if mode == "paper" else "real_positions"
    ts = time.time()

    with _db_lock:
        conn = connect_user_tables()

        # Clear existing rows first
        conn.execute(f"DELETE FROM {table}")

        for token, p in positions.items():
            conn.execute(f"""
                INSERT INTO {table} (
                    tradeSymbol,
                    right,
                    strike_price,
                    expiry,
                    qty,
                    avg_price,
                    ltp,
                    exchange_code,
                    product_type,
                    pnl,
                    last_update_ts
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?,?)
            """, (
                p["tradeSymbol"],
                p["right"],
                float(p["strike_price"]),
                p["expiry"],
                int(p["qty"]),
                float(p["avg_price"]),
                float(p.get("ltp", 0.0)),
                p.get("exchange_code", "NFO"),
                p.get("product_type", "Options"),
                float(p.get("pnl", 0.0)),
                ts
            ))

        db_debug("COMMIT sync_positions_from_dict")
        conn.commit()
        conn.close()


def generate_option_key(symbol: str, expiry: str, right: str) -> str:
    """Generate option key from components"""
    # Format: option|SYMBOL|YYYY-MM-DD|TYPE|strike_price
    expiry_date = normalize_expiry(expiry)
    return f"options|{symbol}|{expiry_date}|{right}"

def normalize_expiry(expiry: str) -> str:
    """Normalize expiry to YYYY-MM-DD format for option_key"""
    try:
        # Try different date formats
        date_formats = [
            '%d-%b-%Y',    # 28-Aug-2025
            '%d/%m/%Y',    # 28/08/2025
            '%Y-%m-%d',    # 2025-08-28
            '%d%m%Y',      # 28082025
            '%b %d, %Y',   # Aug 28, 2025
            '%d %b %Y',    # 28 Aug 2025
        ]
        
        for date_format in date_formats:
            try:
                dt = datetime.strptime(expiry, date_format)
                return dt.strftime('%Y-%m-%d')
            except ValueError:
                continue
        
        # If parsing fails, try to extract date parts
        import re
        date_pattern = r'(\d{1,2})[-/](\w{3})[-/](\d{4})'
        match = re.search(date_pattern, expiry, re.IGNORECASE)
        if match:
            day, month, year = match.groups()
            month_map = {
                'jan': '01', 'feb': '02', 'mar': '03', 'apr': '04',
                'may': '05', 'jun': '06', 'jul': '07', 'aug': '08',
                'sep': '09', 'oct': '10', 'nov': '11', 'dec': '12'
            }
            month_num = month_map.get(month.lower()[:3], '01')
            return f"{year}-{month_num}-{day.zfill(2)}"
        
        return expiry  # Return as-is if all parsing fails
    except Exception:
        return expiry


def save_universal_option_data(option: UniversalOptionData,recorded_at_str:str):
    """Save universal option data to database"""
    with _db_lock:
        with connect_user_tables() as conn:
            cur = conn.cursor()
            
            cur.execute("""
                INSERT OR REPLACE INTO universal_options_data (
                    symbol, expiry, strike_price, right,
                    recorded_at, data_timestamp,
                    ltp, open, high, low, close,
                    bid_price, bid_qty, ask_price, ask_qty,
                    total_bid_qty, total_ask_qty,
                    volume, open_interest, change_oi,
                    delta, gamma, theta, vega, iv,
                    spot_price, broker, exchange, product, raw_data_json
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """, (
                option.symbol,
                option.expiry,
                option.strike_price,
                option.right,
                recorded_at_str,
                option.timestamp,
                option.ltp,
                option.open,
                option.high,
                option.low,
                option.close,
                option.bid_price,
                option.bid_qty,
                option.ask_price,
                option.ask_qty,
                option.total_bid_qty,
                option.total_ask_qty,
                option.volume,
                option.open_interest,
                option.change_oi,
                option.delta,
                option.gamma,
                option.theta,
                option.vega,
                option.iv,
                option.spot_price,
                option.broker,
                option.exchange,
                option.product,
                json.dumps(option.raw_data) if option.raw_data else None
            ))
            
            db_debug("COMMIT save_universal_option_data")


def save_broker_option_data(broker_data: List[Dict], broker_name: str, symbol: str):
    """Convert and save broker data to universal format"""
    # print("broker_data>>>>>>>>>>>>>>>>>>>>>>>>",broker_data)
    converter = OptionDataConverter("icici")
    universal_options_data = converter.convert_batch(broker_data, broker_name)
    # print("universal_options_data:::",universal_options_data)
    
    recorded_at_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    for option in universal_options_data:
        # Ensure symbol is set
        if not option.symbol or option.symbol == "":
            option.symbol = symbol
        save_universal_option_data(option,recorded_at_str)

def get_last_saved_call_put_data(symbol: str, expiry: str):
    """
    Get last saved call and put data for a symbol and expiry
    
    Args:
        symbol: Symbol name (e.g., 'NIFTY')
        expiry: Expiry date in 'YYYY-MM-DD' format or any format that can be normalized
    
    Returns:
        Dictionary with format:
        {
            "recorded_at": "YYYY-MM-DD",  # Latest timestamp between call and put
            "data_timestamp": "YYYY-MM-DD",  # Latest data timestamp
            "call": [list of call option data],
            "put": [list of put option data]
        }
    """
    # Normalize expiry to ensure proper format
    norm_expiry = normalize_expiry(expiry)
    
    with _db_lock:
        with connect_user_tables() as conn:
            conn.row_factory = sqlite3.Row
            
            # Get the latest recorded_at for CALLS and PUTS separately
            query_latest = """
                SELECT 
                    right,
                    MAX(recorded_at) as latest_recorded_at
                FROM universal_options_data 
                WHERE symbol = ? AND expiry = ?
                GROUP BY right
            """
            
            cursor = conn.execute(query_latest, (symbol, norm_expiry))
            latest_times = cursor.fetchall()
            
            # Create dictionary of latest times for each option type
            latest_times_dict = {row['right']: datetime.strptime(row['latest_recorded_at'],"%Y-%m-%d %H:%M:%S") for row in latest_times}
            
            # Determine overall latest recorded_at (for the response)
            all_times = [time for time in latest_times_dict.values() if time]
            if not all_times:
                return {
                    "recorded_at": "",
                    "data_timestamp": "",
                    "call": [],
                    "put": []
                }
            
            # Get the most recent timestamp among both
            overall_latest_time = max(all_times)
            recorded_at_str = overall_latest_time.strftime('%Y-%m-%d %H:%M:%S')
            
            # Get call data using call's latest timestamp (if available)
            call_data = []
            if 'CE' in latest_times_dict and latest_times_dict['CE']:
                query_call = """
                    SELECT strike_price, ltp, open, high, low, close, previous_close,
                           bid_price, bid_qty, ask_price, ask_qty,
                           total_bid_qty, total_ask_qty,
                           volume, open_interest, change_oi,
                           spot_price, mid_price, spread, moneyness
                    FROM universal_options_data 
                    WHERE symbol = ? AND expiry = ? 
                          AND right = 'CE'
                          AND recorded_at = ?
                    ORDER BY strike_price
                """
                cursor = conn.execute(query_call, (symbol, norm_expiry, latest_times_dict['CE']))
                call_data = [dict(row) for row in cursor.fetchall()]
            
            # Get put data using put's latest timestamp (if available)
            put_data = []
            if 'PE' in latest_times_dict and latest_times_dict['PE']:
                query_put = """
                    SELECT strike_price, ltp, open, high, low, close, previous_close,
                           bid_price, bid_qty, ask_price, ask_qty,
                           total_bid_qty, total_ask_qty,
                           volume, open_interest, change_oi,
                           spot_price, mid_price, spread, moneyness
                    FROM universal_options_data 
                    WHERE symbol = ? AND expiry = ? 
                          AND right = 'PE'
                          AND recorded_at = ?
                    ORDER BY strike_price
                """
                cursor = conn.execute(query_put, (symbol, norm_expiry, latest_times_dict['PE']))
                put_data = [dict(row) for row in cursor.fetchall()]
            
            # Get the latest data_timestamp from both calls and puts
            data_timestamps = []
            
            if call_data:
                # Get data_timestamp from calls
                query_call_ts = """
                    SELECT data_timestamp 
                    FROM universal_options_data 
                    WHERE symbol = ? AND expiry = ? 
                          AND right = 'CE'
                          AND recorded_at = ?
                    LIMIT 1
                """
                cursor = conn.execute(query_call_ts, (symbol, norm_expiry, latest_times_dict.get('CE', '')))
                ts_result = cursor.fetchone()
                if ts_result and ts_result['data_timestamp']:
                    data_timestamps.append(ts_result['data_timestamp'])
            
            if put_data:
                # Get data_timestamp from puts
                query_put_ts = """
                    SELECT data_timestamp 
                    FROM universal_options_data 
                    WHERE symbol = ? AND expiry = ? 
                          AND right = 'PE'
                          AND recorded_at = ?
                    LIMIT 1
                """
                cursor = conn.execute(query_put_ts, (symbol, norm_expiry, latest_times_dict.get('PE', '')))
                ts_result = cursor.fetchone()
                if ts_result and ts_result['data_timestamp']:
                    data_timestamps.append(ts_result['data_timestamp'])
            
            # Use the latest data_timestamp
            data_timestamp_str = ""
            if data_timestamps:
                data_timestamps = ensure_datetime_list(data_timestamps)
                print("data_timestamps:::::::",data_timestamps)
                latest_data_ts = max(data_timestamps)
                data_timestamp_str = latest_data_ts.strftime('%Y-%m-%d')
            
            return {
                "recorded_at": recorded_at_str,
                "data_timestamp": data_timestamp_str,
                "call": call_data,
                "put": put_data
            }

def ensure_datetime_list(value_list):
    if isinstance(value_list[0], datetime):
        return value_list
    if isinstance(value_list[0], str):
        pass

    # Supported datetime formats
    formats = [
        "%d-%b-%Y %H:%M:%S",   # 27-May-2026 09:22:45
        "%Y-%m-%d %H:%M:%S",   # 2026-05-27 09:22:45
        "%Y-%m-%dT%H:%M:%S",   # ISO without timezone
        "%Y-%m-%d",            # Date only
    ]

    for fmt in formats:
        try:
            datetime.strptime(value_list[0], fmt)
            break
        except ValueError:
            pass
    value_list = list(map(lambda x: datetime.strptime(x,fmt), value_list))
    return value_list

def get_option_chain(symbol: str, expiry: str):
    """Get option chain in universal format"""
    expiry = normalize_expiry(expiry)
    with _db_lock:
        with connect_user_tables() as conn:
            conn.row_factory = sqlite3.Row
            
            if expiry:
                query = """
                    SELECT * FROM universal_options_data 
                    WHERE symbol = ? AND expiry = ? 
                    ORDER BY strike_price, right
                """
                cur = conn.execute(query, (symbol, expiry))
            else:
                # Get latest data
                query = """
                    WITH latest_data AS (
                        SELECT MAX(recorded_at) as latest_time 
                        FROM universal_options_data 
                        WHERE symbol = ? AND expiry = ?
                    )
                    SELECT u.* FROM universal_options_data u
                    JOIN latest_data l ON u.recorded_at = l.latest_time
                    WHERE u.symbol = ? AND u.expiry = ?
                    ORDER BY u.strike_price, u.right
                """
                cur = conn.execute(query, (symbol, expiry, symbol, expiry))
            
            return [dict(row) for row in cur.fetchall()]

def get_admin_login(adminname):
    msg = None
    with connect_user_tables() as conn:
        cur = conn.cursor()
        cur.execute("SELECT name FROM sqlite_master WHERE type='table'")
        tables = cur.fetchall()
        table_found = False
        login_data_found = False
        if len(tables)>0:
            for t in tables:
                print(t)
                if "lockDictAdmin" in t:
                    table_found = True
                    cur.execute("SELECT id, adminname, password_hash, role FROM lockDictAdmin WHERE adminname=?", (adminname,))
                    row = cur.fetchone()
                    if row is None:
                        msg = "No Admin user data found"
                        break
                    else:
                        # admin_id, adminname, stored_hash, role = row
                        login_data_found = True

            if table_found and login_data_found:
                return row
            elif not table_found:
                msg = "2. Admin table not found"
            else:
                msg = " Admin table not found"
        else:
            msg = "Zero table found in db"
    return msg

"""

# =====================================================
# OWNER / SYSTEM CONTROL FLAGS (NOT RISK RULES)
# =====================================================
"adminFixLocks": tk.BooleanVar(value=False),      # owner hard lock
"fixLocks": tk.BooleanVar(value=False),           # owner soft lock "Once Selected will","Fix Locks for","thoughout the day."
"tfAlert": tk.BooleanVar(value=True),             # candle close beep
"urlInNewTab":tk.BooleanVar(value=True),
"paperTrade":tk.BooleanVar(value=False),

# =================================================================
# Hard lock terminal once done cannot be undone for rest of the day
# ==================================================================
"lockTerminal_paper_privilege": True,
"lockTerminal_real_privilege": True,
"use_lockTerminal": tk.BooleanVar(value=False),       # trading enabled / disabled lockTerminal
"lockTerminal_value": tk.BooleanVar(value=False),       # trading enabled / disabled

# =====================================================
# Switchable when admin allowed
# =====================================================
"riskContrl_paper_privilege": True,
"riskContrl_real_privilege": True,
"use_risk_control": tk.BooleanVar(value=True),
"risk_control_value": tk.BooleanVar(value=False),         # risk window open/close

# =====================================================
# CAPITAL RULES (LIMITS)
# =====================================================
"capital_allocated_paper_privilege": True,
"capital_allocated_real_privilege": True,
"use_capital_allocated": tk.BooleanVar(value=True),
"capital_allocated_value": tk.StringVar(value="100000"),

"max_capital_per_trade_paper_privilege": True,
"max_capital_per_trade_real_privilege": True,
"use_max_capital_per_trade": tk.BooleanVar(value=True),
"max_capital_per_trade_value": tk.StringVar(value="10000"),

# =====================================================
# Entry Guards
# =====================================================
"stoploss_mandatory_paper_privilege": True,
"stoploss_mandatory_real_privilege": True,
"use_stoploss_mandatory": tk.BooleanVar(value=True),
"stoploss_mandatory_value": tk.BooleanVar(value=False),


"block_buy_entry_paper_privilege": True,
"block_buy_entry_real_privilege": True,
"use_block_buy_entry": tk.BooleanVar(value=True),
"block_buy_entry_value": tk.BooleanVar(value=False),


# =====================================================
# LOSS / RISK RULES — AMOUNT BASED
# =====================================================
"max_daily_loss_amount_paper_privilege": True,
"max_daily_loss_amount_real_privilege": True,
"use_max_daily_loss_amount": tk.BooleanVar(value=True),
"max_daily_loss_amount_value": tk.StringVar(value="2000"),

"max_trade_loss_amount_paper_privilege": True,
"max_trade_loss_amount_real_privilege": True,
"use_max_trade_loss_amount": tk.BooleanVar(value=True),
"max_trade_loss_amount_value": tk.StringVar(value="500"),

# =====================================================
# LOSS / RISK RULES — PERCENTAGE BASED
# =====================================================
"max_daily_loss_pct_paper_privilege": True,
"max_daily_loss_pct_real_privilege": True,
"use_max_daily_loss_pct": tk.BooleanVar(value=True),
"max_daily_loss_pct_value": tk.StringVar(value="2.0"),

"max_trade_loss_pct_paper_privilege": True,
"max_trade_loss_pct_real_privilege": True,
"use_max_trade_loss_pct": tk.BooleanVar(value=True),
"max_trade_loss_pct_value": tk.StringVar(value="0.5"),

# =====================================================
# LOSS / RISK RULES — COUNT BASED
# =====================================================
"max_consecutive_loss_trades_paper_privilege": True,
"max_consecutive_loss_trades_real_privilege": True,
"use_max_consecutive_loss_trades": tk.BooleanVar(value=True),
"max_consecutive_loss_trades_value": tk.StringVar(value="2"),

"max_daily_loss_trades_paper_privilege": True,
"max_daily_loss_trades_real_privilege": True,
"use_max_daily_loss_trades": tk.BooleanVar(value=True),
"max_daily_loss_trades_value": tk.StringVar(value="3"),

# =====================================================
# position sizing control (pre-entry).
# =====================================================
"max_lots_per_trade_paper_privilege": True,
"max_lots_per_trade_real_privilege": True,
"use_max_lots_per_trade": tk.BooleanVar(value=True),
"max_lots_per_trade_value": tk.StringVar(value="5"),

# =====================================================
# -------- Exposure Control --------max open positions + open orders (pre-entry).
# =====================================================
"max_open_exposure_paper_privilege": True,
"max_open_exposure_real_privilege": True,
"use_max_open_exposure": tk.BooleanVar(value=True),
"max_open_exposure_value": tk.StringVar(value="5"),

# =====================================================
# Lock trading after profit (amount or %)
# =====================================================
"max_daily_profit_amount_paper_privilege": True,
"max_daily_profit_amount_real_privilege": True,
"use_max_daily_profit_amount": tk.BooleanVar(value=True),
"max_daily_profit_amount_value": tk.StringVar(value="3000"),

"max_daily_profit_pct_paper_privilege": True,
"max_daily_profit_pct_real_privilege": True,
"use_max_daily_profit_pct": tk.BooleanVar(value=True),
"max_daily_profit_pct_value": tk.StringVar(value="3"),

# =====================================================
# Lock after N profitable trades.
# This is anti-overconfidence control.
# =====================================================
"max_daily_profit_trades_paper_privilege": True,
"max_daily_profit_trades_real_privilege": True,
"use_max_daily_profit_trades": tk.BooleanVar(value=True),
"max_daily_profit_trades_value": tk.StringVar(value="2"),


# =====================================================
# TIME / SAFETY RULES
# =====================================================
"reset_time_paper_privilege": True,
"reset_time_real_privilege": True,
"use_reset_time": tk.BooleanVar(value=True),
"reset_time_value": tk.StringVar(value="09:15"),

"safety_lock_paper_privilege": True,
"safety_lock_real_privilege": True,
"use_safety_lock": tk.BooleanVar(value=True),
"safety_lock_minutes_value": tk.StringVar(value="30"),

# =====================================================
# RUNTIME METRICS (READ-ONLY, DISPLAY ONLY)
# =====================================================
"current_daily_loss_trades_value": tk.StringVar(value="0"),#counts how many times you lost.
"current_consecutive_loss_trades_value": tk.StringVar(value="0"), #How many losing trades have happened in a row, without an intervening winning trade.
"current_total_loss_amount_value": tk.StringVar(value="0"),
"current_open_exposure_value": tk.StringVar(value="0"),

"capital_in_use_value": tk.StringVar(value="0"),
"current_open_trades_value": tk.StringVar(value="0"), #How many trades (positions) are currently OPEN right now
}
"""