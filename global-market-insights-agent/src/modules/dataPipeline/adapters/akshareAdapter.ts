import axios, { AxiosInstance } from "axios";
import type { ApiResponse, DailyQuote, StockFinancials, FundFlow, LongHuRecord, StockInfo } from "../types";

const BASE_URL = "http://127.0.0.1:5001";
const RETRY_DELAYS = process.env.NODE_ENV === "test" ? [0, 0, 0] : [2000, 4000, 8000];
const TIMEOUT = 30000;

let client: AxiosInstance;

function getClient(): AxiosInstance {
  if (!client) {
    client = axios.create({ baseURL: BASE_URL, timeout: TIMEOUT });
  }
  return client;
}

async function request<T>(path: string, retries = 3): Promise<ApiResponse<T>> {
  for (let i = 0; i < retries; i++) {
    try {
      const res = await getClient().get<ApiResponse<T>>(path);
      return res.data;
    } catch (err: any) {
      if (i === retries - 1) {
        const msg = err.response?.data?.detail || err.message || String(err);
        return { status: "degraded", data: [], meta: { error: msg } };
      }
      await new Promise((r) => setTimeout(r, RETRY_DELAYS[i] ?? 8000));
    }
  }
  return { status: "degraded", data: [], meta: { error: "max retries exceeded" } };
}

export async function fetchStockList(): Promise<ApiResponse<StockInfo>> {
  return request<StockInfo>("/market/stocks");
}

export async function fetchDailyQuote(
  symbol: string,
  startDate: string,
  endDate: string
): Promise<ApiResponse<DailyQuote>> {
  const path = `/market/daily?symbol=${symbol}&start_date=${startDate}&end_date=${endDate}`;
  return request<DailyQuote>(path);
}

export async function fetchFinancials(
  symbol: string,
  reportType = "年报"
): Promise<ApiResponse<StockFinancials>> {
  const path = `/market/financials?symbol=${symbol}&report_type=${reportType}`;
  return request<StockFinancials>(path);
}

export async function fetchFundFlow(): Promise<ApiResponse<FundFlow>> {
  return request<FundFlow>("/market/fund-flow");
}

export async function fetchLongHu(date?: string): Promise<ApiResponse<LongHuRecord>> {
  const dateParam = date ? `?target_date=${date}` : "";
  return request<LongHuRecord>(`/market/longhu${dateParam}`);
}

export async function fetchHKStockQuote(
  symbol: string,
  startDate: string,
  endDate: string
): Promise<ApiResponse<DailyQuote>> {
  const path = `/market/hk-stocks?symbol=${symbol}&start_date=${startDate}&end_date=${endDate}`;
  return request<DailyQuote>(path);
}
