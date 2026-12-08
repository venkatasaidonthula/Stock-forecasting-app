-- Run once: psql -U postgres -d stockdb -f schema.sql

CREATE TABLE IF NOT EXISTS companies (
    ticker      VARCHAR(10) PRIMARY KEY,
    name        VARCHAR(100),
    sector      VARCHAR(50)
);

CREATE TABLE IF NOT EXISTS stock_prices (
    id          SERIAL PRIMARY KEY,
    ticker      VARCHAR(10) REFERENCES companies(ticker),
    date        DATE NOT NULL,
    open        NUMERIC(12,4),
    high        NUMERIC(12,4),
    low         NUMERIC(12,4),
    close       NUMERIC(12,4),
    adj_close   NUMERIC(12,4),
    volume      BIGINT,
    UNIQUE(ticker, date)
);

CREATE INDEX IF NOT EXISTS idx_stock_ticker_date ON stock_prices(ticker, date);

CREATE TABLE IF NOT EXISTS fundamentals (
    id              SERIAL PRIMARY KEY,
    ticker          VARCHAR(10) REFERENCES companies(ticker),
    period          DATE,
    revenue         NUMERIC(20,2),
    net_income      NUMERIC(20,2),
    eps             NUMERIC(10,4),
    pe_ratio        NUMERIC(10,4),
    market_cap      NUMERIC(20,2),
    dividend_yield  NUMERIC(6,4),
    UNIQUE(ticker, period)
);
