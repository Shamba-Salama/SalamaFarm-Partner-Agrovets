import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Archive,
  ArrowUpDown,
  MousePointerClick,
  Package,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";

import { PortalLayout } from "@/components/portal/PortalLayout";
import {
  PortalEmptyState,
  PortalListSkeleton,
  PortalTableSkeleton,
} from "@/components/portal/PortalEmptyState";
import { ProductGalleryPicker } from "@/components/portal/ProductGalleryPicker";
import { ProductImagesField } from "@/components/portal/ProductImagesField";
import { CsvImportDialog } from "@/components/portal/CsvImportDialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  CATEGORIES,
  daysUntil,
  formatKES,
  stockStatus,
  usePortal,
  type Category,
  type Product,
} from "@/lib/portal-store";
import type { ProductPublicationStatus, ProductWriteBody } from "@/lib/catalog-api";
import { ApiError } from "@/lib/api-client";
import { formatApiError } from "@/lib/format-api-error";
import { galleryItemToFile, type GalleryItem } from "@/lib/product-gallery";
import { uploadImage } from "@/lib/upload-image";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/inventory")({
  head: () => ({
    meta: [
      { title: "Product Inventory | SalamaFarm Partner Agrovets" },
      {
        name: "description",
        content:
          "Add, edit and track agrovet stock levels, expiry dates and prices in KES from one inventory table.",
      },
      { property: "og:title", content: "Product Inventory | SalamaFarm Partner Agrovets" },
      {
        property: "og:description",
        content: "Full inventory management for fertilizer, seeds, vet supplies and pesticides.",
      },
    ],
  }),
  component: InventoryPage,
});

const emptyDraft = (): ProductWriteBody => ({
  name: "",
  category: "Fertilizer",
  description: "",
  manufacturer: "",
  sku: "",
  price: 0,
  stock: 0,
  expiry: null,
  image: "🧺",
  active: true,
  images: [],
  imagesTouched: false,
});

type ConfirmAction = "publish" | "unpublish" | "archive" | "delete" | "toggle";

function confirmCopy(action: ConfirmAction, p: Product) {
  switch (action) {
    case "publish":
      return {
        title: "Show in the app?",
        body: `${p.name} will be visible to farmers in the SalamaFarm mobile app straight away.`,
        cta: "Show in app",
        destructive: false,
      };
    case "unpublish":
      return {
        title: "Hide from the app?",
        body: `${p.name} will be hidden from the SalamaFarm mobile app. It stays in your inventory and you can show it again any time.`,
        cta: "Hide",
        destructive: false,
      };
    case "archive":
      return {
        title: "Archive product?",
        body: `${p.name} will be archived and hidden from the marketplace.`,
        cta: "Archive",
        destructive: false,
      };
    case "toggle":
      return p.active
        ? {
            title: "Deactivate product?",
            body: `${p.name} will be marked inactive and hidden from farmers until you turn it back on.`,
            cta: "Deactivate",
            destructive: false,
          }
        : {
            title: "Activate product?",
            body: `${p.name} will be marked active again.`,
            cta: "Activate",
            destructive: false,
          };
    case "delete":
      return {
        title: "Delete product?",
        body: `${p.name} will be permanently removed from your inventory. This cannot be undone.`,
        cta: "Delete",
        destructive: true,
      };
  }
}

type DrawerState =
  | { mode: "create"; draft: ProductWriteBody }
  | { mode: "edit"; id: string; draft: ProductWriteBody };

type StatusFilter = "all" | ProductPublicationStatus;

function productToDraft(p: Product): ProductWriteBody {
  const images = p.images?.length ? [...p.images] : p.imageUrl ? [p.imageUrl] : [];
  return {
    name: p.name,
    category: p.category,
    description: p.description,
    manufacturer: p.manufacturer ?? "",
    sku: p.sku ?? "",
    price: p.price,
    stock: p.stock,
    expiry: p.expiry,
    image: p.image,
    active: p.active,
    images,
    imagesTouched: false,
  };
}

function InventoryPage() {
  const {
    products,
    productsLoading,
    createProductEntry,
    updateProductEntry,
    removeProduct,
    toggleProduct,
    publishProduct,
    unpublishProduct,
    archiveProduct,
  } = usePortal();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<"all" | Category>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [sortAsc, setSortAsc] = useState(true);
  const [drawer, setDrawer] = useState<DrawerState | null>(null);
  const [csvOpen, setCsvOpen] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirm, setConfirm] = useState<{ action: ConfirmAction; product: Product } | null>(null);

  const runConfirmed = () => {
    if (!confirm) return;
    const { action, product } = confirm;
    setConfirm(null);
    if (action === "delete") void onDelete(product);
    else if (action === "toggle") void onToggle(product);
    else if (action === "archive") void onArchive(product);
    else void onPublicationAction(product, action);
  };

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = products.filter((p) => {
      const matchesCategory = category === "all" || p.category === category;
      const matchesStatus = statusFilter === "all" || p.status === statusFilter;
      const matchesQuery =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.manufacturer.toLowerCase().includes(q);
      return matchesCategory && matchesStatus && matchesQuery;
    });
    return [...filtered].sort((a, b) =>
      sortAsc ? a.name.localeCompare(b.name) : b.name.localeCompare(a.name),
    );
  }, [products, query, category, statusFilter, sortAsc]);

  const filtersActive = query.trim().length > 0 || category !== "all" || statusFilter !== "all";

  const onToggle = async (p: Product) => {
    if (busyId) return;
    setBusyId(p.id);
    try {
      await toggleProduct(p.id);
    } catch (err) {
      toast.error(
        err instanceof ApiError ? formatApiError(err) : "Could not update product status.",
      );
    } finally {
      setBusyId(null);
    }
  };

  const onArchive = async (p: Product) => {
    if (busyId) return;
    setBusyId(p.id);
    try {
      await archiveProduct(p.id);
      toast.success(`${p.name} archived`);
    } catch (err) {
      toast.error(err instanceof ApiError ? formatApiError(err) : "Could not archive product.");
    } finally {
      setBusyId(null);
    }
  };

  const onPublicationAction = async (p: Product, action: "publish" | "unpublish") => {
    if (busyId) return;
    setBusyId(p.id);
    try {
      if (action === "publish") {
        await publishProduct(p.id);
        toast.success(`${p.name} is now visible in the app`);
      } else if (action === "unpublish") {
        await unpublishProduct(p.id);
        toast.success(`${p.name} hidden from the app`);
      }
    } catch (err) {
      toast.error(err instanceof ApiError ? formatApiError(err) : `Could not ${action} product.`);
    } finally {
      setBusyId(null);
    }
  };

  const onDelete = async (p: Product) => {
    if (busyId) return;
    setBusyId(p.id);
    try {
      await removeProduct(p.id);
      toast.success(`${p.name} removed from inventory`);
    } catch (err) {
      toast.error(err instanceof ApiError ? formatApiError(err) : "Could not delete product.");
    } finally {
      setBusyId(null);
    }
  };

  const onSaveDrawer = async (draft: ProductWriteBody) => {
    if (!drawer || saving) return;
    setSaving(true);
    try {
      if (drawer.mode === "create") {
        const created = await createProductEntry(draft);
        toast.success(`${created.name} added and visible to farmers`);
      } else {
        const updated = await updateProductEntry(drawer.id, draft);
        toast.success(`${updated.name} updated`);
      }
      setDrawer(null);
    } catch (err) {
      toast.error(err instanceof ApiError ? formatApiError(err) : "Could not save product.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <PortalLayout
      title="Product Inventory"
      subtitle={`${products.length} products in your catalogue`}
      actions={
        <>
          <Button size="sm" variant="outline" className="shrink-0" onClick={() => setCsvOpen(true)}>
            <Upload className="h-4 w-4 sm:mr-1.5" />
            <span className="hidden sm:inline">Import CSV</span>
          </Button>
          <Button
            size="sm"
            className="shrink-0"
            onClick={() => setDrawer({ mode: "create", draft: emptyDraft() })}
          >
            <Plus className="h-4 w-4 sm:mr-1.5" />
            <span className="sm:hidden">Add</span>
            <span className="hidden sm:inline">Add Product</span>
          </Button>
        </>
      }
    >
      <Card>
        <CardContent className="p-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_auto_auto_auto]">
            <div className="relative min-w-0 sm:col-span-2 lg:col-span-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search name, SKU, manufacturer…"
                className="pl-9"
              />
            </div>
            <Select value={category} onValueChange={(v) => setCategory(v as typeof category)}>
              <SelectTrigger className="sm:w-44">
                <SelectValue placeholder="Category" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All categories</SelectItem>
                {CATEGORIES.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as StatusFilter)}>
              <SelectTrigger className="sm:w-40">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                <SelectItem value="draft">Draft</SelectItem>
                <SelectItem value="published">Published</SelectItem>
                <SelectItem value="archived">Archived</SelectItem>
              </SelectContent>
            </Select>
            <Button variant="outline" onClick={() => setSortAsc((s) => !s)}>
              <ArrowUpDown className="mr-1.5 h-4 w-4" /> Name {sortAsc ? "A–Z" : "Z–A"}
            </Button>
          </div>

          {productsLoading && products.length === 0 ? (
            <div className="mt-4 space-y-3">
              <div className="md:hidden">
                <PortalListSkeleton rows={4} />
              </div>
              <div className="hidden md:block">
                <PortalTableSkeleton rows={5} cols={6} />
              </div>
            </div>
          ) : rows.length === 0 && products.length === 0 && !filtersActive ? (
            <div className="mt-4">
              <PortalEmptyState
                icon={Package}
                title="No products yet"
                description="Add your first product or import a CSV to start managing inventory."
                action={
                  <div className="flex flex-wrap justify-center gap-2">
                    <Button
                      size="sm"
                      onClick={() => setDrawer({ mode: "create", draft: emptyDraft() })}
                    >
                      <Plus className="mr-1.5 h-4 w-4" /> Add product
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => setCsvOpen(true)}>
                      <Upload className="mr-1.5 h-4 w-4" /> Import CSV
                    </Button>
                  </div>
                }
              />
            </div>
          ) : rows.length === 0 ? (
            <div className="mt-4">
              <PortalEmptyState
                icon={Search}
                title="No products match your filters"
                description="Try another search, category, or status."
              />
            </div>
          ) : (
            <>
              {/* Mobile cards */}
              <div className="mt-4 space-y-3 md:hidden">
                {rows.map((p) => (
                  <InventoryProductCard
                    key={p.id}
                    product={p}
                    busy={busyId === p.id}
                    onEdit={() => setDrawer({ mode: "edit", id: p.id, draft: productToDraft(p) })}
                    onDelete={() => setConfirm({ action: "delete", product: p })}
                    onToggle={() => setConfirm({ action: "toggle", product: p })}
                    onPublish={() => setConfirm({ action: "publish", product: p })}
                    onUnpublish={() => setConfirm({ action: "unpublish", product: p })}
                    onArchive={() => setConfirm({ action: "archive", product: p })}
                  />
                ))}
              </div>

              {/* Desktop table */}
              <div className="mt-4 hidden overflow-x-auto md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-14">Item</TableHead>
                      <TableHead>Product</TableHead>
                      <TableHead>Category</TableHead>
                      <TableHead className="text-right">Stock</TableHead>
                      <TableHead className="text-right">Price</TableHead>
                      <TableHead>Expiry</TableHead>
                      <TableHead>Stock status</TableHead>
                      <TableHead className="text-right">Clicks</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((p) => {
                      const stockState = stockStatus(p);
                      const danger =
                        stockState === "Low Stock" ||
                        stockState === "Expired" ||
                        stockState === "Clearance";
                      const days = daysUntil(p.expiry);
                      const rowBusy = busyId === p.id;
                      const cover = p.images?.[0] ?? p.imageUrl;
                      return (
                        <TableRow
                          key={p.id}
                          className={cn(
                            "transition-colors hover:bg-accent/30",
                            !p.active && "opacity-55",
                          )}
                        >
                          <TableCell>
                            <span className="grid h-10 w-10 place-items-center overflow-hidden rounded-lg border border-border bg-muted text-lg">
                              {cover ? (
                                <img src={cover} alt="" className="h-full w-full object-cover" />
                              ) : (
                                p.image
                              )}
                            </span>
                          </TableCell>
                          <TableCell className="min-w-[180px]">
                            <div className="font-medium">{p.name}</div>
                            {p.sku ? (
                              <div className="text-[11px] text-muted-foreground">SKU {p.sku}</div>
                            ) : null}
                          </TableCell>
                          <TableCell>
                            <Badge variant="secondary">{p.category}</Badge>
                          </TableCell>
                          <TableCell className="text-right tabular-nums">{p.stock}</TableCell>
                          <TableCell className="text-right tabular-nums">
                            {formatKES(p.price)}
                          </TableCell>
                          <TableCell className="whitespace-nowrap text-sm text-muted-foreground">
                            {p.expiry ? (
                              <>
                                {p.expiry}
                                {days !== null ? (
                                  <span className="block text-[11px]">{days} days left</span>
                                ) : null}
                              </>
                            ) : (
                              "No expiry date"
                            )}
                          </TableCell>
                          <TableCell>
                            <Badge
                              className={cn(
                                "border-transparent",
                                stockState === "In Stock" && "bg-success text-success-foreground",
                                stockState === "Clearance" && "bg-warning text-warning-foreground",
                                danger &&
                                  stockState !== "Clearance" &&
                                  "bg-destructive text-destructive-foreground",
                              )}
                            >
                              {stockState === "Clearance" ? "Clearance Candidate" : stockState}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            <span className="inline-flex items-center gap-1">
                              <MousePointerClick className="h-3.5 w-3.5 text-muted-foreground" />
                              {p.clicks}
                            </span>
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <PublicationBadge status={p.status} />
                              {p.status === "draft" ? (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  disabled={rowBusy}
                                  onClick={() => setConfirm({ action: "publish", product: p })}
                                >
                                  Publish
                                </Button>
                              ) : null}
                              {p.status === "published" ? (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  disabled={rowBusy}
                                  onClick={() => setConfirm({ action: "unpublish", product: p })}
                                >
                                  Hide
                                </Button>
                              ) : null}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center justify-end gap-1.5">
                              <Switch
                                checked={p.active}
                                disabled={rowBusy}
                                onCheckedChange={() => setConfirm({ action: "toggle", product: p })}
                                aria-label={`Toggle ${p.name}`}
                              />
                              <Button
                                size="icon"
                                variant="ghost"
                                disabled={rowBusy}
                                onClick={() =>
                                  setDrawer({ mode: "edit", id: p.id, draft: productToDraft(p) })
                                }
                                aria-label={`Edit ${p.name}`}
                              >
                                <Pencil className="h-4 w-4" />
                              </Button>
                              {p.status !== "archived" ? (
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  disabled={rowBusy}
                                  onClick={() => setConfirm({ action: "archive", product: p })}
                                  aria-label={`Archive ${p.name}`}
                                  title="Archive product"
                                >
                                  <Archive className="h-4 w-4" />
                                </Button>
                              ) : null}
                              <Button
                                size="icon"
                                variant="ghost"
                                disabled={rowBusy}
                                onClick={() => setConfirm({ action: "delete", product: p })}
                                aria-label={`Delete ${p.name}`}
                                title="Delete product"
                              >
                                <Trash2 className="h-4 w-4 text-destructive" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <CsvImportDialog open={csvOpen} onOpenChange={setCsvOpen} />

      <AlertDialog open={confirm !== null} onOpenChange={(v) => !v && setConfirm(null)}>
        {confirm &&
          (() => {
            const copy = confirmCopy(confirm.action, confirm.product);
            return (
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>{copy.title}</AlertDialogTitle>
                  <AlertDialogDescription>{copy.body}</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction
                    className={cn(
                      copy.destructive &&
                        "bg-destructive text-destructive-foreground hover:bg-destructive/90",
                    )}
                    onClick={runConfirmed}
                  >
                    {copy.cta}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            );
          })()}
      </AlertDialog>

      <ProductDrawer
        state={drawer}
        saving={saving}
        onClose={() => setDrawer(null)}
        onSave={(draft) => void onSaveDrawer(draft)}
      />
    </PortalLayout>
  );
}

function PublicationBadge({ status }: { status: ProductPublicationStatus }) {
  const label = status.charAt(0).toUpperCase() + status.slice(1);
  return (
    <Badge
      className={cn(
        "border-transparent",
        status === "published" && "bg-success text-success-foreground",
        status === "draft" && "bg-secondary text-secondary-foreground",
        status === "archived" && "border border-border bg-muted text-muted-foreground",
      )}
    >
      {label}
    </Badge>
  );
}

function InventoryProductCard({
  product: p,
  busy,
  onEdit,
  onDelete,
  onToggle,
  onPublish,
  onUnpublish,
  onArchive,
}: {
  product: Product;
  busy: boolean;
  onEdit: () => void;
  onDelete: () => void;
  onToggle: () => void;
  onPublish: () => void;
  onUnpublish: () => void;
  onArchive: () => void;
}) {
  const stockState = stockStatus(p);
  const cover = p.images?.[0] ?? p.imageUrl;
  return (
    <div
      className={cn(
        "rounded-lg border border-border bg-card p-3 shadow-[var(--shadow-card)]",
        !p.active && "opacity-60",
      )}
    >
      <div className="flex gap-3">
        <span className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-lg border border-border bg-muted text-xl">
          {cover ? <img src={cover} alt="" className="h-full w-full object-cover" /> : p.image}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate font-medium">{p.name}</p>
              <p className="text-xs text-muted-foreground">
                {formatKES(p.price)} · {p.stock} in stock
              </p>
            </div>
            <PublicationBadge status={p.status} />
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <Badge variant="secondary">{p.category}</Badge>
            <Badge variant="outline" className="gap-1">
              <MousePointerClick className="h-3 w-3" aria-hidden />
              {p.clicks}
            </Badge>
            <Badge
              className={cn(
                "border-transparent",
                stockState === "In Stock" && "bg-success text-success-foreground",
                stockState === "Clearance" && "bg-warning text-warning-foreground",
                (stockState === "Low Stock" || stockState === "Expired") &&
                  "bg-destructive text-destructive-foreground",
              )}
            >
              {stockState === "Clearance" ? "Clearance" : stockState}
            </Badge>
          </div>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border pt-3">
        {p.status === "published" ? (
          <Button size="sm" variant="outline" disabled={busy} onClick={onUnpublish}>
            Unpublish
          </Button>
        ) : (
          <Button
            size="sm"
            variant="outline"
            disabled={busy || p.status === "archived"}
            onClick={onPublish}
          >
            Publish
          </Button>
        )}
        {p.status !== "archived" ? (
          <Button size="sm" variant="ghost" disabled={busy} onClick={onArchive}>
            <Archive className="mr-1 h-3.5 w-3.5" /> Archive
          </Button>
        ) : null}
        <Button size="sm" variant="ghost" disabled={busy} onClick={onEdit} aria-label="Edit">
          <Pencil className="mr-1 h-3.5 w-3.5" /> Edit
        </Button>
        <Button
          size="sm"
          variant="ghost"
          disabled={busy}
          onClick={onDelete}
          className="text-destructive"
          aria-label="Delete"
        >
          <Trash2 className="mr-1 h-3.5 w-3.5" /> Delete
        </Button>
        <div className="ml-auto flex items-center gap-2">
          <span className="text-[11px] text-muted-foreground">Active</span>
          <Switch
            checked={p.active}
            disabled={busy}
            onCheckedChange={onToggle}
            aria-label="Toggle active"
          />
        </div>
      </div>
    </div>
  );
}

function ProductDrawer({
  state,
  saving,
  onClose,
  onSave,
}: {
  state: DrawerState | null;
  saving: boolean;
  onClose: () => void;
  onSave: (draft: ProductWriteBody) => void;
}) {
  const [draft, setDraft] = useState<ProductWriteBody | null>(null);
  const [pickingId, setPickingId] = useState<string | null>(null);

  useEffect(() => {
    setDraft(state?.draft ?? null);
    setPickingId(null);
  }, [state]);

  const onPickGallery = useCallback(
    async (item: GalleryItem) => {
      if (!draft || saving || pickingId) return;
      setPickingId(item.id);
      try {
        const file = await galleryItemToFile(item);
        const url = await uploadImage(file);
        const fillEmpty = !draft.name.trim();
        setDraft({
          ...draft,
          images: [...draft.images, url],
          imagesTouched: true,
          name: fillEmpty ? item.name : draft.name,
          category: fillEmpty ? item.category : draft.category,
          description:
            fillEmpty || !draft.description.trim() ? item.description : draft.description,
        });
        toast.success(`Added ${item.name} photo`);
      } catch (err) {
        toast.error(
          err instanceof ApiError
            ? formatApiError(err, "Could not use gallery photo.")
            : err instanceof Error
              ? err.message
              : "Could not use gallery photo.",
        );
      } finally {
        setPickingId(null);
      }
    },
    [draft, pickingId, saving],
  );

  return (
    <Sheet open={!!state} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-md">
        {draft && state && (
          <>
            <SheetHeader>
              <SheetTitle>{state.mode === "edit" ? "Edit product" : "Add new product"}</SheetTitle>
              <SheetDescription>
                New products appear in the SalamaFarm marketplace immediately. You can hide them
                from farmers at any time.
              </SheetDescription>
            </SheetHeader>

            <div className="mt-5 space-y-4">
              <div className="space-y-1.5">
                <Label>Product name</Label>
                <Input
                  value={draft.name}
                  onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                  placeholder="e.g. YaraMila Cereal 50kg"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Category</Label>
                <Select
                  value={draft.category}
                  onValueChange={(v) => setDraft({ ...draft, category: v })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CATEGORIES.map((c) => (
                      <SelectItem key={c} value={c}>
                        {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Usage instructions</Label>
                <Textarea
                  rows={4}
                  value={draft.description}
                  onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                  placeholder="Active ingredients, dosage, safety notes…"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Manufacturer</Label>
                  <Input
                    value={draft.manufacturer}
                    onChange={(e) => setDraft({ ...draft, manufacturer: e.target.value })}
                    placeholder="e.g. Yara"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>SKU</Label>
                  <Input
                    value={draft.sku}
                    onChange={(e) => setDraft({ ...draft, sku: e.target.value })}
                    placeholder="Optional"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Price (KES)</Label>
                  <Input
                    type="number"
                    value={draft.price}
                    onChange={(e) => setDraft({ ...draft, price: Number(e.target.value) })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Stock quantity</Label>
                  <Input
                    type="number"
                    value={draft.stock}
                    onChange={(e) => setDraft({ ...draft, stock: Number(e.target.value) })}
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>Expiry date</Label>
                <Input
                  type="date"
                  value={draft.expiry ?? ""}
                  onChange={(e) =>
                    setDraft({ ...draft, expiry: e.target.value ? e.target.value : null })
                  }
                />
              </div>
              <ProductImagesField
                value={draft.images}
                onChange={(images) => setDraft({ ...draft, images, imagesTouched: true })}
                disabled={saving}
              />
              <ProductGalleryPicker
                onPick={(item) => void onPickGallery(item)}
                pickingId={pickingId}
                disabled={saving}
              />
            </div>

            <SheetFooter className="mt-6 flex flex-col gap-2 sm:flex-col">
              <Button
                className="w-full"
                onClick={() => onSave(draft)}
                disabled={!draft.name.trim() || saving || pickingId !== null}
              >
                {saving ? "Saving…" : state.mode === "edit" ? "Save changes" : "Save product"}
              </Button>
              <Button variant="ghost" className="w-full" onClick={onClose} disabled={saving}>
                Cancel
              </Button>
            </SheetFooter>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
