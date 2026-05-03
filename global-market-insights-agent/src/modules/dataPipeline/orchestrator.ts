import cron, { ScheduledTask } from "node-cron";
import {
  fetchStockList,
  fetchDailyQuote,
  fetchFinancials,
  fetchFundFlow,
  fetchLongHu,
  fetchHKStockQuote,
} from "./adapters/akshareAdapter";
import {
  upsertStocks,
  getStockList,
  upsertDailyQuotes,
  getLatestDate,
  upsertFinancials,
  upsertFundFlows,
  upsertLongHuRecords,
  logFetchError,
} from "./cache/cacheManager";
import type { DailyQuote } from "./types";

const HK_STOCKS = ["00700", "09988", "00388", "00941", "03690", "01299", "02318", "01810"];

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

function daysAgo(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().slice(0, 10);
}

async function pullWithConcurrency<T>(
  items: T[],
  fn: (item: T) => Promise<void>,
  concurrency = 5
): Promise<{ ok: number; fail: number }> {
  let ok = 0;
  let fail = 0;
  const queue = [...items];

  async function worker() {
    while (queue.length > 0) {
      const item = queue.shift()!;
      try {
        await fn(item);
        ok++;
      } catch {
        fail++;
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, () => worker()));
  return { ok, fail };
}

export async function refreshStockList(): Promise<void> {
  console.log("[Pipeline] Refreshing stock list...");
  const res = await fetchStockList();
  if (res.status === "ok" && res.data.length > 0) {
    upsertStocks(res.data);
    console.log(`[Pipeline] Stock list updated: ${res.data.length} stocks`);
  } else {
    console.error("[Pipeline] Failed to refresh stock list:", res.meta?.error);
    logFetchError(today(), "stock-list", res.meta?.error || "unknown");
  }
}

export async function pullDailyQuotes(): Promise<void> {
  const stocks = getStockList();
  if (stocks.length === 0) {
    console.log("[Pipeline] No stocks in DB, pulling stock list first...");
    await refreshStockList();
    return;
  }

  const endDate = today();
  const startDate = daysAgo(7); // grab up to 7 days to fill gaps

  console.log(`[Pipeline] Pulling daily quotes for ${stocks.length} stocks...`);
  let totalRecords = 0;

  const { ok, fail } = await pullWithConcurrency(stocks, async (stock) => {
    const latest = getLatestDate(stock.symbol);
    const fetchStart = latest || startDate;
    if (fetchStart >= endDate) return; // already up to date

    const res = await fetchDailyQuote(stock.symbol, fetchStart, endDate);
    if (res.status === "ok" && res.data.length > 0) {
      const quotes: DailyQuote[] = res.data.map((q) => ({
        ...q,
        name: stock.name,
        market: "A" as const,
      }));
      const n = upsertDailyQuotes(quotes);
      totalRecords += n;
    } else if (res.status === "degraded") {
      logFetchError(today(), "daily-quote", res.meta?.error, stock.symbol);
    }
  });

  console.log(`[Pipeline] Daily quotes done: ${totalRecords} records (ok: ${ok}, fail: ${fail})`);
}

export async function pullHKQuotes(): Promise<void> {
  const endDate = today();
  const startDate = daysAgo(7);

  console.log(`[Pipeline] Pulling HK quotes for ${HK_STOCKS.length} stocks...`);

  for (const symbol of HK_STOCKS) {
    const res = await fetchHKStockQuote(symbol, startDate, endDate);
    if (res.status === "ok" && res.data.length > 0) {
      const quotes: DailyQuote[] = res.data.map((q) => ({
        ...q,
        symbol,
        market: "HK" as const,
      }));
      const n = upsertDailyQuotes(quotes);
      console.log(`  ${symbol}: ${n} records`);
    } else {
      logFetchError(today(), "hk-quote", res.meta?.error, symbol);
    }
  }
}

export async function pullFundFlow(): Promise<void> {
  console.log("[Pipeline] Pulling fund flow...");
  const res = await fetchFundFlow();
  if (res.status === "ok" && res.data.length > 0) {
    const n = upsertFundFlows(res.data);
    console.log(`[Pipeline] Fund flow updated: ${n} records`);
  } else {
    logFetchError(today(), "fund-flow", res.meta?.error || "unknown");
  }
}

export async function pullLongHu(): Promise<void> {
  const targetDate = today();
  console.log(`[Pipeline] Pulling longhu board for ${targetDate}...`);
  const res = await fetchLongHu(targetDate);
  if (res.status === "ok" && res.data.length > 0) {
    const n = upsertLongHuRecords(res.data, targetDate);
    console.log(`[Pipeline] Longhu updated: ${n} records`);
  } else {
    logFetchError(today(), "longhu", res.meta?.error || "unknown");
  }
}

export async function pullFinancials(): Promise<void> {
  const stocks = getStockList();
  if (stocks.length === 0) return;

  console.log(`[Pipeline] Pulling financials for ${stocks.length} stocks (weekend refresh)...`);

  for (const reportType of ["年报", "中报", "一季报", "三季报"]) {
    const { ok, fail } = await pullWithConcurrency(stocks, async (stock) => {
      const res = await fetchFinancials(stock.symbol, reportType);
      if (res.status === "ok" && res.data.length > 0) {
        const items = res.data.map((f) => ({ ...f, symbol: stock.symbol }));
        upsertFinancials(items);
      } else if (res.status === "degraded") {
        logFetchError(today(), `financials-${reportType}`, res.meta?.error, stock.symbol);
      }
    });
    console.log(`  ${reportType}: ok=${ok} fail=${fail}`);
  }
}

export async function runFullPipeline(): Promise<void> {
  console.log(`\n=== Pipeline started at ${new Date().toISOString()} ===`);
  try {
    await pullDailyQuotes();
    await pullHKQuotes();
    await pullFundFlow();
    await pullLongHu();

    // Financials only on weekends (Sunday = 0, Saturday = 6)
    const day = new Date().getDay();
    if (day === 0) {
      await pullFinancials();
    }

    console.log(`=== Pipeline completed at ${new Date().toISOString()} ===\n`);
  } catch (err: any) {
    console.error("[Pipeline] Fatal error:", err.message);
    logFetchError(today(), "pipeline", err.message);
  }
}

export function startScheduler(): ScheduledTask[] {
  const jobs: ScheduledTask[] = [];

  // A-share market closes 15:00, pull at 15:30 Mon-Fri
  jobs.push(
    cron.schedule("30 15 * * 1-5", async () => {
      console.log("[Cron] Triggered: A-share daily pull");
      await pullDailyQuotes();
      await pullFundFlow();
      await pullLongHu();
    })
  );

  // HK market closes 16:00, pull at 16:30 Mon-Fri
  jobs.push(
    cron.schedule("30 16 * * 1-5", async () => {
      console.log("[Cron] Triggered: HK daily pull");
      await pullHKQuotes();
    })
  );

  // Financials refresh: Sunday 10:00
  jobs.push(
    cron.schedule("0 10 * * 0", async () => {
      console.log("[Cron] Triggered: Financials refresh");
      await pullFinancials();
    })
  );

  console.log("[Pipeline] Scheduler started (A-share 15:30, HK 16:30, Financials Sun 10:00)");
  return jobs;
}
