/**
 * Client for the staff-only platform admin API (/api/v1/admin/).
 * Read-only: every call is a GET. Money arrives as decimal strings.
 */
import { api } from "@/lib/api-client";
import type { ApiPaymentDetails } from "@/lib/store-api";

export type Paginated<T> = {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
};

export type AdminOverview = {
  generated_at: string;
  vendors: number;
  customers: number;
  stores: { total: number; open: number; new_30d: number; payment_configured: number };
  products: { total: number; live: number; new_7d: number; new_30d: number };
  clicks: { total: number; last_7d: number; last_30d: number };
  orders: {
    total: number;
    paid: number;
    unpaid: number;
    last_7d: number;
    last_30d: number;
    paid_revenue: string;
    paid_revenue_30d: string;
  };
  daily: {
    date: string;
    clicks: number;
    orders: number;
    paid_revenue: string;
    new_products: number;
  }[];
};

export type AdminStore = {
  id: number;
  name: string;
  town: string;
  county: string;
  owner_email: string;
  owner_phone: string;
  attendant_phone: string;
  open: boolean;
  onboarded: boolean;
  payment_details: ApiPaymentDetails;
  product_count: number;
  live_product_count: number;
  click_count: number;
  order_count: number;
  paid_order_count: number;
  paid_revenue: string;
  created_at: string;
};

export type AdminProduct = {
  id: number;
  name: string;
  category: string;
  price: string;
  stock: number;
  status: "draft" | "published" | "archived";
  active: boolean;
  visible_in_app: boolean;
  image: string | null;
  image_emoji: string;
  store_id: number;
  store_name: string;
  click_count: number;
  created_at: string;
};

export type AdminOrder = {
  id: number;
  store_id: number;
  store_name: string;
  customer_name: string;
  customer_phone: string;
  amount: string;
  is_paid: boolean;
  paid_at: string | null;
  mpesa_code: string;
  order_type: string;
  pickup: string;
  status: string;
  items: { product_id: number; name: string; qty: number; price: string }[];
  created_at: string;
};

export type AdminStoreDetail = AdminStore & {
  latitude: number | null;
  longitude: number | null;
  updated_at: string;
  top_products: AdminProduct[];
  recent_orders: AdminOrder[];
};

export type AdminOrderSummary = {
  total: number;
  paid: number;
  unpaid: number;
  paid_revenue: string;
};

type Params = Record<string, string | number | boolean | null | undefined>;

function qs(params: Params): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== "") sp.set(k, String(v));
  }
  const s = sp.toString();
  return s ? `?${s}` : "";
}

export const fetchAdminOverview = () => api.get<AdminOverview>("/admin/overview/");

export const fetchAdminStores = (params: Params) =>
  api.get<Paginated<AdminStore>>(`/admin/stores/${qs(params)}`);

export const fetchAdminStore = (id: string | number) =>
  api.get<AdminStoreDetail>(`/admin/stores/${id}/`);

export const fetchAdminProducts = (params: Params) =>
  api.get<Paginated<AdminProduct>>(`/admin/products/${qs(params)}`);

export const fetchAdminOrders = (params: Params) =>
  api.get<Paginated<AdminOrder> & { summary: AdminOrderSummary }>(`/admin/orders/${qs(params)}`);

export const ADMIN_PAGE_SIZE = 25;

export function formatMoney(raw: string | number): string {
  const n = typeof raw === "number" ? raw : Number(raw);
  return `KES ${(Number.isFinite(n) ? n : 0).toLocaleString("en-KE", {
    maximumFractionDigits: 0,
  })}`;
}

export function formatDateTime(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("en-KE", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatDate(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-KE", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
