import { api } from "@/lib/api-client";

export type PaymentMethod = "till" | "paybill" | "send_money";

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  till: "M-Pesa Buy Goods (Till)",
  paybill: "M-Pesa Paybill",
  send_money: "M-Pesa Send Money / Pochi",
};

/** Customer-facing checkout details, exactly as the mobile app receives them. */
export type ApiPaymentDetails = {
  method: PaymentMethod;
  method_label: string;
  account_name: string;
  till_number: string;
  paybill_number: string;
  account_number: string;
  phone_number: string;
  configured: boolean;
};

/** Response shape from GET/PATCH /store/. */
export type ApiStore = {
  id: number;
  name: string;
  town: string;
  county: string;
  till: string;
  attendant_phone: string;
  latitude?: number | null;
  longitude?: number | null;
  open: boolean;
  onboarded: boolean;
  payment_method?: PaymentMethod;
  paybill_number?: string;
  paybill_account?: string;
  mpesa_phone?: string;
  payment_account_name?: string;
  payment_details?: ApiPaymentDetails;
  created_at?: string;
  updated_at?: string;
};

/** UI-facing store profile (camelCase for attendant phone). */
export type StoreProfile = {
  name: string;
  town: string;
  county: string;
  till: string;
  attendantPhone: string;
  /** Optional map pin for customer Get Directions / arrival. */
  latitude: number | null;
  longitude: number | null;
  open: boolean;
  onboarded: boolean;
  paymentMethod: PaymentMethod;
  paybillNumber: string;
  paybillAccount: string;
  mpesaPhone: string;
  paymentAccountName: string;
  /** True once the active payment method has its required number set. */
  paymentConfigured: boolean;
};

export const emptyStoreProfile = (): StoreProfile => ({
  name: "",
  town: "",
  county: "",
  till: "",
  attendantPhone: "",
  latitude: null,
  longitude: null,
  open: true,
  onboarded: false,
  paymentMethod: "till",
  paybillNumber: "",
  paybillAccount: "",
  mpesaPhone: "",
  paymentAccountName: "",
  paymentConfigured: false,
});

export function apiStoreToProfile(store: ApiStore): StoreProfile {
  return {
    name: store.name ?? "",
    town: store.town ?? "",
    county: store.county ?? "",
    till: store.till ?? "",
    attendantPhone: store.attendant_phone ?? "",
    latitude: store.latitude ?? null,
    longitude: store.longitude ?? null,
    open: Boolean(store.open),
    onboarded: Boolean(store.onboarded),
    paymentMethod: store.payment_method ?? "till",
    paybillNumber: store.paybill_number ?? "",
    paybillAccount: store.paybill_account ?? "",
    mpesaPhone: store.mpesa_phone ?? "",
    paymentAccountName: store.payment_account_name ?? "",
    paymentConfigured: store.payment_details?.configured ?? Boolean(store.till),
  };
}

export function profilePatchToBody(patch: Partial<StoreProfile>): Record<string, unknown> {
  const body: Record<string, unknown> = {};
  if (patch.name !== undefined) body.name = patch.name;
  if (patch.town !== undefined) body.town = patch.town;
  if (patch.county !== undefined) body.county = patch.county;
  if (patch.till !== undefined) body.till = patch.till;
  if (patch.attendantPhone !== undefined) body.attendant_phone = patch.attendantPhone;
  if (patch.latitude !== undefined) body.latitude = patch.latitude;
  if (patch.longitude !== undefined) body.longitude = patch.longitude;
  if (patch.open !== undefined) body.open = patch.open;
  if (patch.onboarded !== undefined) body.onboarded = patch.onboarded;
  if (patch.paymentMethod !== undefined) body.payment_method = patch.paymentMethod;
  if (patch.paybillNumber !== undefined) body.paybill_number = patch.paybillNumber;
  if (patch.paybillAccount !== undefined) body.paybill_account = patch.paybillAccount;
  if (patch.mpesaPhone !== undefined) body.mpesa_phone = patch.mpesaPhone;
  if (patch.paymentAccountName !== undefined) body.payment_account_name = patch.paymentAccountName;
  return body;
}

export async function fetchStore(): Promise<ApiStore> {
  return api.get<ApiStore>("/store/");
}

export async function patchStore(patch: Partial<StoreProfile>): Promise<ApiStore> {
  return api.patch<ApiStore>("/store/", profilePatchToBody(patch));
}

/** One-line summary of what customers pay to, e.g. "Paybill 522522 · Acc PAYAGRO". */
export function paymentSummary(p: StoreProfile): string {
  if (p.paymentMethod === "paybill") {
    if (!p.paybillNumber) return "";
    return `Paybill ${p.paybillNumber}${p.paybillAccount ? ` · Acc ${p.paybillAccount}` : ""}`;
  }
  if (p.paymentMethod === "send_money") return p.mpesaPhone ? `M-Pesa ${p.mpesaPhone}` : "";
  return p.till ? `Till ${p.till}` : "";
}
