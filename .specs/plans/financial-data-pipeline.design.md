# Financial Data Pipeline Design

## Overview

Replace the current synthetic data in `MarketAnalysisEngine` with real financial data from AKShare via a Python microservice bridge, serving A-share and HK stock data for daily analysis reports.

## Architecture

```
Frontend Dashboard (existing)
        │ HTTP/JSON
        ▼
Node.js + Express (existing)
  ├── src/modules/marketAnalysisEngine.ts  → reads real data
  └── src/modules/dataPipeline/
      ├── dataFetcher.ts        # scheduler + aggregation
      ├── adapters/
      │   └── akshareAdapter.ts # calls Python service
      └── cache/
          └── cacheManager.ts   # SQLite read/write
        │ HTTP (localhost:5001)
        ▼
Python Data Microservice (FastAPI)
  services/api/main.py
    /market/stocks        — stock list + classification
    /market/daily         — daily OHLCV
    /market/financials    — financial reports/valuation
    /market/fund-flow     — north-bound capital / sector flow
    /market/longhu        — dragon-tiger board
    /market/hk-stocks     — HK stock quotes
    /health
  Dependencies: akshare, pandas, fastapi, uvicorn
```

**Key decisions:**
- Python service is internal-only (localhost:5001), secured by Node layer
- Node `dataPipeline/` module handles: scheduled triggers, Python service calls, data formatting, storage
- `MarketAnalysisEngine` keeps its signature, internals switch from Map cache to SQLite reads
- Daily batch: pulls run after market close (15:30 A-share, 16:00 HK)

## Data Models

### DailyQuote
```
symbol, name, date, open, high, low, close, volume, amount, change_pct, turnover_rate, market (A|HK)
```

### StockFinancials
```
symbol, report_period, revenue, net_profit, eps, bvps, roe, pe, pb, total_mv, report_date
```

### FundFlow
```
date, north_net_inflow, north_balance, sector_flows[{sector, net_inflow, top_stocks}]
```

### LongHuRecord
```
date, symbol, name, close, change_pct, reason, buy_amount, sell_amount, top_buy_departments, top_sell_departments
```

### Storage: SQLite (`data/market.db`)
- Tables: stocks, daily_quotes, financials, fund_flows, longhu_records
- Unique indexes on (symbol + date) for dedup
- WAL mode for concurrency safety

## Python Service Endpoints

| Endpoint | Purpose | Key Params |
|----------|---------|------------|
| `/market/stocks` | A-share list + classification | `market` (sh/sz) |
| `/market/daily` | Daily OHLCV | `symbol`, `start_date`, `end_date` |
| `/market/financials` | Reports / valuation | `symbol`, `report_type` |
| `/market/fund-flow` | North-bound / sector flow | `type`, `date` |
| `/market/longhu` | Dragon-tiger board | `date` |
| `/market/hk-stocks` | HK stock quotes | `symbol`, `start_date`, `end_date` |

Response format:
```python
# success
{"status": "ok", "data": [...], "meta": {"count": 245, "source": "eastmoney"}}

# failure
{"status": "degraded", "data": [], "meta": {"error": "...", "fallback_available": false}}
```

## Data Pipeline Flow

```
Daily 15:30 (A-share close) / 16:30 (HK close)
  │
  ▼
Cron Scheduler (node-cron)
  "0 30 15 * * 1-5" → A-share pull
  "0 30 16 * * 1-5" → HK pull
  "0 45 15 * * 1-5" → Longhu pull
  "0 0 16 * * 1-5" → North-bound funds
  │
  ▼
DataPipelineOrchestrator
  1. Get stock list
  2. Pull daily quotes per stock (concurrency: 5)
  3. Pull fund flows / longhu board
  4. Pull HK quotes
  5. Refresh financials (weekends only)
  │
  ▼
AkshareAdapter → axios → Python service
  Retry: 3x (exponential backoff: 2s, 4s, 8s)
  Timeout: 30s per request
  │
  ▼
CacheManager (SQLite)
  UPSERT by symbol+date (dedup)
  Incremental: only pull missing dates
  │
  ▼
MarketAnalysisEngine (updated)
  Reads real data from SQLite
  Replaces boundedRandom() with actual market data
```

**Design points:**
- **Incremental pull**: check latest date in SQLite first, only request missing trading days
- **Concurrency control**: PromisePool with max 5 concurrent per-stock requests
- **Financials low-frequency**: only refresh on weekends, reports change quarterly
- **Fault isolation**: single stock failure does not block others; logged to `fetch_errors` table
- **node-cron** runs in-process; if process is down, next day's run fills the gap

## Error Handling

### Python service unavailable
- Retry 3x with exponential backoff (2s → 4s → 8s)
- All retries fail → log to `fetch_errors` → skip, next day fills gap

### Upstream data source failure
- Python returns `degraded` status → Node logs and continues
- No blocking of pipeline; other stocks proceed normally

### Edge Cases
| Scenario | Handling |
|----------|----------|
| Suspended stock | No quote for that day; frontend shows "停牌中" |
| New IPO stock | Auto-create stocks table entry; pull from IPO date |
| Delisted/ST stock | Store all; filter at analysis layer |
| Trading calendar | No explicit calendar — data exists = trading day |
| A/H different holidays | Pull independently; market field disambiguates |
| Delayed financial report | Store only published reports; show latest available |
| Dividend adjustment | AKShare returns post-adjustment prices by default |

### Storage failures
- SQLite WAL mode prevents locks
- Write failure → rollback transaction, log error, existing data untouched
- Optional weekly backup to `data/backups/`

## Testing Strategy

### Python service
- `test_akshare_wrapper.py` — mock AKShare, verify data cleaning/formatting
- `test_endpoints.py` — httpx smoke tests against running FastAPI
- CI: no real AKShare calls, all mocked

### Node data pipeline
- `akshareAdapter.test.ts` — mock axios, verify params, retry logic, timeout, degraded parsing
- `cacheManager.test.ts` — real SQLite (`:memory:`), test UPSERT, dedup, incrementals
- `orchestrator.test.ts` — mock adapter + real cache, verify full chain

### Integration
- E2E smoke: start Python + Node, pull one stock (000001), full pipeline → non-empty result
- Only local, < 10s, not in CI

### What not to test
- AKShare library correctness (not our code)
- Cron exact timing (timer mock is sufficient)
- Full-scale performance (data volume is small for daily batch)

## File Structure (new files)

```
src/modules/dataPipeline/
  ├── index.ts
  ├── types.ts
  ├── orchestrator.ts
  ├── adapters/
  │   └── akshareAdapter.ts
  └── cache/
      └── cacheManager.ts

services/api/
  ├── main.py
  ├── akshare_wrapper.py
  ├── requirements.txt
  └── tests/
      ├── conftest.py
      ├── test_akshare_wrapper.py
      └── test_endpoints.py

tests/
  └── dataPipeline/
      ├── akshareAdapter.test.ts
      ├── cacheManager.test.ts
      ├── orchestrator.test.ts
      └── fixtures/
          ├── mock-quotes.json
          └── mock-financials.json
```
