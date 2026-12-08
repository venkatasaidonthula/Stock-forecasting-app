"""
Run locally: python load_data.py
Requires: pip install yfinance psycopg2-binary pandas
Pulls 15yr OHLCV + basic fundamentals for top 10 MNCs, loads into Postgres.
"""

import yfinance as yf
import psycopg2
from psycopg2.extras import execute_values
import pandas as pd
from datetime import datetime

DB_CONFIG = {
    "host": "localhost",
    "port": 5432,
    "dbname": "stockdb",
    "user": "postgres",
    "password": "yourpassword",  # CHANGE THIS
}

COMPANIES = {
    "AAPL": ("Apple Inc.", "Technology"),
    "MSFT": ("Microsoft Corp.", "Technology"),
    "IBM":  ("IBM Corp.", "Technology"),
    "KO":   ("Coca-Cola Co.", "Consumer"),
    "PG":   ("Procter & Gamble", "Consumer"),
    "MCD":  ("McDonald's Corp.", "Consumer"),
    "JPM":  ("JPMorgan Chase", "Finance"),
    "JNJ":  ("Johnson & Johnson", "Healthcare"),
    "CAT":  ("Caterpillar Inc.", "Industrial"),
    "XOM":  ("ExxonMobil Corp.", "Energy"),
}

START = "2010-01-01"
END = datetime.today().strftime("%Y-%m-%d")


def get_conn():
    return psycopg2.connect(**DB_CONFIG)


def insert_companies(conn):
    rows = [(t, n, s) for t, (n, s) in COMPANIES.items()]
    with conn.cursor() as cur:
        execute_values(
            cur,
            "INSERT INTO companies (ticker, name, sector) VALUES %s ON CONFLICT (ticker) DO NOTHING",
            rows,
        )
    conn.commit()


def load_prices(conn, ticker):
    df = yf.download(ticker, start=START, end=END, auto_adjust=False, progress=False)
    if df.empty:
        print(f"[WARN] no data for {ticker}")
        return

    df = df.reset_index()
    df.columns = [c[0] if isinstance(c, tuple) else c for c in df.columns]  # flatten multiindex
    df = df.rename(columns={
        "Date": "date", "Open": "open", "High": "high",
        "Low": "low", "Close": "close", "Adj Close": "adj_close", "Volume": "volume"
    })

    rows = [
        (ticker, r.date.date(), r.open, r.high, r.low, r.close, r.adj_close, int(r.volume))
        for r in df.itertuples(index=False)
    ]

    with conn.cursor() as cur:
        execute_values(
            cur,
            """INSERT INTO stock_prices (ticker, date, open, high, low, close, adj_close, volume)
               VALUES %s ON CONFLICT (ticker, date) DO NOTHING""",
            rows,
        )
    conn.commit()
    print(f"[OK] loaded {len(rows)} rows for {ticker}")


def load_fundamentals(conn, ticker):
    t = yf.Ticker(ticker)
    info = t.info
    row = (
        ticker,
        datetime.today().date(),
        info.get("totalRevenue"),
        info.get("netIncomeToCommon"),
        info.get("trailingEps"),
        info.get("trailingPE"),
        info.get("marketCap"),
        info.get("dividendYield"),
    )
    with conn.cursor() as cur:
        execute_values(
            cur,
            """INSERT INTO fundamentals (ticker, period, revenue, net_income, eps, pe_ratio, market_cap, dividend_yield)
               VALUES %s ON CONFLICT (ticker, period) DO NOTHING""",
            [row],
        )
    conn.commit()


def main():
    conn = get_conn()
    insert_companies(conn)
    for ticker in COMPANIES:
        load_prices(conn, ticker)
        load_fundamentals(conn, ticker)
    conn.close()
    print("Done.")


if __name__ == "__main__":
    main()
