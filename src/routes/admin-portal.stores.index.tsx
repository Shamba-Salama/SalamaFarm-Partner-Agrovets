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
import { ADMIN_PAGE_SIZE, fetchAdminStores, formatDate, formatMoney } from "@/lib/admin-api";
import { formatApiError } from "@/lib/format-api-error";

export const Route = createFileRoute("/admin-portal/stores/")({
  head: () => ({ meta: [{ title: "Agrovets & Stores | SalamaFarm Admin" }] }),
  component: AdminStoresPage,
});

const ORDERINGS = {
  newest: "Newest first",
  name: "Name A–Z",
  clicks: "Most clicks",
  orders: "Most purchases",
  revenue: "Most revenue",
  products: "Most products",
} as const;

function AdminStoresPage() {
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState<"all" | "true" | "false">("all");
  const [ordering, setOrdering] = useState<keyof typeof ORDERINGS>("newest");
  const [page, setPage] = useState(1);
  const q = useDebounced(search.trim());

  useEffect(() => setPage(1), [q, open, ordering]);

  const isStaff = useIsStaff();
  const { data, isLoading, error } = useQuery({
    queryKey: ["admin", "stores", { q, open, ordering, page }],
    enabled: isStaff,
    queryFn: () =>
      fetchAdminStores({
        search: q,
        open: open === "all" ? undefined : open,
        ordering,
        page,
      }),
    placeholderData: keepPreviousData,
  });

  return (
    <AdminLayout
      title="Agrovets & stores"
      subtitle={data ? `${data.count} stores on the platform` : "Every agrovet on the platform"}
    >
      <Card>
        <CardContent className="p-4">
          <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
            <div className="relative min-w-0">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search store, town, county or owner email…"
                className="pl-9"
              />
            </div>
            <Select value={open} onValueChange={(v) => setOpen(v as typeof open)}>
              <SelectTrigger className="sm:w-36">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All stores</SelectItem>
                <SelectItem value="true">Open</SelectItem>
                <SelectItem value="false">Closed</SelectItem>
              </SelectContent>
            </Select>
            <Select value={ordering} onValueChange={(v) => setOrdering(v as typeof ordering)}>
              <SelectTrigger className="sm:w-44">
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
              <ErrorCard message={formatApiError(error, "Could not load stores.")} />
            </div>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Store</TableHead>
                    <TableHead>Owner</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Payments</TableHead>
                    <TableHead className="text-right">Products</TableHead>
                    <TableHead className="text-right">Clicks</TableHead>
                    <TableHead className="text-right">Purchases</TableHead>
                    <TableHead className="text-right">Revenue</TableHead>
                    <TableHead>Joined</TableHead>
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
                        No stores match.
                      </TableCell>
                    </TableRow>
                  ) : (
                    data?.results.map((s) => (
                      <TableRow key={s.id}>
                        <TableCell className="min-w-[180px]">
                          <Link
                            to="/admin-portal/stores/$storeId"
                            params={{ storeId: String(s.id) }}
                            className="font-medium text-primary hover:underline"
                          >
                            {s.name || "Unnamed store"}
                          </Link>
                          <span className="block text-xs text-muted-foreground">
                            {[s.town, s.county].filter(Boolean).join(", ") || "No location"}
                          </span>
                        </TableCell>
                        <TableCell className="text-sm">
                          {s.owner_email}
                          <span className="block text-xs text-muted-foreground">
                            {s.attendant_phone || s.owner_phone}
                          </span>
                        </TableCell>
                        <TableCell>
                          <StateChip ok={s.open} yes="Open" no="Closed" />
                        </TableCell>
                        <TableCell>
                          <StateChip
                            ok={s.payment_details.configured}
                            yes={s.payment_details.method_label.replace("M-Pesa ", "")}
                            no="Not set"
                          />
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {s.product_count}
                          <span className="block text-xs text-muted-foreground">
                            {s.live_product_count} live
                          </span>
                        </TableCell>
                        <TableCell className="text-right tabular-nums">{s.click_count}</TableCell>
                        <TableCell className="text-right tabular-nums">
                          {s.order_count}
                          <span className="block text-xs text-muted-foreground">
                            {s.paid_order_count} paid
                          </span>
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-right tabular-nums">
                          {formatMoney(s.paid_revenue)}
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-sm text-muted-foreground">
                          {formatDate(s.created_at)}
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
