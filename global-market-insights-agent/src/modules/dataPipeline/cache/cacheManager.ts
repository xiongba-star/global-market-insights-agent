import Database from "better-sqlite3";
import path from "path";
import type { DailyQuote, StockFinancials, FundFlow, LongHuRecord, StockInfo, FetchError } from "../types";

const DB_PATH = process.env.MARKET_DB_PATH || path.resolve(__dirname, "..", "..", "..", "..", "data", "market.db");

let db: Database.Database;

function getDb(): Database.Database {
  if (db) return db;

  const fs = require("fs");
  const dir = path.dirname(DB_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

  db = new Database(DB_PATH);
  db.pragma("journal_mode = WAL");
  db.pragma("synchronous = NORMAL");

  db.exec(`
    CREATE TABLE IF NOT EXISTS stocks (
      symbol TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      market TEXT NOT NULL,
      total_mv REAL,
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS daily_quotes (
      symbol TEXT NOT NULL,
      name TEXT,
      date TEXT NOT NULL,
      open REAL,
      high REAL,
      low REAL,
      close REAL,
      volume REAL,
      amount REAL,
      turnover_rate REAL,
      market TEXT DEFAULT 'A',
      UNIQUE(symbol, date)
    );

    CREATE TABLE IF NOT EXISTS financials (
      symbol TEXT NOT NULL,
      report_period TEXT NOT NULL,
      revenue REAL,
      net_profit REAL,
      net_profit_yoy REAL,
      eps REAL,
      bvps REAL,
      roe REAL,
      roe_diluted REAL,
      sales_net_margin REAL,
      debt_ratio REAL,
      current_ratio REAL,
      quick_ratio REAL,
      UNIQUE(symbol, report_period)
    );

    CREATE TABLE IF NOT EXISTS fund_flows (
      trade_date TEXT NOT NULL,
      type TEXT,
      board TEXT,
      direction TEXT,
      market_status INTEGER,
      net_buy_amount REAL,
      net_inflow REAL,
      daily_balance REAL,
      up_count INTEGER,
      flat_count INTEGER,
      down_count INTEGER,
      index_name TEXT,
      index_change_pct REAL,
      UNIQUE(trade_date, type, board)
    );

    CREATE TABLE IF NOT EXISTS longhu_records (
      symbol TEXT NOT NULL,
      date TEXT NOT NULL,
      name TEXT,
      close REAL,
      change_pct REAL,
      volume REAL,
      amount REAL,
      reason TEXT,
      UNIQUE(symbol, date)
    );

    CREATE TABLE IF NOT EXISTS fetch_errors (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL,
      endpoint TEXT NOT NULL,
      symbol TEXT,
      error TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_daily_date ON daily_quotes(date);
    CREATE INDEX IF NOT EXISTS idx_daily_symbol ON daily_quotes(symbol);
    CREATE INDEX IF NOT EXISTS idx_lh_date ON longhu_records(date);
    CREATE INDEX IF NOT EXISTS idx_ff_date ON fund_flows(trade_date);
  `);

  return db;
}

// Stock reference table
export function upsertStocks(stocks: StockInfo[]): void {
  const d = getDb();
  const stmt = d.prepare(
    `INSERT OR REPLACE INTO stocks (symbol, name, market, total_mv, updated_at)
     VALUES (@symbol, @name, @market, @total_mv, datetime('now'))`
  );
  const tx = d.transaction((items: StockInfo[]) => {
    for (const s of items) stmt.run(s);
  });
  tx(stocks);
}

export function getStockList(): StockInfo[] {
  return getDb().prepare("SELECT symbol, name, market, total_mv FROM stocks ORDER BY symbol").all() as StockInfo[];
}

// Daily quotes
export function upsertDailyQuotes(quotes: DailyQuote[]): number {
  const d = getDb();
  const stmt = d.prepare(
    `INSERT OR REPLACE INTO daily_quotes (symbol, name, date, open, high, low, close, volume, amount, turnover_rate, market)
     VALUES (@symbol, @name, @date, @open, @high, @low, @close, @volume, @amount, @turnover_rate, @market)`
  );
  let count = 0;
  const tx = d.transaction((items: DailyQuote[]) => {
    for (const q of items) {
      stmt.run(q);
      count++;
    }
  });
  tx(quotes);
  return count;
}

export function getLatestDate(symbol: string): string | null {
  const row = getDb()
    .prepare("SELECT MAX(date) as max_date FROM daily_quotes WHERE symbol = ?")
    .get(symbol) as any;
  return row?.max_date || null;
}

export function getQuotes(symbol: string, startDate: string, endDate: string): DailyQuote[] {
  return getDb()
    .prepare("SELECT * FROM daily_quotes WHERE symbol = ? AND date >= ? AND date <= ? ORDER BY date")
    .all(symbol, startDate, endDate) as DailyQuote[];
}

export function getLatestQuotes(date: string): DailyQuote[] {
  return getDb()
    .prepare("SELECT * FROM daily_quotes WHERE date = ?")
    .all(date) as DailyQuote[];
}

// Financials
export function upsertFinancials(financials: StockFinancials[]): number {
  const d = getDb();
  const stmt = d.prepare(
    `INSERT OR REPLACE INTO financials (symbol, report_period, revenue, net_profit, net_profit_yoy, eps, bvps, roe, roe_diluted, sales_net_margin, debt_ratio, current_ratio, quick_ratio)
     VALUES (@symbol, @report_period, @revenue, @net_profit, @net_profit_yoy, @eps, @bvps, @roe, @roe_diluted, @sales_net_margin, @debt_ratio, @current_ratio, @quick_ratio)`
  );
  let count = 0;
  const tx = d.transaction((items: StockFinancials[]) => {
    for (const f of items) {
      stmt.run(f);
      count++;
    }
  });
  tx(financials);
  return count;
}

export function getFinancials(symbol: string): StockFinancials[] {
  return getDb()
    .prepare("SELECT * FROM financials WHERE symbol = ? ORDER BY report_period DESC")
    .all(symbol) as StockFinancials[];
}

// Fund flows
export function upsertFundFlows(flows: FundFlow[]): number {
  const d = getDb();
  const stmt = d.prepare(
    `INSERT OR REPLACE INTO fund_flows (trade_date, type, board, direction, market_status, net_buy_amount, net_inflow, daily_balance, up_count, flat_count, down_count, index_name, index_change_pct)
     VALUES (@trade_date, @type, @board, @direction, @market_status, @net_buy_amount, @net_inflow, @daily_balance, @up_count, @flat_count, @down_count, @index_name, @index_change_pct)`
  );
  let count = 0;
  const tx = d.transaction((items: FundFlow[]) => {
    for (const f of items) {
      stmt.run(f);
      count++;
    }
  });
  tx(flows);
  return count;
}

export function getFundFlows(date?: string): FundFlow[] {
  if (date) {
    return getDb().prepare("SELECT * FROM fund_flows WHERE trade_date = ?").all(date) as FundFlow[];
  }
  return getDb().prepare("SELECT * FROM fund_flows ORDER BY trade_date DESC LIMIT 20").all() as FundFlow[];
}

// LongHu
export function upsertLongHuRecords(records: LongHuRecord[], date: string): number {
  const d = getDb();
  const stmt = d.prepare(
    `INSERT OR REPLACE INTO longhu_records (symbol, date, name, close, change_pct, volume, amount, reason)
     VALUES (@symbol, @date, @name, @close, @change_pct, @volume, @amount, @reason)`
  );
  let count = 0;
  const tx = d.transaction((items: LongHuRecord[]) => {
    for (const r of items) {
      stmt.run({ ...r, date });
      count++;
    }
  });
  tx(records);
  return count;
}

export function getLongHuRecords(date?: string): LongHuRecord[] {
  if (date) {
    return getDb().prepare("SELECT * FROM longhu_records WHERE date = ?").all(date) as LongHuRecord[];
  }
  return getDb().prepare("SELECT * FROM longhu_records ORDER BY date DESC LIMIT 100").all() as LongHuRecord[];
}

// Fetch errors
export function logFetchError(date: string, endpoint: string, error: string, symbol?: string): void {
  getDb()
    .prepare("INSERT INTO fetch_errors (date, endpoint, symbol, error) VALUES (?, ?, ?, ?)")
    .run(date, endpoint, symbol || null, error);
}

export function getRecentErrors(limit = 20): FetchError[] {
  return getDb()
    .prepare("SELECT * FROM fetch_errors ORDER BY created_at DESC LIMIT ?")
    .all(limit) as FetchError[];
}

export function closeDb(): void {
  if (db) {
    db.close();
    db = undefined as any;
  }
}
