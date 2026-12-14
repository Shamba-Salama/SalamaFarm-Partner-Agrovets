import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Search, X } from "lucide-react";
import { useEffect, useState } from "react";

import {
  AdminLayout,
  ErrorCard,
  Pager,
  StateChip,
  useDebounced,
  useIsStaff,
} from "@/components/admin/AdminLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import { ADMIN_PAGE_SIZE, fetchAdminOrders, formatDateTime, formatMoney } from "@/lib/admin-api";
import { formatApiError } from "@/lib/format-api-error";

type PurchasesSearch = { store?: number };

export const Route = createFileRoute("/admin-portal/purchases")({
  head: () => ({ meta: [{ title: "Mobile Purchases | SalamaFarm Admin" }] }),
  validateSearch: (search: Record<string, unknown>): PurchasesSearch => {
    const store = Number(search.store);
    return Number.isInteger(store) && store > 0 ? { store } : {};
  },
  component: AdminPurchasesPage,
});

function AdminPurchasesPage() {
  const { store } = Route.useSearch();
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [paid, setPaid] = useState<"all" | "true" | "false">("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(1);
  const q = useDebounced(search.trim());

  useEffect(() => setPage(1), [q, paid, dateFrom, dateTo, store]);

  const isStaff = useIsStaff();
  const { data, isLoading, error } = useQuery({
    queryKey: ["admin", "orders", { q, paid, dateFrom, dateTo, store, page }],
    enabled: isStaff,
    queryFn: () =>
      fetchAdminOrders({
        search: q,
        paid: paid === "all" ? undefined : paid,
        date_from: dateFrom,
        date_to: dateTo,
        store,
        page,
      }),
    placeholderData: keepPreviousData,
  });

  const storeName = store ? data?.results[0]?.store_name : undefined;
  const summary = data?.summary;

  return (
    <AdminLayout
      title="Mobile purchases"
      subtitle="Orders customers placed in the SalamaFarm mobile app"
    >
      <div className="mb-4 grid gap-3 sm:grid-cols-4">
        <Summary label="Orders" value={summary ? summary.total.toLocaleString() : "…"} />
        <Summary label="Paid" value={summary ? summary.paid.toLocaleString() : "…"} />
        <Summary label="Unpaid" value={summary ? summary.unpaid.toLocaleString() : "…"} />
        <Summary label="Paid revenue" value={summary ? formatMoney(summary.paid_revenue) : "…"} />
      </div>

      <Card>
        <CardContent className="p-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_auto_auto_auto]">
            <div className="space-y-1.5 sm:col-span-2 lg:col-span-1">
              <Label className="text-xs text-muted-foreground">Search</Label>
              <div className="relative min-w-0">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Customer name, phone or M-Pesa code…"
                  className="pl-9"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">Payment</Label>
              <Select value={paid} onValueChange={(v) => setPaid(v as typeof paid)}>
                <SelectTrigger className="lg:w-32">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All</SelectItem>
                  <SelectItem value="true">Paid</SelectItem>
                  <SelectItem value="false">Unpaid</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">From</Label>
              <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">To</Label>
              <Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
            </div>
          </div>

          {store ? (
            <div className="mt-3 inline-flex items-center gap-2 rounded-full border border-border bg-muted px-3 py-1 text-xs">
              Store: <strong>{storeName ?? `#${store}`}</strong>
              <Button
                size="icon"
                variant="ghost"
                className="h-5 w-5"
                aria-label="Clear store filter"
                onClick={() => void navigate({ to: "/admin-portal/purchases", search: {} })}
              >
                <X className="h-3 w-3" />
              </Button>
            </div>
          ) : null}

          {error ? (
            <div className="mt-4">
              <ErrorCard message={formatApiError(error, "Could not load purchases.")} />
            </div>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Placed</TableHead>
                    <TableHead>Store</TableHead>
                    <TableHead>Customer</TableHead>
                    <TableHead>Items</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                    <TableHead>Payment</TableHead>
                    <TableHead>Pickup</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {isLoading ? (
                    <TableRow>
                      <TableCell colSpan={7} className="py-10 text-center text-muted-foreground">
                        Loading…
                      </TableCell>
                    </TableRow>
                  ) : data && data.results.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="py-10 text-center text-muted-foreground">
                        No mobile purchases match.
                      </TableCell>
                    </TableRow>
                  ) : (
                    data?.results.map((o) => (
                      <TableRow key={o.id}>
                        <TableCell className="whitespace-nowrap text-sm">
                          {formatDateTime(o.created_at)}
                        </TableCell>
                        <TableCell className="min-w-[140px]">
                          <Link
                            to="/admin-portal/stores/$storeId"
                            params={{ storeId: String(o.store_id) }}
                            className="text-primary hover:underline"
                          >
                            {o.store_name}
                          </Link>
                        </TableCell>
                        <TableCell className="min-w-[140px]">
                          {o.customer_name || "—"}
                          <span className="block text-xs text-muted-foreground">
                            {o.customer_phone}
                          </span>
                        </TableCell>
                        <TableCell className="min-w-[180px] text-sm">
                          {o.items.length === 0
                            ? "—"
                            : o.items.map((i) => `${i.qty}× ${i.name}`).join(", ")}
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-right font-semibold tabular-nums">
                          {formatMoney(o.amount)}
                        </TableCell>
                        <TableCell>
                          <StateChip ok={o.is_paid} yes="Paid" no="Unpaid" />
                          {o.is_paid && (
                            <span className="block text-xs text-muted-foreground">
                              {o.mpesa_code} · {formatDateTime(o.paid_at)}
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-sm text-muted-foreground">
                          {o.pickup}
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

function Summary({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border bg-card px-4 py-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-xl font-semibold tabular-nums">{value}</p>
    </div>
  );
}
