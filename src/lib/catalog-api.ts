import { api } from "@/lib/api-client";

/** "draft" = hidden from the mobile app by the vendor. There is no review step. */
export type ProductPublicationStatus = "draft" | "published" | "archived";

/** Response shape from catalog product endpoints. */
export type ApiProduct = {
  id: number;
  /** Optional for compatibility with older API responses. */
  status?: ProductPublicationStatus | "pending";
  name: string;
  category: string;
  description: string;
  manufacturer?: string;
  sku?: string;
  /** DRF DecimalField serializes as a string, e.g. "4850.00". */
  price: string;
  stock: number;
  expiry: string | null;
  image_emoji: string;
  /** Cover image URL (first of images), or null. */
  image: string | null;
  /** Ordered gallery URLs. */
  images?: string[];
  active: boolean;
  /** Taps on this product in the customer mobile app (all time). */
  click_count?: number;
  created_at: string;
  updated_at: string;
};

/** Fields accepted on create/update (no id / store). */
export type ProductWriteBody = {
  name: string;
  category: string;
  description: string;
  manufacturer: string;
  sku: string;
  price: number;
  stock: number;
  expiry: string | null;
  /** Local emoji fallback shown in the portal when no photo is present. */
  image: string;
  active: boolean;
  /** Ordered public image URLs after R2 upload. */
  images: string[];
  /**
   * On edit, PATCH omits `images`/`image` unless the user changed photos in this session.
   */
  imagesTouched?: boolean;
};

export type CsvImportResult = {
  created: number;
  skipped_duplicates?: number;
  skipped_names?: string[];
  products: ApiProduct[];
};

function normalizeStatus(status: ApiProduct["status"] | undefined): ProductPublicationStatus {
  if (status === "published" || status === "archived" || status === "draft") return status;
  // Legacy pending → draft for older API payloads.
  return "draft";
}

export function apiProductToProduct(p: ApiProduct) {
  const images =
    Array.isArray(p.images) && p.images.length > 0
      ? p.images.filter((u): u is string => typeof u === "string" && u.trim().length > 0)
      : p.image
        ? [p.image]
        : [];
  return {
    id: String(p.id),
    status: normalizeStatus(p.status),
    name: p.name ?? "",
    category: p.category,
    description: p.description ?? "",
    manufacturer: p.manufacturer ?? "",
    sku: p.sku ?? "",
    price: Number(p.price),
    stock: Number(p.stock),
    expiry: p.expiry ?? null,
    image: p.image_emoji || "📦",
    imageUrl: images[0] ?? p.image ?? null,
    images,
    active: Boolean(p.active),
    clicks: Number(p.click_count ?? 0) || 0,
  };
}

export function productToApiCreateBody(p: ProductWriteBody): Record<string, unknown> {
  const expiry = p.expiry && String(p.expiry).trim() ? String(p.expiry).trim() : null;
  const images = p.images.map((u) => u.trim()).filter(Boolean);
  return {
    name: p.name,
    category: p.category,
    description: p.description,
    manufacturer: p.manufacturer.trim(),
    sku: p.sku.trim(),
    price: p.price,
    stock: p.stock,
    expiry,
    image_emoji: p.image,
    active: p.active,
    images,
    image: images[0] ?? null,
  };
}

export function productToApiPatchBody(p: ProductWriteBody): Record<string, unknown> {
  const base = productToApiCreateBody(p);
  if (!p.imagesTouched) {
    const { image: _i, images: _imgs, ...rest } = base;
    return rest;
  }
  return base;
}

function unwrapProductList(data: unknown): ApiProduct[] {
  if (Array.isArray(data)) return data as ApiProduct[];
  if (data && typeof data === "object" && Array.isArray((data as { results?: unknown }).results)) {
    return (data as { results: ApiProduct[] }).results;
  }
  return [];
}

export async function fetchProducts(): Promise<ApiProduct[]> {
  const data = await api.get<unknown>("/products/");
  return unwrapProductList(data);
}

export async function createProduct(p: ProductWriteBody): Promise<ApiProduct> {
  return api.post<ApiProduct>("/products/", productToApiCreateBody(p));
}

export async function updateProduct(id: string | number, p: ProductWriteBody): Promise<ApiProduct> {
  return api.patch<ApiProduct>(`/products/${id}/`, productToApiPatchBody(p));
}

export async function deleteProductApi(id: string | number): Promise<void> {
  await api.delete(`/products/${id}/`);
}

export async function toggleProductActive(id: string | number): Promise<ApiProduct> {
  return api.post<ApiProduct>(`/products/${id}/toggle/`);
}

export async function publishProduct(id: string | number): Promise<ApiProduct> {
  return api.post<ApiProduct>(`/products/${id}/publish/`);
}

export async function unpublishProduct(id: string | number): Promise<ApiProduct> {
  return api.post<ApiProduct>(`/products/${id}/unpublish/`);
}

export async function archiveProduct(id: string | number): Promise<ApiProduct> {
  return api.post<ApiProduct>(`/products/${id}/archive/`);
}

export async function importProductsCsv(file: File): Promise<CsvImportResult> {
  const form = new FormData();
  form.append("file", file);
  // Do not set Content-Type — api-client leaves it unset so the browser adds the boundary.
  return api.post<CsvImportResult>("/products/import/", form);
}
