import { api } from "@/lib/api-client";

/** Raw row from GET /analytics/weekly-sales/ — category totals are strings. */
export type ApiWeeklySalesRow = {
  week: string;
  year: number;
  iso_week: number;
  [category: string]: string | number;
};

export type WeeklySalesRow = {
  week: string;
  year: number;
  isoWeek: number;
  Fertilizer: number;
  Seeds: number;
  "Vet Supplies": number;
  Pesticides: number;
};

const CATEGORIES = ["Fertilizer", "Seeds", "Vet Supplies", "Pesticides"] as const;

function unwrapList<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data as T[];
  if (data && typeof data === "object" && Array.isArray((data as { results?: unknown }).results)) {
    return (data as { results: T[] }).results;
  }
  return [];
}

export function apiWeeklySalesRowToRow(r: ApiWeeklySalesRow): WeeklySalesRow {
  const num = (key: (typeof CATEGORIES)[number]) => Number(r[key] ?? 0) || 0;
  return {
    week: String(r.week ?? ""),
    year: Number(r.year),
    isoWeek: Number(r.iso_week),
    Fertilizer: num("Fertilizer"),
    Seeds: num("Seeds"),
    "Vet Supplies": num("Vet Supplies"),
    Pesticides: num("Pesticides"),
  };
}

export async function fetchWeeklySales(): Promise<WeeklySalesRow[]> {
  const data = await api.get<unknown>("/analytics/weekly-sales/");
  return unwrapList<ApiWeeklySalesRow>(data).map(apiWeeklySalesRowToRow);
}

/** Raw payload from GET /analytics/app-visits/. */
export type ApiAppVisits = {
  started_count: number;
  arrived_count: number;
  arrived_today: number;
  arrived_this_week: number;
};

export type AppVisitsStats = {
  startedCount: number;
  arrivedCount: number;
  arrivedToday: number;
  arrivedThisWeek: number;
};

export function apiAppVisitsToStats(raw: ApiAppVisits): AppVisitsStats {
  return {
    startedCount: Number(raw.started_count) || 0,
    arrivedCount: Number(raw.arrived_count) || 0,
    arrivedToday: Number(raw.arrived_today) || 0,
    arrivedThisWeek: Number(raw.arrived_this_week) || 0,
  };
}

export async function fetchAppVisits(): Promise<AppVisitsStats> {
  const data = await api.get<ApiAppVisits>("/analytics/app-visits/");
  return apiAppVisitsToStats(data);
}

/**
 * Prepare rows for Recharts: keep API sort, cap at 8 most recent weeks,
 * rebuild axis labels (include year only when the visible window spans years).
 * Does not gap-fill missing weeks.
 */
export function prepareWeeklySalesChartRows(rows: WeeklySalesRow[]): WeeklySalesRow[] {
  const recent = rows.slice(-8);
  const years = new Set(recent.map((r) => r.year));
  const multiYear = years.size > 1;
  return recent.map((r) => ({
    ...r,
    week: multiYear ? `Wk ${r.isoWeek} · ${r.year}` : `Wk ${r.isoWeek}`,
  }));
}

/** Raw payload from GET /analytics/product-clicks/. */
export type ApiProductClicks = {
  total_clicks: number;
  clicks_today: number;
  clicks_last_7_days: number;
  top_products: {
    product_id: number;
    name: string;
    image_emoji: string;
    image: string | null;
    clicks_total: number;
    clicks_last_7_days: number;
  }[];
};

export type ProductClickStats = {
  total: number;
  today: number;
  last7Days: number;
  topProducts: {
    id: string;
    name: string;
    emoji: string;
    imageUrl: string | null;
    total: number;
    last7Days: number;
  }[];
};

export async function fetchProductClicks(): Promise<ProductClickStats> {
  const raw = await api.get<ApiProductClicks>("/analytics/product-clicks/");
  return {
    total: Number(raw.total_clicks) || 0,
    today: Number(raw.clicks_today) || 0,
    last7Days: Number(raw.clicks_last_7_days) || 0,
    topProducts: (raw.top_products ?? []).map((p) => ({
      id: String(p.product_id),
      name: p.name,
      emoji: p.image_emoji || "📦",
      imageUrl: p.image ?? null,
      total: Number(p.clicks_total) || 0,
      last7Days: Number(p.clicks_last_7_days) || 0,
    })),
  };
}
