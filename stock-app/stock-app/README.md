# Stock forecast app — setup

## 1. Postgres
```bash
createdb stockdb
psql -d stockdb -f data/schema.sql
```
Edit password in `data/load_data.py` and `backend/main.py` (DB_CONFIG) to match your local Postgres.

## 2. Load data (run once, needs internet)
```bash
cd data
pip install yfinance psycopg2-binary pandas
python load_data.py
```

## 3. Backend
```bash
cd backend
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```
Test: http://localhost:8000/companies

## 4. Frontend
```bash
cd frontend
npm install
npm start
```
Opens http://localhost:3000

## Notes
- ARIMA order (5,1,0) is a default — tune p,d,q per ticker via ACF/PACF plots for better accuracy.
- CORS locked to localhost:3000 in main.py — change if frontend port differs.
- `/predict/{ticker}?days=N` — N capped at 180.
