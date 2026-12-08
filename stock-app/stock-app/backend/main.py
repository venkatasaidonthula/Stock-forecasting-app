"""
Run: uvicorn main:app --reload --port 8000
Requires: pip install fastapi uvicorn psycopg2-binary pandas statsmodels
"""

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
import psycopg2
import pandas as pd
from statsmodels.tsa.arima.model import ARIMA
from datetime import timedelta

app = FastAPI(title="Stock Prediction API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],  # React dev server
    allow_methods=["*"],
    allow_headers=["*"],
)

DB_CONFIG = {
    "host": "localhost",
    "port": 5432,
    "dbname": "stockdb",
    "user": "postgres",
    "password": "yourpassword",  # CHANGE THIS - match load_data.py
}


def get_conn():
    return psycopg2.connect(**DB_CONFIG)


@app.get("/companies")
def get_companies():
    conn = get_conn()
    df = pd.read_sql("SELECT ticker, name, sector FROM companies ORDER BY ticker", conn)
    conn.close()
    return df.to_dict(orient="records")


@app.get("/prices/{ticker}")
def get_prices(ticker: str, limit: int = Query(default=1000, le=5000)):
    conn = get_conn()
    df = pd.read_sql(
        "SELECT date, open, high, low, close, adj_close, volume "
        "FROM stock_prices WHERE ticker = %(ticker)s ORDER BY date DESC LIMIT %(limit)s",
        conn, params={"ticker": ticker.upper(), "limit": limit},
    )
    conn.close()
    if df.empty:
        raise HTTPException(status_code=404, detail=f"No data for {ticker}")
    return df.sort_values("date").to_dict(orient="records")


@app.get("/predict/{ticker}")
def predict(ticker: str, days: int = Query(default=30, le=180)):
    """
    ARIMA forecast on adj_close. Order (5,1,0) as reasonable default —
    tune p,d,q per ticker using ACF/PACF plots for better accuracy.
    """
    conn = get_conn()
    df = pd.read_sql(
        "SELECT date, adj_close FROM stock_prices "
        "WHERE ticker = %(ticker)s ORDER BY date ASC",
        conn, params={"ticker": ticker.upper()},
    )
    conn.close()

    if df.empty or len(df) < 100:
        raise HTTPException(status_code=404, detail=f"Insufficient data for {ticker}")

    df["date"] = pd.to_datetime(df["date"])
    series = df.set_index("date")["adj_close"].asfreq("B").ffill()  # business-day freq, forward-fill gaps

    try:
        model = ARIMA(series, order=(5, 1, 0))
        fitted = model.fit()
        forecast = fitted.forecast(steps=days)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"ARIMA fit failed: {str(e)}")

    last_date = series.index[-1]
    future_dates = [(last_date + timedelta(days=i)).strftime("%Y-%m-%d") for i in range(1, days + 1)]

    return {
        "ticker": ticker.upper(),
        "history_last_date": last_date.strftime("%Y-%m-%d"),
        "history_last_price": round(float(series.iloc[-1]), 2),
        "forecast": [
            {"date": d, "predicted_close": round(float(v), 2)}
            for d, v in zip(future_dates, forecast)
        ],
    }


@app.get("/")
def root():
    return {"status": "ok", "endpoints": ["/companies", "/prices/{ticker}", "/predict/{ticker}"]}
