import React, { useState, useEffect } from "react";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from "recharts";

const API_BASE = "http://localhost:8000";

const COLORS = {
  bg: "#0b0f14",
  panel: "#121820",
  border: "#1f2b38",
  text: "#dbe4ec",
  muted: "#6b7d8f",
  accent: "#3ecf8e",
  forecast: "#e0a458",
  danger: "#e0585a",
};

export default function App() {
  const [companies, setCompanies] = useState([]);
  const [ticker, setTicker] = useState("AAPL");
  const [prices, setPrices] = useState([]);
  const [forecast, setForecast] = useState(null);
  const [days, setDays] = useState(30);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetch(`${API_BASE}/companies`)
      .then((r) => r.json())
      .then(setCompanies)
      .catch(() => setError("Backend unreachable. Is FastAPI running on :8000?"));
  }, []);

  useEffect(() => {
    if (!ticker) return;
    setLoading(true);
    setError(null);
    Promise.all([
      fetch(`${API_BASE}/prices/${ticker}?limit=500`).then((r) => {
        if (!r.ok) throw new Error("no price data");
        return r.json();
      }),
      fetch(`${API_BASE}/predict/${ticker}?days=${days}`).then((r) => {
        if (!r.ok) throw new Error("forecast failed");
        return r.json();
      }),
    ])
      .then(([priceData, forecastData]) => {
        setPrices(priceData);
        setForecast(forecastData);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [ticker, days]);

  const chartData = buildChartData(prices, forecast);

  return (
    <div style={styles.app}>
      <header style={styles.header}>
        <div>
          <div style={styles.eyebrow}>QUANT TERMINAL</div>
          <h1 style={styles.title}>Stock Forecast</h1>
        </div>
        <div style={styles.controls}>
          <select
            value={ticker}
            onChange={(e) => setTicker(e.target.value)}
            style={styles.select}
          >
            {companies.length === 0 && <option value="AAPL">AAPL</option>}
            {companies.map((c) => (
              <option key={c.ticker} value={c.ticker}>
                {c.ticker} — {c.name}
              </option>
            ))}
          </select>
          <select
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
            style={styles.select}
          >
            <option value={7}>7d forecast</option>
            <option value={30}>30d forecast</option>
            <option value={90}>90d forecast</option>
          </select>
        </div>
      </header>

      {error && <div style={styles.errorBox}>{error}</div>}

      {!error && (
        <>
          <div style={styles.statsRow}>
            <Stat label="Last Close" value={forecast ? `$${forecast.history_last_price}` : "—"} />
            <Stat label="Last Date" value={forecast ? forecast.history_last_date : "—"} />
            <Stat
              label={`+${days}d Prediction`}
              value={
                forecast && forecast.forecast.length
                  ? `$${forecast.forecast[forecast.forecast.length - 1].predicted_close}`
                  : "—"
              }
              accent
            />
          </div>

          <div style={styles.panel}>
            {loading ? (
              <div style={styles.loading}>Loading…</div>
            ) : (
              <ResponsiveContainer width="100%" height={420}>
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke={COLORS.border} />
                  <XAxis dataKey="date" stroke={COLORS.muted} tick={{ fontSize: 11 }} minTickGap={40} />
                  <YAxis stroke={COLORS.muted} tick={{ fontSize: 11 }} domain={["auto", "auto"]} />
                  <Tooltip
                    contentStyle={{ background: COLORS.panel, border: `1px solid ${COLORS.border}`, fontSize: 12 }}
                    labelStyle={{ color: COLORS.text }}
                  />
                  <Legend />
                  <Line type="monotone" dataKey="actual" stroke={COLORS.accent} dot={false} strokeWidth={2} name="Actual" connectNulls />
                  <Line type="monotone" dataKey="predicted" stroke={COLORS.forecast} dot={false} strokeWidth={2} strokeDasharray="5 4" name="Forecast (ARIMA)" connectNulls />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </>
      )}

      <footer style={styles.footer}>ARIMA(5,1,0) · adj_close · business-day frequency</footer>
    </div>
  );
}

function Stat({ label, value, accent }) {
  return (
    <div style={styles.statBox}>
      <div style={styles.statLabel}>{label}</div>
      <div style={{ ...styles.statValue, color: accent ? COLORS.forecast : COLORS.text }}>{value}</div>
    </div>
  );
}

function buildChartData(prices, forecast) {
  const actual = prices.map((p) => ({ date: p.date.slice(0, 10), actual: Number(p.adj_close) }));
  if (!forecast) return actual;
  const predicted = forecast.forecast.map((f) => ({ date: f.date, predicted: f.predicted_close }));
  // bridge point so line connects visually
  if (actual.length) predicted.unshift({ date: actual[actual.length - 1].date, predicted: actual[actual.length - 1].actual });
  return [...actual, ...predicted];
}

const styles = {
  app: {
    minHeight: "100vh",
    background: COLORS.bg,
    color: COLORS.text,
    fontFamily: "'Inter', -apple-system, sans-serif",
    padding: "32px 40px",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-end",
    marginBottom: 28,
    flexWrap: "wrap",
    gap: 16,
  },
  eyebrow: {
    fontSize: 11,
    letterSpacing: "2px",
    color: COLORS.accent,
    fontWeight: 600,
    marginBottom: 4,
  },
  title: { fontSize: 28, fontWeight: 700, margin: 0, letterSpacing: "-0.5px" },
  controls: { display: "flex", gap: 10 },
  select: {
    background: COLORS.panel,
    color: COLORS.text,
    border: `1px solid ${COLORS.border}`,
    borderRadius: 6,
    padding: "8px 12px",
    fontSize: 13,
  },
  statsRow: { display: "flex", gap: 14, marginBottom: 20, flexWrap: "wrap" },
  statBox: {
    background: COLORS.panel,
    border: `1px solid ${COLORS.border}`,
    borderRadius: 8,
    padding: "14px 20px",
    minWidth: 160,
  },
  statLabel: { fontSize: 11, color: COLORS.muted, marginBottom: 6, letterSpacing: "0.5px" },
  statValue: { fontSize: 20, fontWeight: 700 },
  panel: {
    background: COLORS.panel,
    border: `1px solid ${COLORS.border}`,
    borderRadius: 10,
    padding: 20,
  },
  loading: { textAlign: "center", padding: 80, color: COLORS.muted },
  errorBox: {
    background: "#2a1517",
    border: `1px solid ${COLORS.danger}`,
    color: COLORS.danger,
    padding: 16,
    borderRadius: 8,
    fontSize: 13,
  },
  footer: { marginTop: 20, fontSize: 11, color: COLORS.muted, textAlign: "center" },
};
