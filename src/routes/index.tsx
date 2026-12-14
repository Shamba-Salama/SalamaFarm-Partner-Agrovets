import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  AlertTriangle,
  MousePointerClick,
  Wallet,
  MapPin,
  MessagesSquare,
  Package,
  Receipt,
  TrendingUp,
  Users,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { PortalLayout } from "@/components/portal/PortalLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatKES, prepareWeeklySalesChartRows, stockStatus, usePortal } from "@/lib/portal-store";
import { ChannelBadge } from "@/components/portal/ChatDrawer";
import { fetchProductClicks, type ProductClickStats } from "@/lib/analytics-api";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Vendor Dashboard | SalamaFarm Partner Agrovets" },
      {
        name: "description",
        content:
          "Live revenue, stock alerts, farmer messages and follow-up metrics for your SalamaFarm partner agrovet store.",
      },
      { property: "og:title", content: "Vendor Dashboard | SalamaFarm Partner Agrovets" },
      {
        property: "og:description",
        content: "Track sales trends, inventory health and customer follow-ups in one place.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: DashboardPage,
});

function DashboardPage() {
  const {
    orders,
    products,
    threads,
    unreadMessages,
    profile,
    weeklySales,
    weeklySalesLoading,
    weeklySalesReady,
    appVisits,
    appVisitsLoading,
    appVisitsReady,
  } = usePortal();

  const [clicks, setClicks] = useState<ProductClickStats | null>(null);
  const [clicksFailed, setClicksFailed] = useState(false);
  useEffect(() => {
    let cancelled = false;
    fetchProductClicks()
      .then((stats) => !cancelled && setClicks(stats))
      .catch(() => !cancelled && setClicksFailed(true));
    return () => {
      cancelled = true;
    };
  }, []);

  const revenue = orders.reduce((s, o) => s + o.amount, 0);
  const pending = orders.filter((o) => o.status === "Pending").length;
  const alerts = products.filter((p) => stockStatus(p) !== "In Stock");
  const appVisitsHeadline = appVisitsReady
    ? String(appVisits?.arrivedThisWeek ?? 0)
    : appVisitsLoading
      ? "…"
      : "—";
  const appVisitsNote = appVisitsReady
    ? `${appVisits?.arrivedCount ?? 0} arrived total · ${appVisits?.startedCount ?? 0} in progress`
    : "Customer Get Directions arrivals";

  const chartRows = prepareWeeklySalesChartRows(weeklySales);
  const weekCount = chartRows.length;
  const trend = chartRows.map((w) => ({
    week: w.week,
    Revenue: w.Fertilizer + w.Seeds + w["Vet Supplies"] + w.Pesticides,
  }));

  const storeLabel = profile.name || "Your store";
  const subtitle =
    weekCount > 0
      ? `${storeLabel} · last ${weekCount} week${weekCount === 1 ? "" : "s"}`
      : `${storeLabel} · weekly sales`;

  const chartsBusy = weeklySalesLoading && !weeklySalesReady;
  const chartsEmpty = weeklySalesReady && chartRows.length === 0;

  return (
    <PortalLayout title="Dashboard Overview" subtitle={subtitle}>
      {!profile.paymentConfigured && (
        <div className="mb-4 flex flex-wrap items-center gap-3 rounded-lg border border-amber-600/30 bg-amber-50 p-3 text-sm text-amber-900">
          <Wallet className="h-4 w-4 shrink-0" />
          <span className="min-w-0 flex-1">
            Add your M-Pesa payment details so customers know where to pay at checkout.
          </span>
          <Button asChild size="sm" variant="outline">
            <Link to="/settings">Set up payments</Link>
          </Button>
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 sm:gap-4">
        <Metric
          icon={TrendingUp}
          label="Total revenue"
          value={formatKES(revenue)}
          note="All recorded M-Pesa sales"
        />
        <Metric
          icon={Package}
          label="Active products"
          value={String(products.filter((p) => p.active).length)}
          note={`${alerts.length} need attention`}
        />
        <Metric
          icon={MessagesSquare}
          label="Unread messages"
          value={String(unreadMessages)}
          note={`${threads.length} farmer conversations`}
        />
        <Metric
          icon={Users}
          label="Pending follow-ups"
          value={String(pending)}
          note="Customers awaiting a check-in"
        />
        <Metric icon={MapPin} label="App Visits" value={appVisitsHeadline} note={appVisitsNote} />
        <Metric
          icon={MousePointerClick}
          label="Product clicks (7 days)"
          value={clicks ? String(clicks.last7Days) : clicksFailed ? "—" : "…"}
          note={
            clicks ? `${clicks.today} today · ${clicks.total} all time` : "Taps in the mobile app"
          }
        />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Weekly sales by category</CardTitle>
          </CardHeader>
          <CardContent className="h-56 min-w-0 overflow-x-auto pl-0 sm:h-72">
            {chartsBusy ? (
              <p className="grid h-full place-items-center text-sm text-muted-foreground">
                Loading weekly sales…
              </p>
            ) : chartsEmpty ? (
              <p className="grid h-full place-items-center text-sm text-muted-foreground">
                No sales recorded yet
              </p>
            ) : (
              <ResponsiveContainer width="100%" height="100%" minWidth={280}>
                <BarChart data={chartRows} margin={{ left: 0, right: 8, top: 8, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" opacity={0.4} />
                  <XAxis dataKey="week" fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis fontSize={10} tickLine={false} axisLine={false} width={44} />
                  <Tooltip formatter={(v: number) => formatKES(v)} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar
                    dataKey="Fertilizer"
                    stackId="a"
                    fill="var(--color-primary)"
                    radius={[0, 0, 0, 0]}
                  />
                  <Bar dataKey="Seeds" stackId="a" fill="var(--color-success)" />
                  <Bar dataKey="Vet Supplies" stackId="a" fill="var(--color-info)" />
                  <Bar
                    dataKey="Pesticides"
                    stackId="a"
                    fill="var(--color-warning)"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Revenue trend</CardTitle>
          </CardHeader>
          <CardContent className="h-56 min-w-0 overflow-x-auto pl-0 sm:h-72">
            {chartsBusy ? (
              <p className="grid h-full place-items-center text-sm text-muted-foreground">
                Loading…
              </p>
            ) : chartsEmpty ? (
              <p className="grid h-full place-items-center text-sm text-muted-foreground">
                No sales recorded yet
              </p>
            ) : (
              <ResponsiveContainer width="100%" height="100%" minWidth={280}>
                <LineChart data={trend} margin={{ left: 0, right: 8, top: 8, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" opacity={0.4} />
                  <XAxis dataKey="week" fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis fontSize={10} tickLine={false} axisLine={false} width={44} />
                  <Tooltip formatter={(v: number) => formatKES(v)} />
                  <Line
                    type="monotone"
                    dataKey="Revenue"
                    stroke="var(--color-primary)"
                    strokeWidth={2.5}
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <AlertTriangle className="h-4 w-4 text-warning" /> Stock & expiry alerts
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {alerts.slice(0, 5).map((p) => (
              <div
                key={p.id}
                className="flex items-center gap-3 rounded-md border border-border p-2.5"
              >
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-md bg-muted text-lg">
                  {p.image}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{p.name}</span>
                  <span className="block text-xs text-muted-foreground">
                    {p.stock} in stock · {p.expiry ? `expires ${p.expiry}` : "no expiry date"}
                  </span>
                </span>
                <Badge variant="secondary" className="shrink-0">
                  {stockStatus(p)}
                </Badge>
              </div>
            ))}
            {!alerts.length && (
              <p className="py-6 text-center text-sm text-muted-foreground">
                All stock is healthy.
              </p>
            )}
            <Button asChild variant="outline" size="sm" className="w-full">
              <Link to="/inventory">Manage inventory</Link>
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <Receipt className="h-4 w-4 text-primary" /> Latest orders
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {orders.slice(0, 5).map((o) => (
              <div
                key={o.id}
                className="flex flex-wrap items-center gap-2 rounded-md border border-border p-2.5"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{o.customer}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {o.product} · {o.mpesaCode}
                  </span>
                </span>
                <ChannelBadge channel={o.channel} />
                <span className="text-sm font-semibold tabular-nums">{formatKES(o.amount)}</span>
              </div>
            ))}
            <Button asChild variant="outline" size="sm" className="w-full">
              <Link to="/orders">Open sales & orders log</Link>
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <MousePointerClick className="h-4 w-4 text-primary" /> Most-clicked products
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {!clicks ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                {clicksFailed ? "Could not load click stats." : "Loading…"}
              </p>
            ) : clicks.topProducts.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                No clicks yet. They appear here when farmers tap your products in the app.
              </p>
            ) : (
              clicks.topProducts.slice(0, 5).map((p) => (
                <div
                  key={p.id}
                  className="flex items-center gap-2 rounded-md border border-border p-2.5"
                >
                  <span className="grid h-8 w-8 shrink-0 place-items-center overflow-hidden rounded bg-muted">
                    {p.imageUrl ? (
                      <img src={p.imageUrl} alt="" className="h-full w-full object-cover" />
                    ) : (
                      p.emoji
                    )}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-sm font-medium">{p.name}</span>
                  <span className="text-right text-xs text-muted-foreground">
                    <span className="block text-sm font-semibold tabular-nums text-foreground">
                      {p.last7Days}
                    </span>
                    {p.total} total
                  </span>
                </div>
              ))
            )}
            <Button asChild variant="outline" size="sm" className="w-full">
              <Link to="/inventory">See clicks for every product</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    </PortalLayout>
  );
}

function Metric({
  icon: Icon,
  label,
  value,
  note,
}: {
  icon: typeof TrendingUp;
  label: string;
  value: string;
  note: string;
}) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-muted-foreground">{label}</span>
          <span className="grid h-8 w-8 place-items-center rounded-md border border-border bg-muted text-muted-foreground">
            <Icon className="h-4 w-4" />
          </span>
        </div>
        <p className="mt-2 truncate text-2xl font-bold tabular-nums tracking-tight">{value}</p>
        <p className="mt-0.5 truncate text-xs text-muted-foreground">{note}</p>
      </CardContent>
    </Card>
  );
}
