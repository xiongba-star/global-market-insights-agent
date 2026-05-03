process.env.NODE_ENV = "test";

const mockGet = jest.fn();

jest.mock("axios", () => ({
  create: jest.fn(() => ({
    get: mockGet,
  })),
}));

import { fetchDailyQuote, fetchFundFlow, fetchLongHu } from "../../src/modules/dataPipeline/adapters/akshareAdapter";

describe("AkshareAdapter", () => {
  beforeEach(() => {
    mockGet.mockClear();
  });

  describe("fetchDailyQuote", () => {
    it("returns data on success", async () => {
      mockGet.mockResolvedValueOnce({
        data: {
          status: "ok",
          data: [{ symbol: "000001", date: "2026-04-30", open: 11, close: 11.5, high: 11.6, low: 10.9, volume: 1e8, amount: 1.1e9, turnover_rate: 0.005 }],
          meta: { count: 1 },
        },
      });

      const res = await fetchDailyQuote("000001", "2026-04-01", "2026-04-30");
      expect(res.status).toBe("ok");
      expect(res.data[0].close).toBe(11.5);
    });

    it("returns degraded on error", async () => {
      mockGet.mockRejectedValueOnce(new Error("ECONNREFUSED"));

      const res = await fetchDailyQuote("000001", "2026-04-01", "2026-04-30");
      expect(res.status).toBe("degraded");
      expect(res.data).toEqual([]);
    });
  });

  describe("fetchFundFlow", () => {
    it("calls correct URL", async () => {
      mockGet.mockResolvedValueOnce({ data: { status: "ok", data: [], meta: {} } });

      await fetchFundFlow();
      expect(mockGet).toHaveBeenCalledWith("/market/fund-flow");
    });
  });

  describe("fetchLongHu", () => {
    it("appends date param", async () => {
      mockGet.mockResolvedValueOnce({ data: { status: "ok", data: [], meta: {} } });

      await fetchLongHu("2026-04-30");
      expect(mockGet).toHaveBeenCalledWith("/market/longhu?target_date=2026-04-30");
    });
  });

  describe("retry logic", () => {
    it("retries on failure", async () => {
      mockGet
        .mockRejectedValueOnce(new Error("timeout"))
        .mockRejectedValueOnce(new Error("timeout"))
        .mockResolvedValueOnce({
          data: { status: "ok", data: [{ symbol: "000001", date: "2026-04-30", open: 11, close: 11.3 }], meta: {} },
        });

      const res = await fetchDailyQuote("000001", "2026-04-01", "2026-04-30");
      expect(res.status).toBe("ok");
      expect(mockGet).toHaveBeenCalledTimes(3);
    });
  });
});
