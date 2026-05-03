export interface DailyQuote {
  symbol: string;
  name: string;
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  amount: number;
  turnover_rate: number | null;
  market: "A" | "HK";
}

export interface StockFinancials {
  symbol: string;
  report_period: string;
  revenue: number | null;
  net_profit: number | null;
  net_profit_yoy: number | null;
  eps: number | null;
  bvps: number | null;
  roe: number | null;
  roe_diluted: number | null;
  sales_net_margin: number | null;
  debt_ratio: number | null;
  current_ratio: number | null;
  quick_ratio: number | null;
}

export interface FundFlow {
  trade_date: string;
  type: string;
  board: string;
  direction: string;
  market_status: number;
  net_buy_amount: number;
  net_inflow: number;
  daily_balance: number;
  up_count: number;
  flat_count: number;
  down_count: number;
  index_name: string;
  index_change_pct: number;
}

export interface LongHuRecord {
  symbol: string;
  name: string;
  close: number;
  change_pct: number;
  volume: number;
  amount: number;
  reason: string;
  top_buy_departments: string[];
  top_sell_departments: string[];
}

export interface StockInfo {
  symbol: string;
  name: string;
  market: "sh" | "sz";
  total_mv: number | null;
}

export interface ApiResponse<T> {
  status: "ok" | "degraded";
  data: T[];
  meta: Record<string, any>;
}

export interface FetchError {
  id?: number;
  date: string;
  endpoint: string;
  symbol?: string;
  error: string;
  created_at: string;
}
