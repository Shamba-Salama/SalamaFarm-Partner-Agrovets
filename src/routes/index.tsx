import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Check,
  FileWarning,
  LayoutDashboard,
  Leaf,
  MapPin,
  MessagesSquare,
  MousePointerClick,
  Package,
  PackageOpen,
  PackageX,
  Receipt,
  Sprout,
  Store,
  TrendingUp,
  UserRound,
  Users,
  Wallet,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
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
import {
  PortalEmptyState,
  PortalListSkeleton,
  PortalMetricSkeleton,
} from "@/components/portal/PortalEmptyState";
import { SiteFooter } from "@/components/marketing/SiteFooter";
import { BrandLogo } from "@/components/BrandLogo";
import { AuthLoadingScreen } from "@/components/AuthShell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/lib/auth-context";
import { formatKES, prepareWeeklySalesChartRows, stockStatus, usePortal } from "@/lib/portal-store";
import { ChannelBadge } from "@/components/portal/ChatDrawer";
import { fetchProductClicks, type ProductClickStats } from "@/lib/analytics-api";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Welcome to SalamaFarm | Partner Agrovets" },
      {
        name: "description",
        content:
          "A simpler way to manage your agrovet, reach farmers, and keep track of every order.",
      },
      { property: "og:title", content: "Welcome to SalamaFarm | Partner Agrovets" },
      {
        property: "og:description",
        content: "Your stock, orders, farmer messages, and sales — all in one place.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HomePage,
});

function HomePage() {
  const { isAuthenticated, isBootstrapping } = useAuth();

  if (isBootstrapping) return <AuthLoadingScreen />;
  if (isAuthenticated) return <DashboardPage />;
  return <LandingPage />;
}

const FEATURES = [
  {
    icon: Package,
    title: "Product Management",
    text: "Manage your agrovet products in one place. Upload, update, and organize products available for farmers.",
  },
  {
    icon: MessagesSquare,
    title: "Farmer Communication",
    text: "Connect with farmers, respond to questions, and provide agricultural support.",
  },
  {
    icon: Store,
    title: "Agrovet Profile Management",
    text: "Maintain your agrovet information and manage your digital presence.",
  },
  {
    icon: LayoutDashboard,
    title: "Dashboard Overview",
    text: "Monitor your agrovet activities through a simple dashboard experience.",
  },
];

const STEPS = [
  {
    number: "01",
    icon: UserRound,
    title: "Create Your Agrovet Account",
    text: "Register your agrovet through the existing partner sign-up.",
  },
  {
    number: "02",
    icon: Store,
    title: "Set Up Your Agrovet Profile",
    text: "Add and maintain the information farmers use to find your store.",
  },
  {
    number: "03",
    icon: Package,
    title: "Upload And Manage Products",
    text: "Keep your product catalogue organized and up to date.",
  },
  {
    number: "04",
    icon: MessagesSquare,
    title: "Connect With Farmers",
    text: "Respond to farmer questions through partner messaging.",
  },
  {
    number: "05",
    icon: Sprout,
    title: "Grow Your Agrovet Presence",
    text: "Bring your products, conversations, and store information together.",
  },
];

function LandingPage() {
  return (
    <main className="landing-page min-h-svh overflow-hidden">
      <div className="landing-glow landing-glow-one" aria-hidden />
      <div className="landing-glow landing-glow-two" aria-hidden />

      <div className="landing-hero">
        <div className="landing-hero-visual" aria-hidden />
        <div className="landing-hero-band" aria-hidden />

        <header className="landing-enter relative z-10 mx-auto flex w-full max-w-7xl items-center justify-between px-5 py-5 sm:px-8 lg:px-12">
          <Link to="/" aria-label="SalamaFarm home">
            <BrandLogo tone="plain" showPartnerLabel markClassName="h-10 sm:h-11" />
          </Link>
          <nav className="flex items-center gap-2 sm:gap-3" aria-label="Main navigation">
            <a
              href="#features"
              className="hidden rounded-full px-3 py-2 text-sm font-semibold text-foreground/75 transition hover:bg-white/60 hover:text-primary sm:inline-flex sm:px-4"
            >
              Features
            </a>
            <a
              href="#about"
              className="hidden rounded-full px-3 py-2 text-sm font-semibold text-foreground/75 transition hover:bg-white/60 hover:text-primary md:inline-flex md:px-4"
            >
              About
            </a>
            <Link
              to="/login"
              className="rounded-full px-3 py-2 text-sm font-semibold text-foreground/80 transition hover:bg-white/60 hover:text-primary sm:px-4"
            >
              Sign In
            </Link>
            <Link
              to="/onboarding"
              className="hidden items-center gap-1.5 rounded-full bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-lg shadow-primary/15 transition hover:-translate-y-0.5 hover:bg-primary/90 sm:inline-flex sm:px-5"
            >
              Create Account <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </nav>
        </header>

        <section className="relative z-10 mx-auto grid min-h-[calc(100svh-5rem)] w-full max-w-7xl items-center gap-10 px-5 pb-20 pt-8 sm:px-8 sm:pb-24 lg:grid-cols-[1.08fr_0.92fr] lg:gap-14 lg:px-12 lg:pt-4">
          <div className="landing-enter landing-delay-1">
            <p className="mb-5 text-xs font-bold tracking-[0.2em] text-primary uppercase sm:text-[13px]">
              Salama Farm · Partner Agrovets
            </p>
            <h1 className="font-display max-w-2xl text-4xl leading-[1.05] font-extrabold tracking-[-0.045em] text-foreground sm:text-5xl md:text-6xl lg:text-[4.1rem]">
              Salama Farm
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-8 font-semibold text-primary sm:text-xl sm:leading-8">
              The agrovet partner platform for products, farmers, and everyday store operations.
            </p>
            <p className="mt-4 max-w-xl text-base leading-7 text-muted-foreground sm:text-lg sm:leading-8">
              Upload inventory, reply to farmer questions, track orders, and keep your store profile
              ready — all from one trusted dashboard.
            </p>

            <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Link
                to="/onboarding"
                className="group inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-bold text-primary-foreground shadow-xl shadow-primary/20 transition duration-300 hover:-translate-y-1 hover:shadow-2xl hover:shadow-primary/25"
              >
                Create Agrovet Account
                <ArrowRight
                  className="h-4 w-4 transition-transform group-hover:translate-x-1"
                  aria-hidden
                />
              </Link>
              <Link
                to="/login"
                className="inline-flex min-h-12 items-center justify-center gap-1 rounded-full border border-primary/15 bg-white/70 px-5 py-3 text-sm font-semibold text-foreground shadow-sm backdrop-blur-xl transition hover:bg-white"
              >
                Sign In
              </Link>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-muted-foreground sm:text-sm">
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-4 w-4 text-primary" aria-hidden /> Made for agrovet partners
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-4 w-4 text-primary" aria-hidden /> Connected to farmers
              </span>
            </div>
          </div>

          <div className="landing-enter landing-delay-2 relative mx-auto w-full max-w-[34rem] lg:ml-auto">
            <div className="landing-glass relative overflow-hidden rounded-[2rem] p-3 shadow-2xl shadow-emerald-950/10 sm:rounded-[2.5rem] sm:p-4">
              <div
                className="absolute inset-0 bg-gradient-to-br from-white/75 via-white/30 to-primary/12"
                aria-hidden
              />
              <div className="relative rounded-[1.45rem] border border-white/80 bg-white/80 p-4 backdrop-blur-2xl sm:rounded-[2rem] sm:p-6">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="grid h-11 w-11 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-lg shadow-primary/15">
                      <Leaf className="h-5 w-5" aria-hidden />
                    </span>
                    <span>
                      <span className="block text-sm font-bold text-foreground">
                        Partner portal
                      </span>
                      <span className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                        <span className="h-1.5 w-1.5 rounded-full bg-success" />
                        Salama Farm Agrovet
                      </span>
                    </span>
                  </div>
                  <span className="rounded-full border border-primary/10 bg-primary/5 px-3 py-1.5 text-[11px] font-semibold text-primary">
                    DASHBOARD
                  </span>
                </div>

                <div className="mt-6 grid grid-cols-2 gap-3">
                  <div className="rounded-2xl border border-white bg-white/85 p-4 shadow-sm">
                    <div className="flex items-center justify-between text-muted-foreground">
                      <span className="text-xs font-medium">Inventory</span>
                      <Package className="h-4 w-4 text-primary" aria-hidden />
                    </div>
                    <p className="font-display mt-3 text-lg font-bold tracking-tight text-foreground">
                      Product management
                    </p>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      Organize your catalogue
                    </p>
                  </div>
                  <div className="rounded-2xl border border-white bg-white/85 p-4 shadow-sm">
                    <div className="flex items-center justify-between text-muted-foreground">
                      <span className="text-xs font-medium">Messages</span>
                      <MessagesSquare className="h-4 w-4 text-primary" aria-hidden />
                    </div>
                    <p className="font-display mt-3 text-lg font-bold tracking-tight text-foreground">
                      Farmer conversations
                    </p>
                    <p className="mt-1 text-[11px] text-muted-foreground">Support in real time</p>
                  </div>
                </div>

                <div className="mt-4 rounded-2xl border border-white bg-white/85 p-4 shadow-sm sm:p-5">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-foreground">Dashboard Overview</span>
                    <span className="grid h-8 w-8 place-items-center rounded-full bg-primary/7 text-primary">
                      <BarChart3 className="h-4 w-4" aria-hidden />
                    </span>
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-2">
                    {[
                      { icon: TrendingUp, label: "Sales overview" },
                      { icon: Package, label: "Active products" },
                      { icon: MessagesSquare, label: "Farmer messages" },
                      { icon: Users, label: "Follow-ups" },
                    ].map(({ icon: Icon, label }) => (
                      <div
                        key={label}
                        className="flex items-center gap-2 rounded-xl border border-border/60 bg-white/75 p-3"
                      >
                        <Icon className="h-4 w-4 shrink-0 text-primary" aria-hidden />
                        <span className="text-[11px] font-medium text-muted-foreground">
                          {label}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-4 flex items-center gap-3 rounded-2xl border border-white/90 bg-primary/5 p-3.5">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white text-primary shadow-sm">
                    <Activity className="h-4 w-4" aria-hidden />
                  </span>
                  <p className="text-xs leading-relaxed text-foreground/75">
                    Products, farmer conversations, and orders in one portal.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>

      <section
        id="features"
        className="relative z-10 scroll-mt-8 border-y border-white/60 bg-white/35 px-5 py-16 backdrop-blur-sm sm:px-8 sm:py-20 lg:px-12"
      >
        <div className="mx-auto max-w-7xl">
          <ScrollReveal className="mb-10 max-w-2xl sm:mb-12">
            <p className="text-xs font-bold tracking-[0.18em] text-primary uppercase">
              Made for your day-to-day
            </p>
            <h2 className="font-display mt-3 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              Your agrovet, all in one place.
            </h2>
            <p className="mt-3 text-sm leading-6 text-muted-foreground sm:text-base">
              Simple tools for the products, farmer conversations, and store details you already
              manage.
            </p>
          </ScrollReveal>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map(({ icon: Icon, title, text }, index) => (
              <ScrollReveal key={title} delay={index * 80}>
                <article className="landing-glass h-full rounded-3xl p-6 transition duration-300 hover:-translate-y-1 hover:bg-white/65 hover:shadow-xl sm:p-7">
                  <div className="flex items-center justify-between">
                    <span className="grid h-12 w-12 place-items-center rounded-2xl bg-primary/8 text-primary">
                      <Icon className="h-5 w-5" aria-hidden />
                    </span>
                  </div>
                  <h3 className="font-display mt-6 text-lg font-bold tracking-tight text-foreground">
                    {title}
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">{text}</p>
                </article>
              </ScrollReveal>
            ))}
          </div>
        </div>
      </section>

      <section className="relative z-10 px-5 py-16 sm:px-8 sm:py-20 lg:px-12">
        <div className="mx-auto max-w-7xl">
          <ScrollReveal className="mb-10 max-w-2xl sm:mb-12">
            <p className="text-xs font-bold tracking-[0.18em] text-primary uppercase">
              How it works
            </p>
            <h2 className="font-display mt-3 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              A simple path to grow together.
            </h2>
          </ScrollReveal>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5" role="list">
            {STEPS.map(({ number, icon: Icon, title, text }, index) => (
              <ScrollReveal key={number} delay={index * 70}>
                <article
                  className="landing-glass h-full rounded-3xl p-5 transition duration-300 hover:-translate-y-1 hover:bg-white/65 sm:p-6"
                  role="listitem"
                >
                  <div className="flex items-center justify-between">
                    <span className="grid h-11 w-11 place-items-center rounded-2xl bg-primary/8 text-primary">
                      <Icon className="h-5 w-5" aria-hidden />
                    </span>
                    <span className="font-display text-sm font-bold tracking-widest text-primary/45">
                      {number}
                    </span>
                  </div>
                  <h3 className="font-display mt-5 text-base font-bold leading-snug text-foreground">
                    {title}
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">{text}</p>
                </article>
              </ScrollReveal>
            ))}
          </div>
        </div>
      </section>

      <section
        id="about"
        className="relative z-10 scroll-mt-8 border-y border-white/60 bg-white/35 px-5 py-16 backdrop-blur-sm sm:px-8 sm:py-20 lg:px-12"
      >
        <div className="mx-auto grid max-w-7xl items-center gap-10 lg:grid-cols-[0.8fr_1.2fr]">
          <ScrollReveal>
            <p className="text-xs font-bold tracking-[0.18em] text-primary uppercase">About</p>
            <h2 className="font-display mt-3 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              A dashboard built around your work.
            </h2>
            <p className="mt-4 text-sm leading-6 text-muted-foreground sm:text-base">
              Salama Farm connects agrovet partners with the tools to manage inventory, follow
              farmer conversations, review orders, and keep store settings current — in one trusted
              partner portal.
            </p>
          </ScrollReveal>
          <ScrollReveal delay={100}>
            <DashboardPreview />
          </ScrollReveal>
        </div>
      </section>

      <section className="relative z-10 px-5 py-16 sm:px-8 sm:py-20 lg:px-12">
        <ScrollReveal className="landing-glass mx-auto max-w-5xl rounded-[2rem] px-6 py-12 text-center sm:px-12 sm:py-16">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-primary/8 text-primary">
            <Leaf className="h-6 w-6" aria-hidden />
          </span>
          <h2 className="font-display mt-6 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Ready to grow your agrovet business?
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base">
            Join Salama Farm and become part of a connected agricultural ecosystem.
          </p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Link
              to="/onboarding"
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-bold text-primary-foreground shadow-xl shadow-primary/20 transition hover:-translate-y-0.5 hover:bg-primary/90"
            >
              Create Agrovet Account <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
            <Link
              to="/login"
              className="inline-flex min-h-12 items-center justify-center rounded-full border border-white/80 bg-white/60 px-6 py-3 text-sm font-semibold text-foreground shadow-sm backdrop-blur-xl transition hover:bg-white/90"
            >
              Already a partner? Sign In
            </Link>
          </div>
        </ScrollReveal>
      </section>

      <SiteFooter />
    </main>
  );
}

function DashboardPreview() {
  const areas = [
    { icon: LayoutDashboard, label: "Overview" },
    { icon: Package, label: "Inventory" },
    { icon: MessagesSquare, label: "Messages" },
    { icon: Receipt, label: "Orders" },
    { icon: Users, label: "Follow-Ups" },
    { icon: Store, label: "Settings" },
  ];

  return (
    <div
      className="landing-glass relative overflow-hidden rounded-[2rem] p-3 shadow-2xl shadow-emerald-950/10 sm:rounded-[2.5rem] sm:p-4"
      role="img"
      aria-label="Illustration of the partner dashboard navigation and its overview, inventory, messages, orders, follow-ups, and settings sections"
    >
      <div className="absolute inset-0 bg-gradient-to-br from-white/75 via-white/25 to-primary/10" />
      <div className="relative overflow-hidden rounded-[1.45rem] border border-white/80 bg-white/80 backdrop-blur-2xl sm:rounded-[2rem]">
        <div className="flex items-center justify-between border-b border-border/60 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary text-primary-foreground">
              <Leaf className="h-5 w-5" aria-hidden />
            </span>
            <span>
              <span className="block text-sm font-bold text-foreground">Partner dashboard</span>
              <span className="block text-xs text-muted-foreground">Salama Farm Agrovet</span>
            </span>
          </div>
          <span className="hidden rounded-full bg-primary/5 px-3 py-1.5 text-[11px] font-semibold text-primary sm:inline-flex">
            OVERVIEW
          </span>
        </div>
        <div className="grid min-h-64 sm:grid-cols-[9rem_1fr]">
          <nav
            className="grid grid-cols-3 gap-1 border-b border-border/60 p-2 sm:block sm:space-y-1 sm:border-r sm:border-b-0 sm:p-3"
            aria-label="Dashboard areas preview"
          >
            {areas.map(({ icon: Icon, label }, index) => (
              <span
                key={label}
                className={`flex items-center gap-2 rounded-lg px-2 py-2 text-[11px] font-medium sm:px-2.5 ${
                  index === 0 ? "bg-primary/8 text-primary" : "text-muted-foreground"
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden />
                <span className="truncate">{label}</span>
              </span>
            ))}
          </nav>
          <div className="min-w-0 p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3">
              <span>
                <span className="block text-sm font-bold text-foreground">Dashboard Overview</span>
                <span className="mt-1 block text-xs text-muted-foreground">
                  Your agrovet activity at a glance
                </span>
              </span>
              <BarChart3 className="h-5 w-5 shrink-0 text-primary" aria-hidden />
            </div>
            <div className="mt-5 grid grid-cols-2 gap-2.5">
              {[
                { icon: TrendingUp, label: "Sales overview" },
                { icon: Package, label: "Active products" },
                { icon: MessagesSquare, label: "Farmer messages" },
                { icon: Users, label: "Follow-ups" },
              ].map(({ icon: Icon, label }) => (
                <div
                  key={label}
                  className="rounded-xl border border-border/60 bg-white/75 p-3 shadow-sm"
                >
                  <Icon className="h-4 w-4 text-primary" aria-hidden />
                  <span className="mt-2 block text-[11px] font-semibold text-foreground">
                    {label}
                  </span>
                </div>
              ))}
            </div>
            <div className="mt-3 flex items-center gap-2 rounded-xl border border-border/60 bg-white/75 p-3">
              <Activity className="h-4 w-4 shrink-0 text-primary" aria-hidden />
              <span className="text-[11px] font-medium text-muted-foreground">
                Products, conversations, and orders in one portal
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function ScrollReveal({
  children,
  className = "",
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    if (!("IntersectionObserver" in window)) {
      setIsVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          observer.unobserve(entry.target);
        }
      },
      { threshold: 0.12 },
    );
    observer.observe(element);

    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={`landing-reveal ${isVisible ? "is-visible" : ""} ${className}`}
      style={{ transitionDelay: `${delay}ms` }}
    >
      {children}
    </div>
  );
}

function localDateKey(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function orderDateKey(order: { date: string; paidAt: string | null }) {
  if (order.paidAt) {
    const d = new Date(order.paidAt);
    if (!Number.isNaN(d.getTime())) return localDateKey(d);
  }
  const raw = String(order.date ?? "").trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(raw)) return raw.slice(0, 10);
  const parsed = new Date(raw);
  if (!Number.isNaN(parsed.getTime())) return localDateKey(parsed);
  return "";
}

function DashboardPage() {
  const {
    orders,
    products,
    productsLoading,
    productsReady,
    ordersLoading,
    ordersReady,
    threads,
    unreadMessages,
    profile,
    appVisits,
    appVisitsReady,
    appVisitsLoading,
    weeklySales,
    weeklySalesLoading,
    weeklySalesReady,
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
  const appVisitsHeadline = appVisitsReady
    ? String(appVisits?.arrivedThisWeek ?? 0)
    : appVisitsLoading
      ? "…"
      : "—";
  const appVisitsNote = appVisitsReady
    ? `${appVisits?.arrivedCount ?? 0} arrived total · ${appVisits?.startedCount ?? 0} in progress`
    : "Customer Get Directions arrivals";

  const metrics = useMemo(() => {
    const today = localDateKey();
    const monthPrefix = today.slice(0, 7);

    const totalProducts = products.length;
    const published = products.filter((p) => p.status === "published").length;
    const draft = products.filter((p) => p.status === "draft").length;
    const outOfStock = products.filter((p) => p.stock <= 0).length;
    const lowStock = products.filter((p) => p.stock > 0 && p.stock < 5).length;
    const todaysOrders = orders.filter((o) => orderDateKey(o) === today).length;
    const monthlySales = orders
      .filter((o) => orderDateKey(o).startsWith(monthPrefix))
      .reduce((sum, o) => sum + o.amount, 0);

    return {
      totalProducts,
      published,
      draft,
      lowStock,
      outOfStock,
      unreadMessages,
      todaysOrders,
      monthlySales,
      alerts: products.filter((p) => stockStatus(p) !== "In Stock"),
    };
  }, [orders, products, unreadMessages]);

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
      : `${storeLabel} · business overview`;

  const chartsBusy = weeklySalesLoading && !weeklySalesReady;
  const chartsEmpty = weeklySalesReady && chartRows.length === 0;
  const metricsBusy = (productsLoading && !productsReady) || (ordersLoading && !ordersReady);
  const { alerts } = metrics;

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
      {metricsBusy ? (
        <PortalMetricSkeleton />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 sm:gap-4">
          <Metric
            icon={Package}
            label="Total products"
            value={String(metrics.totalProducts)}
            note="All items in your catalogue"
            tone="default"
          />
          <Metric
            icon={PackageOpen}
            label="Published products"
            value={String(metrics.published)}
            note="Visible to farmers"
            tone="success"
          />
          <Metric
            icon={FileWarning}
            label="Draft products"
            value={String(metrics.draft)}
            note="Not yet published"
            tone="muted"
          />
          <Metric
            icon={AlertTriangle}
            label="Low stock"
            value={String(metrics.lowStock)}
            note="Fewer than 5 units left"
            tone={metrics.lowStock > 0 ? "warning" : "default"}
          />
          <Metric
            icon={PackageX}
            label="Out of stock"
            value={String(metrics.outOfStock)}
            note="Zero units on the shelf"
            tone={metrics.outOfStock > 0 ? "danger" : "default"}
          />
          <Metric
            icon={MessagesSquare}
            label="Unread messages"
            value={String(metrics.unreadMessages)}
            note={`${threads.length} farmer conversations`}
            tone={metrics.unreadMessages > 0 ? "warning" : "default"}
          />
          <Metric
            icon={Receipt}
            label="Today's orders"
            value={String(metrics.todaysOrders)}
            note="Orders recorded today"
            tone="default"
          />
          <Metric
            icon={TrendingUp}
            label="Monthly sales"
            value={formatKES(metrics.monthlySales)}
            note="Sales in the current month"
            tone="success"
          />
          <Metric
            icon={TrendingUp}
            label="Total revenue"
            value={formatKES(revenue)}
            note="All recorded M-Pesa sales"
            tone="success"
          />
          <Metric
            icon={Users}
            label="Pending follow-ups"
            value={String(pending)}
            note="Customers awaiting a check-in"
            tone={pending > 0 ? "warning" : "default"}
          />
          <Metric
            icon={MapPin}
            label="App visits"
            value={appVisitsHeadline}
            note={appVisitsNote}
            tone="default"
          />
          <Metric
            icon={MousePointerClick}
            label="Product clicks (7 days)"
            value={clicks ? String(clicks.last7Days) : clicksFailed ? "—" : "…"}
            note={
              clicks ? `${clicks.today} today · ${clicks.total} all time` : "Taps in the mobile app"
            }
            tone="default"
          />
        </div>
      )}

      <div className="mt-5 grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader className="pb-2">
            <CardTitle className="font-display text-base">Weekly sales by category</CardTitle>
          </CardHeader>
          <CardContent className="h-56 min-w-0 overflow-x-auto pl-0 sm:h-72">
            {chartsBusy ? (
              <div className="flex h-full flex-col justify-end gap-2 px-4 pb-2">
                <Skeleton className="h-24 w-full rounded-md" />
                <Skeleton className="h-16 w-4/5 rounded-md" />
                <Skeleton className="h-20 w-3/5 rounded-md" />
              </div>
            ) : chartsEmpty ? (
              <PortalEmptyState
                icon={BarChart3}
                title="No sales recorded yet"
                description="Weekly category sales will appear here once orders come in."
                className="h-full border-0 bg-transparent py-8"
              />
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
            <CardTitle className="font-display text-base">Revenue trend</CardTitle>
          </CardHeader>
          <CardContent className="h-56 min-w-0 overflow-x-auto pl-0 sm:h-72">
            {chartsBusy ? (
              <div className="flex h-full items-end px-4 pb-4">
                <Skeleton className="h-32 w-full rounded-md" />
              </div>
            ) : chartsEmpty ? (
              <PortalEmptyState
                icon={TrendingUp}
                title="No revenue trend yet"
                description="Your weekly revenue line will show once sales start."
                className="h-full border-0 bg-transparent py-8"
              />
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

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 font-display text-base">
              <AlertTriangle className="h-4 w-4 text-warning" /> Stock & expiry alerts
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {productsLoading && !productsReady ? (
              <PortalListSkeleton rows={3} />
            ) : (
              <>
                {alerts.slice(0, 5).map((p) => {
                  const cover = p.images?.[0] ?? p.imageUrl;
                  return (
                    <div
                      key={p.id}
                      className="flex items-center gap-3 rounded-md border border-border bg-card p-2.5 transition-colors hover:bg-accent/40"
                    >
                      <span className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-md bg-muted text-lg">
                        {cover ? (
                          <img src={cover} alt="" className="h-full w-full object-cover" />
                        ) : (
                          p.image
                        )}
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
                  );
                })}
                {!alerts.length ? (
                  <PortalEmptyState
                    icon={Package}
                    title="All stock is healthy"
                    description="No low-stock or expiry alerts right now."
                    className="py-8"
                  />
                ) : null}
              </>
            )}
            <Button asChild variant="outline" size="sm" className="w-full">
              <Link to="/inventory">Manage inventory</Link>
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 font-display text-base">
              <Receipt className="h-4 w-4 text-primary" /> Latest orders
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {ordersLoading && !ordersReady ? (
              <PortalListSkeleton rows={3} />
            ) : orders.length === 0 ? (
              <PortalEmptyState
                icon={Receipt}
                title="No orders yet"
                description="Counter and farmer orders will show up here."
                className="py-8"
              />
            ) : (
              orders.slice(0, 5).map((o) => (
                <div
                  key={o.id}
                  className="flex flex-wrap items-center gap-2 rounded-md border border-border bg-card p-2.5 transition-colors hover:bg-accent/40"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{o.customer}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {o.product} · {o.mpesaCode}
                    </span>
                  </span>
                  <ChannelBadge channel={o.channel} />
                  <span className="text-sm font-semibold tabular-nums text-primary">
                    {formatKES(o.amount)}
                  </span>
                </div>
              ))
            )}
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
  tone = "default",
}: {
  icon: typeof TrendingUp;
  label: string;
  value: string;
  note: string;
  tone?: "default" | "success" | "warning" | "danger" | "muted";
}) {
  return (
    <Card className="transition-colors hover:border-primary/25 hover:bg-accent/20">
      <CardContent className="p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {label}
          </span>
          <span
            className={cn(
              "grid h-8 w-8 place-items-center rounded-md border",
              tone === "default" && "border-primary/20 bg-primary-soft text-primary",
              tone === "success" && "border-success/25 bg-success/10 text-success",
              tone === "warning" && "border-warning/30 bg-warning/15 text-warning-foreground",
              tone === "danger" && "border-destructive/25 bg-destructive/10 text-destructive",
              tone === "muted" && "border-border bg-muted text-muted-foreground",
            )}
          >
            <Icon className="h-4 w-4" />
          </span>
        </div>
        <p className="mt-2 truncate font-display text-2xl font-bold tabular-nums tracking-tight text-foreground">
          {value}
        </p>
        <p className="mt-0.5 truncate text-xs text-muted-foreground">{note}</p>
      </CardContent>
    </Card>
  );
}
