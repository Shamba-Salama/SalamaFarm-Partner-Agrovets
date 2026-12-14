import { createFileRoute, Link } from "@tanstack/react-router";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { useEffect, useState } from "react";

import {
  AdminLayout,
  ErrorCard,
  Pager,
  StateChip,
  useDebounced,
  useIsStaff,
} from "@/components/admin/AdminLayout";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ADMIN_PAGE_SIZE, fetchAdminProducts, formatDate, formatMoney } from "@/lib/admin-api";
import { formatApiError } from "@/lib/format-api-error";
import { CATEGORIES } from "@/lib/portal-store";

export const Route = createFileRoute("/admin-portal/products")({
  head: () => ({ meta: [{ title: "Products | SalamaFarm Admin" }] }),
  component: AdminProductsPage,
});

const ORDERINGS = {
  clicks: "Most clicks",
  newest: "Newest first",
  name: "Name A–Z",
  price: "Highest price",
} as const;

const STATUS_LABEL = { published: "Published", draft: "Hidden", archived: "Archived" } as const;

function AdminProductsPage() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"all" | keyof typeof STATUS_LABEL>("all");
  const [category, setCategory] = useState<string>("all");
  const [ordering, setOrdering] = useState<keyof typeof ORDERINGS>("clicks");
  const [page, setPage] = useState(1);
  const q = useDebounced(search.trim());

  useEffect(() => setPage(1), [q, status, category, ordering]);

  const isStaff = useIsStaff();
  const { data, isLoading, error } = useQuery({
    queryKey: ["admin", "products", { q, status, category, ordering, page }],
    enabled: isStaff,
    queryFn: () =>
      fetchAdminProducts({
        search: q,
        status: status === "all" ? undefined : status,
        category: category === "all" ? undefined : category,
        ordering,
        page,
      }),
    placeholderData: keepPreviousData,
  });

  return (
    <AdminLayout
      title="Products"
      subtitle={
        data ? `${data.count} products across all stores` : "Everything agrovets have uploaded"
      }
    >
      <Card>
        <CardContent className="p-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_auto_auto_auto]">
            <div className="relative min-w-0 sm:col-span-2 lg:col-span-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search product or store name…"
                className="pl-9"
              />
            </div>
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger className="lg:w-40">
                <SelectValue />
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
            <Select value={status} onValueChange={(v) => setStatus(v as typeof status)}>
              <SelectTrigger className="lg:w-36">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Any status</SelectItem>
                {Object.entries(STATUS_LABEL).map(([k, label]) => (
                  <SelectItem key={k} value={k}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={ordering} onValueChange={(v) => setOrdering(v as typeof ordering)}>
              <SelectTrigger className="lg:w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(ORDERINGS).map(([k, label]) => (
                  <SelectItem key={k} value={k}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {error ? (
            <div className="mt-4">
              <ErrorCard message={formatApiError(error, "Could not load products.")} />
            </div>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-14">Item</TableHead>
                    <TableHead>Product</TableHead>
                    <TableHead>Store</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead className="text-right">Price</TableHead>
                    <TableHead className="text-right">Stock</TableHead>
                    <TableHead>In app</TableHead>
                    <TableHead className="text-right">Clicks</TableHead>
                    <TableHead>Uploaded</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {isLoading ? (
                    <TableRow>
                      <TableCell colSpan={9} className="py-10 text-center text-muted-foreground">
                        Loading…
                      </TableCell>
                    </TableRow>
                  ) : data && data.results.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={9} className="py-10 text-center text-muted-foreground">
                        No products match.
                      </TableCell>
                    </TableRow>
                  ) : (
                    data?.results.map((p) => (
                      <TableRow key={p.id}>
                        <TableCell>
                          <span className="grid h-10 w-10 place-items-center overflow-hidden rounded-lg bg-muted text-lg">
                            {p.image ? (
                              <img src={p.image} alt="" className="h-full w-full object-cover" />
                            ) : (
                              p.image_emoji || "📦"
                            )}
                          </span>
                        </TableCell>
                        <TableCell className="min-w-[160px] font-medium">{p.name}</TableCell>
                        <TableCell className="min-w-[140px]">
                          <Link
                            to="/admin-portal/stores/$storeId"
                            params={{ storeId: String(p.store_id) }}
                            className="text-primary hover:underline"
                          >
                            {p.store_name}
                          </Link>
                        </TableCell>
                        <TableCell>
                          <Badge variant="secondary">{p.category}</Badge>
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-right tabular-nums">
                          {formatMoney(p.price)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">{p.stock}</TableCell>
                        <TableCell>
                          <StateChip
                            ok={p.visible_in_app}
                            yes="Live"
                            no={
                              p.status !== "published"
                                ? STATUS_LABEL[p.status]
                                : !p.active
                                  ? "Inactive"
                                  : "Store closed"
                            }
                          />
                        </TableCell>
                        <TableCell className="text-right font-semibold tabular-nums">
                          {p.click_count}
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-sm text-muted-foreground">
                          {formatDate(p.created_at)}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          )}
          {data && (
            <Pager page={page} pageSize={ADMIN_PAGE_SIZE} count={data.count} onPage={setPage} />
          )}
        </CardContent>
      </Card>
    </AdminLayout>
  );
}
