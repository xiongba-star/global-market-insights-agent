"""
FastAPI microservice wrapping AKShare for financial data access.
Internal service — binds to localhost only.
"""
from fastapi import FastAPI, Query, HTTPException
from datetime import date, timedelta
from akshare_wrapper import (
    get_stock_list,
    get_daily_quote,
    get_financials,
    get_fund_flow,
    get_longhu,
    get_hk_stock_quote,
)

app = FastAPI(title="Market Data Service", version="1.0.0")


@app.get("/health")
def health():
    return {"status": "healthy", "timestamp": date.today().isoformat()}


@app.get("/market/stocks")
def stocks():
    """Get full A-share stock reference list. ~80s, cache locally."""
    return get_stock_list()


@app.get("/market/daily")
def daily(
    symbol: str = Query(..., description="A-share symbol, e.g. 000001 or 600519"),
    start_date: str = Query(None, description="YYYY-MM-DD"),
    end_date: str = Query(None, description="YYYY-MM-DD"),
):
    if end_date is None:
        end_date = date.today().isoformat()
    if start_date is None:
        start_date = (date.today() - timedelta(days=30)).isoformat()
    return get_daily_quote(symbol, start_date, end_date)


@app.get("/market/financials")
def financials(
    symbol: str = Query(..., description="A-share symbol, e.g. 000001"),
    report_type: str = Query("年报", description="年报/中报/一季报/三季报"),
):
    return get_financials(symbol, report_type)


@app.get("/market/fund-flow")
def fund_flow():
    """Get H/S stock connect fund flow summary for current trading day."""
    return get_fund_flow()


@app.get("/market/longhu")
def longhu(
    target_date: str = Query(None, description="YYYY-MM-DD, defaults to today"),
):
    return get_longhu(target_date)


@app.get("/market/hk-stocks")
def hk_stocks(
    symbol: str = Query(..., description="HK stock symbol, e.g. 00700"),
    start_date: str = Query(None, description="YYYY-MM-DD"),
    end_date: str = Query(None, description="YYYY-MM-DD"),
):
    if end_date is None:
        end_date = date.today().isoformat()
    if start_date is None:
        start_date = (date.today() - timedelta(days=30)).isoformat()
    return get_hk_stock_quote(symbol, start_date, end_date)


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="127.0.0.1", port=5001, log_level="info")
