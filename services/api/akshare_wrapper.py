"""
AKShare wrapper with error handling and standardized responses.
All functions return {"status": "ok|degraded", "data": [...], "meta": {...}}.
"""
import akshare as ak
import pandas as pd
from datetime import date, datetime


def _records(df: pd.DataFrame) -> list[dict]:
    if df is None or df.empty:
        return []
    df = df.where(pd.notna(df), None)
    for col in df.columns:
        if pd.api.types.is_datetime64_any_dtype(df[col]):
            df[col] = df[col].dt.strftime("%Y-%m-%d")
    return df.to_dict(orient="records")


def _ok(data: list[dict], meta: dict | None = None) -> dict:
    return {"status": "ok", "data": data, "meta": meta or {}}


def _degraded(error: str) -> dict:
    return {"status": "degraded", "data": [], "meta": {"error": error}}


def _prefix(symbol: str) -> str:
    """Add sz/sh prefix for Sina-source functions."""
    if symbol.startswith("sz") or symbol.startswith("sh"):
        return symbol
    code = symbol.zfill(6)
    if code.startswith(("0", "3", "2")):
        return f"sz{code}"
    return f"sh{code}"


def get_stock_list() -> dict:
    """Get full A-share stock reference list (symbol, name, market, total_mv).
    NOTE: ~80s due to upstream pagination. Cache locally, refresh weekly.
    """
    try:
        df = ak.stock_zh_a_spot_em()

        records = []
        for _, row in df.iterrows():
            code = str(row["代码"]).zfill(6)
            records.append({
                "symbol": code,
                "name": str(row["名称"]),
                "latest_price": row.get("最新价"),
                "change_pct": row.get("涨跌幅"),
                "volume": row.get("成交量"),
                "amount": row.get("成交额"),
                "total_mv": row.get("总市值"),
                "market": "sz" if code.startswith(("0", "3", "2")) else "sh",
            })

        return _ok(records, {"count": len(records), "source": "eastmoney"})
    except Exception as e:
        return _degraded(str(e))


def get_daily_quote(symbol: str, start_date: str, end_date: str) -> dict:
    """Get daily OHLCV for a single A-share stock. Uses Sina source."""
    try:
        df = ak.stock_zh_a_daily(
            symbol=_prefix(symbol),
            start_date=start_date.replace("-", ""),
            end_date=end_date.replace("-", ""),
            adjust="qfq",
        )

        if df is None or df.empty:
            return _ok([], {"symbol": symbol, "count": 0})

        out = []
        for _, row in df.iterrows():
            out.append({
                "symbol": symbol,
                "date": str(row["date"]),
                "open": row.get("open"),
                "high": row.get("high"),
                "low": row.get("low"),
                "close": row.get("close"),
                "volume": row.get("volume"),
                "amount": row.get("amount"),
                "turnover_rate": row.get("turnover"),
            })
        return _ok(out, {"symbol": symbol, "count": len(out), "source": "sina"})
    except Exception as e:
        return _degraded(str(e))


def get_financials(symbol: str, report_type: str = "年报") -> dict:
    """Get financial reports. report_type: 年报/中报/一季报/三季报. Uses 同花顺 source."""
    try:
        df = ak.stock_financial_abstract_ths(symbol=symbol, indicator=report_type)

        if df is None or df.empty:
            return _ok([], {"symbol": symbol, "count": 0})

        col_map = {
            "报告期": "report_period",
            "净利润": "net_profit",
            "净利润同比增长率": "net_profit_yoy",
            "扣非净利润": "deducted_net_profit",
            "营业总收入": "revenue",
            "营业总收入同比增长率": "revenue_yoy",
            "基本每股收益": "eps",
            "每股净资产": "bvps",
            "净资产收益率": "roe",
            "净资产收益率-摊薄": "roe_diluted",
            "销售净利率": "sales_net_margin",
            "资产负债率": "debt_ratio",
            "流动比率": "current_ratio",
            "速动比率": "quick_ratio",
            "每股资本公积金": "capital_reserve_ps",
            "每股未分配利润": "undistributed_profit_ps",
            "每股经营现金流": "operating_cf_ps",
            "营业周期": "operating_cycle",
        }
        df = df.rename(columns={k: v for k, v in col_map.items() if k in df.columns})

        # Keep only mapped columns
        keep = [v for k, v in col_map.items() if k in df.columns]
        available = [c for c in keep if c in df.columns]
        records = _records(df[available])
        return _ok(records, {"symbol": symbol, "count": len(records), "source": "10jqka"})
    except Exception as e:
        return _degraded(str(e))


def get_fund_flow() -> dict:
    """Get north/south-bound capital flow summary for current trading day."""
    try:
        df = ak.stock_hsgt_fund_flow_summary_em()

        col_map = {
            "交易日": "trade_date",
            "类型": "type",
            "板块": "board",
            "资金方向": "direction",
            "交易状态": "market_status",
            "成交净买额": "net_buy_amount",
            "资金净流入": "net_inflow",
            "当日资金余额": "daily_balance",
            "上涨数": "up_count",
            "持平数": "flat_count",
            "下跌数": "down_count",
            "相关指数": "index_name",
            "指数涨跌幅": "index_change_pct",
        }
        df = df.rename(columns={k: v for k, v in col_map.items() if k in df.columns})
        records = _records(df)
        return _ok(records, {"count": len(records), "source": "eastmoney"})
    except Exception as e:
        return _degraded(str(e))


def get_longhu(target_date: str | None = None) -> dict:
    """Get dragon-tiger board (龙虎榜). Uses Sina source."""
    try:
        if target_date is None:
            target_date = date.today().isoformat()

        df = ak.stock_lhb_detail_daily_sina(date=target_date.replace("-", ""))

        if df is None or df.empty:
            return _ok([], {"date": target_date, "count": 0})

        col_map = {
            "股票代码": "symbol",
            "股票名称": "name",
            "收盘价": "close",
            "对应值": "change_pct",
            "成交量": "volume",
            "成交额": "amount",
            "指标": "reason",
        }
        df = df.rename(columns={k: v for k, v in col_map.items() if k in df.columns})

        records = _records(df)
        for r in records:
            r.setdefault("top_buy_departments", [])
            r.setdefault("top_sell_departments", [])

        return _ok(records, {"date": target_date, "count": len(records), "source": "sina"})
    except Exception as e:
        return _degraded(str(e))


def get_hk_stock_quote(symbol: str, start_date: str, end_date: str) -> dict:
    """Get HK stock daily quotes. Uses Eastmoney source."""
    try:
        df = ak.stock_hk_hist(
            symbol=symbol,
            period="daily",
            start_date=start_date,
            end_date=end_date,
            adjust="qfq",
        )

        if df is None or df.empty:
            return _ok([], {"symbol": symbol, "count": 0})

        col_map = {
            "日期": "date",
            "开盘": "open",
            "收盘": "close",
            "最高": "high",
            "最低": "low",
            "成交量": "volume",
            "成交额": "amount",
            "涨跌幅": "change_pct",
            "换手率": "turnover_rate",
        }
        df = df.rename(columns={k: v for k, v in col_map.items() if k in df.columns})

        keep = ["date", "open", "close", "high", "low", "volume", "amount", "change_pct", "turnover_rate"]
        available = [c for c in keep if c in df.columns]
        records = _records(df[available])
        for r in records:
            r["symbol"] = symbol
        return _ok(records, {"symbol": symbol, "count": len(records), "source": "eastmoney"})
    except Exception as e:
        return _degraded(str(e))
