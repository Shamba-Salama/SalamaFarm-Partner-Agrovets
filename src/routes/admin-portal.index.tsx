import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { MousePointerClick, Package, RefreshCw, ShoppingCart, Store, Wallet } from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { AdminLayout, ErrorCard, useIsStaff } from "@/components/admin/AdminLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { fetchAdminOverview, formatMoney, type AdminOverview } from "@/lib/admin-api";
import { formatApiError } from "@/lib/format-api-error";

export const Route = createFileRoute("/admin-portal/")({
  head: () => ({ meta: [{ title: "Admin Overview | SalamaFarm" }] }),
  component: AdminOverviewPage,
});

function AdminOverviewPage() {
  const isStaff = useIsStaff();
  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ["admin", "overview"],
    enabled: isStaff,
    queryFn: fetchAdminOverview,
  });

  return (
    <AdminLayout
      title="Platform overview"
      subtitle="Activity across every agrovet, the vendor dashboard and the mobile app"
      actions={
        <Button size="sm" variant="outline" disabled={isFetching} onClick={() => void refetch()}>
          <RefreshCw className="h-4 w-4 sm:mr-1.5" />
          <span className="hidden sm:inline">{isFetching ? "Refreshing…" : "Refresh"}</span>
        </Button>
      }
    >
      {error ? (
        <ErrorCard message={formatApiError(error, "Could not load platform overview.")} />
      ) : isLoading || !data ? (
        <p className="py-16 text-center text-sm text-muted-foreground">Loading…</p>
      ) : (
        <Overview data={data} />
      )}
    </AdminLayout>
  );
}

function Overview({ data }: { data: AdminOverview }) {
  const missingPayment = data.stores.total - data.stores.payment_configured;
  const series = data.daily.map((d) => ({
    ...d,
    label: new Date(d.date).toLocaleDateString("en-KE", { day: "numeric", month: "short" }),
    revenue: Number(d.paid_revenue) || 0,
  }));

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi
          icon={Store}
          label="Agrovet stores"
          value={data.stores.total.toLocaleString()}
          note={`${data.stores.open} open · ${data.stores.new_30d} joined in 30 days`}
          to="/admin-portal/stores"
        />
        <Kpi
          icon={Package}
          label="Products uploaded"
          value={data.products.total.toLocaleString()}
          note={`${data.products.live} live in app · ${data.products.new_7d} new this week`}
          to="/admin-portal/products"
        />
        <Kpi
          icon={MousePointerClick}
          label="Product clicks (7 days)"
          value={data.clicks.last_7d.toLocaleString()}
          note={`${data.clicks.last_30d.toLocaleString()} in 30 days · ${data.clicks.total.toLocaleString()} all time`}
          to="/admin-portal/products"
        />
        <Kpi
          icon={ShoppingCart}
          label="Mobile purchases"
          value={data.orders.total.toLocaleString()}
          note={`${data.orders.paid} paid · ${data.orders.unpaid} unpaid · ${formatMoney(data.orders.paid_revenue)} collected`}
          to="/admin-portal/purchases"
        />
      </div>

      {missingPayment > 0 && (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-amber-600/30 bg-amber-50 p-3 text-sm text-amber-900">
          <Wallet className="h-4 w-4 shrink-0" />
          <span className="min-w-0 flex-1">
            <strong>{missingPayment}</strong> of {data.stores.total} stores have no M-Pesa payment
            details, so customers can't pay them at checkout.
          </span>
          <Button asChild size="sm" variant="outline">
            <Link to="/admin-portal/stores">View stores</Link>
          </Button>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        <TrendCard
          title="Product clicks per day"
          total={`${data.clicks.last_30d.toLocaleString()} in 30 days`}
          rows={series}
          dataKey="clicks"
          format={(n) => n.toLocaleString()}
        />
        <TrendCard
          title="Mobile orders per day"
          total={`${data.orders.last_30d.toLocaleString()} in 30 days`}
          rows={series}
          dataKey="orders"
          format={(n) => n.toLocaleString()}
        />
        <TrendCard
          title="Paid revenue per day"
          total={`${formatMoney(data.orders.paid_revenue_30d)} in 30 days`}
          rows={series}
          dataKey="revenue"
          format={(n) => formatMoney(n)}
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <MiniStat label="Vendor accounts" value={data.vendors} />
        <MiniStat label="Customer (app) accounts" value={data.customers} />
        <MiniStat
          label="Stores with payment details"
          value={`${data.stores.payment_configured} / ${data.stores.total}`}
        />
      </div>
      <p className="text-xs text-muted-foreground">
        Updated {new Date(data.generated_at).toLocaleString("en-KE")}. Purchases count orders placed
        in the mobile app; revenue counts only orders with an M-Pesa confirmation.
      </p>
    </div>
  );
}

function Kpi({
  icon: Icon,
  label,
  value,
  note,
  to,
}: {
  icon: typeof Store;
  label: string;
  value: string;
  note: string;
  to: "/admin-portal/stores" | "/admin-portal/products" | "/admin-portal/purchases";
}) {
  return (
    <Link to={to} className="group block">
      <Card className="h-full transition-colors group-hover:border-primary/40">
        <CardContent className="p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">{label}</span>
            <span className="grid h-8 w-8 place-items-center rounded-md border border-border bg-muted text-muted-foreground">
              <Icon className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 truncate text-2xl font-bold tabular-nums tracking-tight">{value}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">{note}</p>
        </CardContent>
      </Card>
    </Link>
  );
}

type TrendRow = { label: string; clicks: number; orders: number; revenue: number };

/** One measure per chart (never dual-axis); single series → one hue, no legend. */
function TrendCard({
  title,
  total,
  rows,
  dataKey,
  format,
}: {
  title: string;
  total: string;
  rows: TrendRow[];
  dataKey: "clicks" | "orders" | "revenue";
  format: (n: number) => string;
}) {
  const gradientId = `trend-${dataKey}`;
  return (
    <Card>
      <CardHeader className="pb-1">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        <p className="text-xs text-muted-foreground">{total}</p>
      </CardHeader>
      <CardContent className="h-40 px-2 pb-3">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={rows} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--color-primary)" stopOpacity={0.25} />
                <stop offset="100%" stopColor="var(--color-primary)" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke="var(--color-border)" />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              interval={6}
              tick={{ fontSize: 10, fill: "var(--color-muted-foreground)" }}
            />
            <YAxis
              width={dataKey === "revenue" ? 48 : 28}
              allowDecimals={false}
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 10, fill: "var(--color-muted-foreground)" }}
              tickFormatter={(v: number) =>
                new Intl.NumberFormat("en-KE", {
                  notation: "compact",
                  maximumFractionDigits: 1,
                }).format(v)
              }
            />
            <Tooltip
              cursor={{ stroke: "var(--color-muted-foreground)", strokeDasharray: "3 3" }}
              contentStyle={{
                fontSize: 12,
                borderRadius: 8,
                border: "1px solid var(--color-border)",
                background: "var(--color-card)",
                color: "var(--color-foreground)",
              }}
              formatter={(v: number) => [format(v), title.replace(" per day", "")]}
            />
            <Area
              type="monotone"
              dataKey={dataKey}
              stroke="var(--color-primary)"
              strokeWidth={2}
              fill={`url(#${gradientId})`}
              activeDot={{ r: 4 }}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}

function MiniStat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded-lg border border-border bg-card px-4 py-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-lg font-semibold tabular-nums">
        {typeof value === "number" ? value.toLocaleString() : value}
      </p>
    </div>
  );
}
