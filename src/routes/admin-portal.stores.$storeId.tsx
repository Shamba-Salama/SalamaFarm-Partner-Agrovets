import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, MapPin } from "lucide-react";

import { AdminLayout, ErrorCard, StateChip, useIsStaff } from "@/components/admin/AdminLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  fetchAdminStore,
  formatDate,
  formatDateTime,
  formatMoney,
  type AdminStoreDetail,
} from "@/lib/admin-api";
import { formatApiError } from "@/lib/format-api-error";

export const Route = createFileRoute("/admin-portal/stores/$storeId")({
  head: () => ({ meta: [{ title: "Store detail | SalamaFarm Admin" }] }),
  component: AdminStoreDetailPage,
});

function AdminStoreDetailPage() {
  const { storeId } = Route.useParams();
  const isStaff = useIsStaff();
  const { data, isLoading, error } = useQuery({
    queryKey: ["admin", "store", storeId],
    enabled: isStaff,
    queryFn: () => fetchAdminStore(storeId),
  });

  return (
    <AdminLayout
      title={data?.name || "Store"}
      subtitle={data ? [data.town, data.county].filter(Boolean).join(", ") : undefined}
      actions={
        <Button asChild size="sm" variant="outline">
          <Link to="/admin-portal/stores">
            <ArrowLeft className="mr-1.5 h-4 w-4" /> All stores
          </Link>
        </Button>
      }
    >
      {error ? (
        <ErrorCard message={formatApiError(error, "Could not load this store.")} />
      ) : isLoading || !data ? (
        <p className="py-16 text-center text-sm text-muted-foreground">Loading…</p>
      ) : (
        <StoreDetail store={data} />
      )}
    </AdminLayout>
  );
}

function StoreDetail({ store }: { store: AdminStoreDetail }) {
  const pay = store.payment_details;
  const payLine =
    pay.method === "till"
      ? `Till ${pay.till_number}`
      : pay.method === "paybill"
        ? `Paybill ${pay.paybill_number} · Acc ${pay.account_number}`
        : pay.phone_number;

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat
          label="Products"
          value={store.product_count}
          note={`${store.live_product_count} live in app`}
        />
        <Stat label="Product clicks" value={store.click_count} note="All time" />
        <Stat
          label="Mobile purchases"
          value={store.order_count}
          note={`${store.paid_order_count} paid`}
        />
        <Stat
          label="Paid revenue"
          value={formatMoney(store.paid_revenue)}
          note="Mobile app orders"
        />
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Store &amp; owner</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
          <Info label="Owner email" value={store.owner_email} />
          <Info label="Owner phone" value={store.owner_phone || "—"} />
          <Info label="Attendant phone" value={store.attendant_phone || "—"} />
          <Info label="Status">
            <StateChip ok={store.open} yes="Open" no="Closed" />
          </Info>
          <Info label="Payment details">
            {pay.configured ? (
              <span>
                {pay.method_label} · {payLine}
                <span className="block text-xs text-muted-foreground">{pay.account_name}</span>
              </span>
            ) : (
              <StateChip ok={false} yes="" no="Not set — customers can't pay" />
            )}
          </Info>
          <Info label="Map pin">
            {store.latitude != null && store.longitude != null ? (
              <a
                className="inline-flex items-center gap-1 text-primary hover:underline"
                href={`https://www.google.com/maps?q=${store.latitude},${store.longitude}`}
                target="_blank"
                rel="noreferrer"
              >
                <MapPin className="h-3.5 w-3.5" /> View on map
              </a>
            ) : (
              "Not set"
            )}
          </Info>
          <Info label="Joined" value={formatDate(store.created_at)} />
          <Info label="Last updated" value={formatDateTime(store.updated_at)} />
        </CardContent>
      </Card>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Most-clicked products</CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Product</TableHead>
                  <TableHead>In app</TableHead>
                  <TableHead className="text-right">Price</TableHead>
                  <TableHead className="text-right">Clicks</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {store.top_products.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="py-6 text-center text-muted-foreground">
                      No products uploaded yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  store.top_products.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell className="font-medium">{p.name}</TableCell>
                      <TableCell>
                        <StateChip ok={p.visible_in_app} yes="Live" no="Not visible" />
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatMoney(p.price)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{p.click_count}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between pb-2">
            <CardTitle className="text-base">Recent mobile purchases</CardTitle>
            <Button asChild size="sm" variant="ghost">
              <Link to="/admin-portal/purchases" search={{ store: store.id }}>
                See all
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Customer</TableHead>
                  <TableHead>Payment</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead>Placed</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {store.recent_orders.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="py-6 text-center text-muted-foreground">
                      No purchases from the mobile app yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  store.recent_orders.map((o) => (
                    <TableRow key={o.id}>
                      <TableCell className="font-medium">
                        {o.customer_name || o.customer_phone}
                      </TableCell>
                      <TableCell>
                        <StateChip ok={o.is_paid} yes={o.mpesa_code || "Paid"} no="Unpaid" />
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatMoney(o.amount)}
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-sm text-muted-foreground">
                        {formatDateTime(o.created_at)}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function Stat({ label, value, note }: { label: string; value: number | string; note: string }) {
  return (
    <Card>
      <CardContent className="p-4">
        <p className="text-xs font-medium text-muted-foreground">{label}</p>
        <p className="mt-1 text-2xl font-bold tabular-nums tracking-tight">
          {typeof value === "number" ? value.toLocaleString() : value}
        </p>
        <p className="text-xs text-muted-foreground">{note}</p>
      </CardContent>
    </Card>
  );
}

function Info({
  label,
  value,
  children,
}: {
  label: string;
  value?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="min-w-0">
      <p className="text-xs text-muted-foreground">{label}</p>
      <div className="mt-0.5 truncate">{children ?? value}</div>
    </div>
  );
}
