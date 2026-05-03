import path from "path";
import fs from "fs";

const TEST_DB = path.resolve(__dirname, "..", "data", "test_market.db");
process.env.MARKET_DB_PATH = TEST_DB;

import { MarketAnalysisEngine, analyzeMarketSentiment, identifyOpportunities } from "../src/modules/marketAnalysisEngine";
import { upsertStocks, upsertDailyQuotes, closeDb } from "../src/modules/dataPipeline/cache/cacheManager";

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

describe("MarketAnalysisEngine", () => {
  let engine: MarketAnalysisEngine;

  beforeEach(() => {
    engine = new MarketAnalysisEngine();
    // Seed test data
    upsertStocks([
      { symbol: "000001", name: "平安银行", market: "sz", total_mv: null },
      { symbol: "600519", name: "贵州茅台", market: "sh", total_mv: null },
    ]);
    upsertDailyQuotes([
      { symbol: "000001", name: "平安银行", date: "2026-04-28", open: 11.0, high: 11.5, low: 10.95, close: 11.36, volume: 1e8, amount: 1.1e9, turnover_rate: 0.005, market: "A" },
      { symbol: "000001", name: "平安银行", date: "2026-04-29", open: 11.36, high: 11.54, low: 11.30, close: 11.43, volume: 1.2e8, amount: 1.3e9, turnover_rate: 0.006, market: "A" },
      { symbol: "000001", name: "平安银行", date: "2026-04-30", open: 11.43, high: 11.60, low: 11.40, close: 11.50, volume: 1.1e8, amount: 1.2e9, turnover_rate: 0.005, market: "A" },
      { symbol: "600519", name: "贵州茅台", date: "2026-04-28", open: 1600, high: 1610, low: 1590, close: 1595, volume: 5e6, amount: 8e9, turnover_rate: 0.003, market: "A" },
      { symbol: "600519", name: "贵州茅台", date: "2026-04-29", open: 1595, high: 1605, low: 1585, close: 1588, volume: 4.5e6, amount: 7.2e9, turnover_rate: 0.0028, market: "A" },
      { symbol: "600519", name: "贵州茅台", date: "2026-04-30", open: 1588, high: 1595, low: 1570, close: 1572, volume: 6e6, amount: 9.5e9, turnover_rate: 0.0035, market: "A" },
    ]);
  });

  describe("analyzeStock", () => {
    it("returns price analysis for a stock", async () => {
      const result = await engine.analyzeStock("000001", "2026-04-28", "2026-04-30");
      expect(result.symbol).toBe("000001");
      expect(result.name).toBe("平安银行");
      expect(result.priceAnalysis.days).toBe(3);
      expect(result.priceAnalysis.changePct).toBeCloseTo(1.23, 1); // (11.50-11.36)/11.36
    });

    it("returns volume analysis", async () => {
      const result = await engine.analyzeStock("000001", "2026-04-28", "2026-04-30");
      expect(result.volumeAnalysis.avgVolume).toBeGreaterThan(0);
      expect(result.volumeAnalysis.signal).toBeDefined();
    });

    it("returns error for unknown symbol", async () => {
      const result = await engine.analyzeStock("999999", "2026-04-01", "2026-04-30");
      expect(result.error).toBe("no_data");
    });

    it("returns Chinese summary", async () => {
      const result = await engine.analyzeStock("000001", "2026-04-28", "2026-04-30");
      expect(result.summary).toContain("平安银行");
      expect(result.summary).toContain("000001");
    });
  });

  describe("analyzeMarketTrends", () => {
    it("matches keywords to stock names", async () => {
      const result = await engine.analyzeMarketTrends("银行");
      expect(result.source).toBe("real_data");
      expect(result.matchedStocks.length).toBeGreaterThanOrEqual(1);
      expect(result.matchedStocks[0].symbol).toBe("000001");
    });

    it("matches stock symbols", async () => {
      const result = await engine.analyzeMarketTrends("600519");
      expect(result.matchedStocks.length).toBeGreaterThanOrEqual(1);
    });

    it("returns no_match for unknown keywords", async () => {
      const result = await engine.analyzeMarketTrends("xyz_nonexistent_keyword_123");
      expect(result.source).toBe("no_match");
      expect(result.trends).toEqual([]);
    });
  });

  describe("scanLatest", () => {
    it("returns market breadth for latest trading day", async () => {
      const result = await engine.scanLatest("2026-04-30");
      expect(result.date).toBe("2026-04-30");
      expect(result.totalStocks).toBeGreaterThanOrEqual(2);
      expect(result.marketBreadth).toBeDefined();
      expect(typeof result.marketBreadth.avgChangePct).toBe("number");
    });
  });

  describe("Sentiment Analysis", () => {
    it("analyzes sentiment from market data", async () => {
      const mockData = [
        { sentiment: { score: 0.5 } },
        { sentiment: { score: -0.3 } },
        { sentiment: { score: 0.2 } },
      ];
      const result = await analyzeMarketSentiment(mockData);
      expect(result.average).toBeCloseTo(0.133, 2);
      expect(result.positive).toBe(2);
      expect(result.negative).toBe(1);
    });

    it("handles empty data", async () => {
      const result = await analyzeMarketSentiment([]);
      expect(result.average).toBe(0);
      expect(result.positive).toBe(0);
    });
  });

  describe("Opportunity Identification", () => {
    it("identifies opportunities from high-sentiment sources", async () => {
      const analysis = {
        sentiment: {
          source1: [0.6, 0.7, 0.8],
          source2: [-0.2, -0.1, 0],
        },
      };
      const opportunities = await identifyOpportunities(analysis);
      expect(opportunities.length).toBeGreaterThan(0);
    });
  });
});
