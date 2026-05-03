import path from "path";
import fs from "fs";

const TEST_DB = path.resolve(__dirname, "..", "..", "data", "test_market.db");

// Set env BEFORE importing the module
process.env.MARKET_DB_PATH = TEST_DB;

import {
  upsertStocks,
  getStockList,
  upsertDailyQuotes,
  getQuotes,
  getLatestDate,
  upsertFundFlows,
  getFundFlows,
  upsertLongHuRecords,
  getLongHuRecords,
  logFetchError,
  getRecentErrors,
  upsertFinancials,
  getFinancials,
  closeDb,
} from "../../src/modules/dataPipeline/cache/cacheManager";

beforeAll(() => {
  const dir = path.dirname(TEST_DB);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
});

afterAll(() => {
  closeDb();
  try { fs.unlinkSync(TEST_DB); } catch {}
  try { fs.unlinkSync(TEST_DB + "-wal"); } catch {}
  try { fs.unlinkSync(TEST_DB + "-shm"); } catch {}
});

describe("CacheManager", () => {
  describe("Stocks", () => {
    it("inserts and reads stocks", () => {
      upsertStocks([
        { symbol: "000001", name: "平安银行", market: "sz", total_mv: null },
        { symbol: "600519", name: "贵州茅台", market: "sh", total_mv: 2.1e12 },
      ]);

      const stocks = getStockList();
      expect(stocks.length).toBe(2);
      expect(stocks.find((s) => s.symbol === "000001")?.name).toBe("平安银行");
    });

    it("upsert replaces existing stock", () => {
      upsertStocks([{ symbol: "000001", name: "平安银行-更新", market: "sz", total_mv: 1e11 }]);
      const stocks = getStockList();
      const s = stocks.find((s) => s.symbol === "000001");
      expect(s?.name).toBe("平安银行-更新");
    });
  });

  describe("DailyQuotes", () => {
    it("inserts and reads quotes", () => {
      const count = upsertDailyQuotes([
        { symbol: "000001", name: "平安银行", date: "2026-04-30", open: 11.0, high: 11.5, low: 10.9, close: 11.3, volume: 1e8, amount: 1.1e9, turnover_rate: 0.005, market: "A" },
      ]);
      expect(count).toBe(1);

      const rows = getQuotes("000001", "2026-04-01", "2026-05-03");
      expect(rows.length).toBe(1);
      expect(rows[0].close).toBe(11.3);
    });

    it("deduplicates on symbol+date", () => {
      upsertDailyQuotes([
        { symbol: "000001", name: "平安银行", date: "2026-04-30", open: 11.1, high: 11.6, low: 11.0, close: 11.5, volume: 2e8, amount: 2.2e9, turnover_rate: 0.01, market: "A" },
      ]);

      const rows = getQuotes("000001", "2026-04-30", "2026-04-30");
      expect(rows.length).toBe(1);
      expect(rows[0].close).toBe(11.5);
    });

    it("getLatestDate returns max date", () => {
      upsertDailyQuotes([
        { symbol: "000002", name: "万科A", date: "2026-04-28", open: 8.0, high: 8.2, low: 7.9, close: 8.1, volume: 5e7, amount: 4e8, turnover_rate: 0.002, market: "A" },
        { symbol: "000002", name: "万科A", date: "2026-04-29", open: 8.1, high: 8.3, low: 8.0, close: 8.25, volume: 6e7, amount: 5e8, turnover_rate: 0.003, market: "A" },
      ]);

      const latest = getLatestDate("000002");
      expect(latest).toBe("2026-04-29");
    });

    it("returns null for unknown symbol", () => {
      expect(getLatestDate("999999")).toBeNull();
    });
  });

  describe("FundFlows", () => {
    it("inserts and reads fund flows", () => {
      const count = upsertFundFlows([
        { trade_date: "2026-04-30", type: "沪港通", board: "沪股通", direction: "北向", market_status: 1, net_buy_amount: 5.2, net_inflow: 10.5, daily_balance: 509.5, up_count: 600, flat_count: 50, down_count: 400, index_name: "上证指数", index_change_pct: 0.5 },
      ]);
      expect(count).toBe(1);

      const flows = getFundFlows("2026-04-30");
      expect(flows.length).toBe(1);
      expect(flows[0].net_buy_amount).toBe(5.2);
    });
  });

  describe("LongHu", () => {
    it("inserts and reads longhu records", () => {
      const count = upsertLongHuRecords(
        [{ symbol: "000056", name: "*ST皇庭", close: 1.74, change_pct: -15, volume: 35818, amount: 66609, reason: "跌幅偏离值累计达12%", top_buy_departments: [], top_sell_departments: [] }],
        "2026-04-30"
      );
      expect(count).toBe(1);

      const records = getLongHuRecords("2026-04-30");
      expect(records.length).toBe(1);
      expect(records[0].name).toBe("*ST皇庭");
    });
  });

  describe("Financials", () => {
    it("inserts and reads financials", () => {
      const count = upsertFinancials([
        { symbol: "000001", report_period: "2025-12-31", revenue: 150e8, net_profit: 35e8, net_profit_yoy: 12.5, eps: 1.8, bvps: 15.2, roe: 11.8, roe_diluted: 11.5, sales_net_margin: 23.3, debt_ratio: 92.1, current_ratio: 0.98, quick_ratio: 0.85 },
      ]);
      expect(count).toBe(1);

      const f = getFinancials("000001");
      expect(f.length).toBe(1);
      expect(f[0].eps).toBe(1.8);
    });
  });

  describe("FetchErrors", () => {
    it("logs and reads errors", () => {
      logFetchError("2026-04-30", "daily-quote", "timeout", "000001");

      const errors = getRecentErrors(5);
      expect(errors.length).toBe(1);
      expect(errors[0].endpoint).toBe("daily-quote");
    });
  });
});
