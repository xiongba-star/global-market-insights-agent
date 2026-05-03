import { getQuotes, getStockList, getLatestQuotes, getFinancials, getFundFlows, getLongHuRecords } from "./dataPipeline/cache/cacheManager";
import type { DailyQuote, StockFinancials } from "./dataPipeline/types";

export class MarketAnalysisEngine {
  /**
   * Analyze a specific stock with real data from SQLite.
   */
  async analyzeStock(symbol: string, startDate: string, endDate: string): Promise<any> {
    const quotes = getQuotes(symbol, startDate, endDate);
    if (quotes.length === 0) {
      return { symbol, error: "no_data", message: `No data for ${symbol} in ${startDate} ~ ${endDate}` };
    }

    const financials = getFinancials(symbol);

    return {
      symbol,
      name: quotes[0].name,
      period: { start: startDate, end: endDate },
      priceAnalysis: this._analyzePrices(quotes),
      volumeAnalysis: this._analyzeVolume(quotes),
      fundamentals: financials.length > 0 ? this._summarizeFinancials(financials) : null,
      summary: this._generateSummary(quotes, financials),
    };
  }

  /**
   * Scan the latest trading day for top movers and anomalies.
   */
  async scanLatest(date?: string): Promise<any> {
    const targetDate = date || this._latestTradingDay();
    const quotes = getLatestQuotes(targetDate);
    if (quotes.length === 0) {
      return { date: targetDate, error: "no_data" };
    }

    const sorted = [...quotes].sort((a, b) => Math.abs(b.close - b.open) / b.open - Math.abs(a.close - a.open) / a.open);
    const gainers = [...quotes].filter((q) => (q.close - q.open) / q.open > 0.05).sort((a, b) => (b.close - b.open) / b.open - (a.close - a.open) / a.open);
    const losers = [...quotes].filter((q) => (q.close - q.open) / q.open < -0.05).sort((a, b) => (a.close - a.open) / a.open - (b.close - b.open) / b.open);
    const highVolume = [...quotes].sort((a, b) => b.volume - a.volume).slice(0, 20);

    const avgChange = quotes.reduce((s, q) => s + (q.close - q.open) / q.open, 0) / quotes.length;

    return {
      date: targetDate,
      totalStocks: quotes.length,
      marketBreadth: {
        avgChangePct: +(avgChange * 100).toFixed(2),
        gainers: gainers.length,
        losers: losers.length,
        flat: quotes.length - gainers.length - losers.length,
      },
      topGainers: gainers.slice(0, 10).map((q) => this._quoteSummary(q)),
      topLosers: losers.slice(0, 10).map((q) => this._quoteSummary(q)),
      topVolume: highVolume.slice(0, 10).map((q) => this._quoteSummary(q)),
    };
  }

  /**
   * Market overview combining prices, fund flows, and longhu board.
   */
  async marketOverview(date?: string): Promise<any> {
    const targetDate = date || this._latestTradingDay();
    const scan = await this.scanLatest(targetDate);
    const fundFlows = getFundFlows(targetDate);
    const longhu = getLongHuRecords(targetDate);

    const fundSummary = fundFlows.length > 0
      ? fundFlows.map((f) => ({
          board: f.board,
          direction: f.direction,
          netInflow: f.net_inflow,
          netBuyAmount: f.net_buy_amount,
          marketStatus: f.market_status === 3 ? "closed" : "open",
        }))
      : null;

    return {
      date: targetDate,
      marketBreadth: scan.marketBreadth,
      fundFlows: fundSummary,
      longhuCount: longhu.length,
      longhuTop5: longhu.slice(0, 5).map((r) => ({
        symbol: r.symbol,
        name: r.name,
        close: r.close,
        changePct: r.change_pct,
        reason: r.reason,
      })),
    };
  }

  /**
   * Legacy-compatible: analyze market trends from query keywords.
   * Now maps keywords to real stock data when possible.
   */
  async analyzeMarketTrends(query: string, _regions: string[] = ["global"]): Promise<any> {
    const keywords = query.toLowerCase().split(/[\s,]+/).filter((k) => k.length > 1);
    const stocks = getStockList();

    // Try to match keywords to stock names or symbols
    const matched = stocks.filter((s) =>
      keywords.some((kw) => s.name.includes(kw) || s.symbol.includes(kw))
    );

    if (matched.length > 0) {
      const endDate = new Date().toISOString().slice(0, 10);
      const startDate = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);

      const analyses = await Promise.all(
        matched.slice(0, 10).map((s) => this.analyzeStock(s.symbol, startDate, endDate))
      );

      const sentiments = analyses
        .filter((a) => !a.error)
        .map((a) => ({
          source: a.symbol,
          symbol: a.symbol,
          name: a.name,
          score: (a.priceAnalysis?.changePct || 0) / 10,
          trend: a.priceAnalysis?.trend || "neutral",
        }));

      return {
        source: "real_data",
        query,
        matchedStocks: matched.slice(0, 10).map((s) => ({ symbol: s.symbol, name: s.name })),
        analyses,
        sentiment: {
          direct_analysis: sentiments.map((s) => s.score),
          details: sentiments,
        },
        trends: analyses.filter((a) => !a.error).map((a) => ({
          source: "market_data",
          title: `${a.name} (${a.symbol})`,
          sentiment: (a.priceAnalysis?.changePct || 0) / 10,
          keywords: [{ word: a.symbol, count: a.priceAnalysis?.days || 0 }, { word: a.priceAnalysis?.trend || "neutral", count: 1 }],
          publishedAt: new Date().toISOString(),
        })),
        competitors: [],
        opportunities: [],
        risks: [],
      };
    }

    // Fallback: return empty, no more fake data
    return {
      source: "no_match",
      query,
      trends: [],
      sentiment: { direct_analysis: [] },
      competitors: [],
      opportunities: [],
      risks: [],
    };
  }

  // ─── Private helpers ───

  private _latestTradingDay(): string {
    const row = require("./dataPipeline/cache/cacheManager").getLatestQuotes;
    // Find most recent date that has data
    const today = new Date().toISOString().slice(0, 10);
    const quotes = getLatestQuotes(today);
    if (quotes.length > 0) return today;
    // Walk backwards up to 7 days
    for (let i = 1; i <= 7; i++) {
      const d = new Date(Date.now() - i * 86400000).toISOString().slice(0, 10);
      const q = getLatestQuotes(d);
      if (q.length > 0) return d;
    }
    return today; // fallback
  }

  private _analyzePrices(quotes: DailyQuote[]): any {
    if (quotes.length < 2) {
      return { trend: "insufficient_data", days: quotes.length };
    }

    const first = quotes[0];
    const last = quotes[quotes.length - 1];
    const changePct = +(((last.close - first.close) / first.close) * 100).toFixed(2);
    const dayChanges = quotes.map((q) => +(((q.close - q.open) / q.open) * 100).toFixed(2));
    const avgDailyChange = +(dayChanges.reduce((a, b) => a + b, 0) / dayChanges.length).toFixed(2);

    const highs = quotes.map((q) => q.high);
    const lows = quotes.map((q) => q.low);
    const periodHigh = Math.max(...highs);
    const periodLow = Math.min(...lows);
    const rangeFromHigh = +(((last.close - periodHigh) / periodHigh) * 100).toFixed(2);
    const rangeFromLow = +(((last.close - periodLow) / periodLow) * 100).toFixed(2);

    // Simple trend detection
    const upDays = dayChanges.filter((c) => c > 0).length;
    let trend: string;
    if (changePct > 5) trend = "strong_up";
    else if (changePct > 1) trend = "up";
    else if (changePct < -5) trend = "strong_down";
    else if (changePct < -1) trend = "down";
    else trend = "sideways";

    return {
      trend,
      days: quotes.length,
      firstClose: first.close,
      lastClose: last.close,
      changePct,
      avgDailyChangePct: avgDailyChange,
      periodHigh,
      periodLow,
      rangeFromHighPct: rangeFromHigh,
      rangeFromLowPct: rangeFromLow,
      upDays,
      downDays: dayChanges.filter((c) => c < 0).length,
      flatDays: dayChanges.filter((c) => c === 0).length,
    };
  }

  private _analyzeVolume(quotes: DailyQuote[]): any {
    const volumes = quotes.map((q) => q.volume);
    const amounts = quotes.map((q) => q.amount);
    const avgVolume = volumes.reduce((a, b) => a + b, 0) / volumes.length;
    const avgAmount = amounts.reduce((a, b) => a + b, 0) / amounts.length;
    const lastVol = volumes[volumes.length - 1];
    const volRatio = lastVol / avgVolume;

    let signal: string;
    if (volRatio > 2) signal = "extreme_high";
    else if (volRatio > 1.5) signal = "high";
    else if (volRatio < 0.5) signal = "low";
    else signal = "normal";

    return { avgVolume, avgAmount, lastVolume: lastVol, volRatio: +volRatio.toFixed(2), signal };
  }

  private _summarizeFinancials(financials: StockFinancials[]): any {
    const latest = financials[0];
    return {
      reportPeriod: latest.report_period,
      revenue: latest.revenue,
      netProfit: latest.net_profit,
      eps: latest.eps,
      bvps: latest.bvps,
      roe: latest.roe,
      debtRatio: latest.debt_ratio,
      netProfitYoy: latest.net_profit_yoy,
      revenueYoy: (latest as any).revenue_yoy,
    };
  }

  private _generateSummary(quotes: DailyQuote[], financials: StockFinancials[]): string {
    const prices = this._analyzePrices(quotes);
    const parts = [`${quotes[0].name} (${quotes[0].symbol})`];

    if (prices.trend) {
      const trendLabels: Record<string, string> = {
        strong_up: "强势上涨",
        up: "温和上涨",
        strong_down: "大幅下跌",
        down: "小幅下跌",
        sideways: "横盘震荡",
      };
      parts.push(`近${prices.days}个交易日${trendLabels[prices.trend] || prices.trend}，累计${prices.changePct > 0 ? "+" : ""}${prices.changePct}%`);
    }

    if (financials.length > 0) {
      const f = financials[0];
      if (f.roe != null) parts.push(`ROE: ${f.roe}%`);
      if (f.eps != null) parts.push(`EPS: ${f.eps}`);
    }

    return parts.join("，") + "。";
  }

  private _quoteSummary(q: DailyQuote): any {
    return {
      symbol: q.symbol,
      name: q.name,
      open: q.open,
      close: q.close,
      high: q.high,
      low: q.low,
      changePct: +(((q.close - q.open) / q.open) * 100).toFixed(2),
      volume: q.volume,
      amount: q.amount,
    };
  }

  clearCache(): void {
    // SQLite-backed — cache is the database itself, no-op.
  }
}

export const analyzeMarketSentiment = async (data: any[]): Promise<any> => {
  const summary = {
    average: 0,
    positive: 0,
    negative: 0,
    neutral: 0,
    distribution: {} as Record<string, number>,
  };

  if (!data || data.length === 0) return summary;

  let totalScore = 0;
  for (const item of data) {
    const score = typeof item.sentiment === "number" ? item.sentiment : item.sentiment?.score ?? 0;
    totalScore += score;
    if (score > 0) summary.positive++;
    else if (score < 0) summary.negative++;
    else summary.neutral++;
    const bucket = Math.floor(score * 10) * 10;
    summary.distribution[`${bucket}`] = (summary.distribution[`${bucket}`] || 0) + 1;
  }
  summary.average = totalScore / data.length;
  return summary;
};

export const identifyOpportunities = async (analysis: any): Promise<any[]> => {
  const opportunities: any[] = [];
  if (analysis.sentiment) {
    for (const [source, scores] of Object.entries(analysis.sentiment)) {
      if (Array.isArray(scores) && scores.length > 0) {
        const avgScore = scores.reduce((a: number, b: number) => a + b, 0) / scores.length;
        if (avgScore > 0.5) {
          opportunities.push({ source, reason: "High positive sentiment", score: avgScore, type: "sentiment_opportunity" });
        }
      }
    }
  }
  return opportunities;
};

export default MarketAnalysisEngine;
