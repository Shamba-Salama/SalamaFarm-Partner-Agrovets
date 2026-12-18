import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import {
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  ShieldAlert,
  ShieldCheck,
  ShoppingCart,
  Store,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";

import { BrandLogo } from "@/components/BrandLogo";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useAuth } from "@/lib/auth-context";
import { cn } from "@/lib/utils";

const nav = [
  { to: "/admin-portal", label: "Overview", icon: LayoutDashboard, exact: true },
  { to: "/admin-portal/stores", label: "Agrovets & stores", icon: Store, exact: false },
  { to: "/admin-portal/products", label: "Products", icon: Package, exact: false },
  { to: "/admin-portal/purchases", label: "Mobile purchases", icon: ShoppingCart, exact: false },
] as const;

/** Shell for the staff-only platform dashboard. Vendors get a no-access screen. */
export function AdminLayout({
  title,
  subtitle,
  actions,
  children,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const navigate = useNavigate();
  const { isAuthenticated, isBootstrapping, vendor, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!isBootstrapping && !isAuthenticated) void navigate({ to: "/login" });
  }, [isAuthenticated, isBootstrapping, navigate]);

  if (isBootstrapping || !isAuthenticated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background text-sm text-muted-foreground">
        {isBootstrapping ? "Loading…" : "Redirecting to sign in…"}
      </div>
    );
  }

  if (!vendor?.is_staff) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4">
        <div className="max-w-sm text-center">
          <ShieldAlert className="mx-auto h-10 w-10 text-muted-foreground" />
          <h1 className="mt-3 text-lg font-semibold">Staff only</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            The admin dashboard is for the SalamaFarm team. Your account is a vendor account.
          </p>
          <Button asChild className="mt-5">
            <Link to="/">Go to my store dashboard</Link>
          </Button>
        </div>
      </div>
    );
  }

  const sidebar = (onNavigate?: () => void) => (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2 px-2">
        <BrandLogo />
      </div>
      <span className="mx-2 mt-3 inline-flex w-fit items-center gap-1 rounded-full bg-sidebar-accent px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-sidebar-accent-foreground">
        <ShieldCheck className="h-3 w-3" /> Admin
      </span>
      <nav className="mt-6 flex flex-1 flex-col gap-1">
        {nav.map((item) => (
          <Link
            key={item.to}
            to={item.to}
            onClick={onNavigate}
            activeOptions={{ exact: item.exact }}
            className="flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-sidebar-foreground/80 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
            activeProps={{
              className: "bg-sidebar-accent text-sidebar-accent-foreground",
            }}
          >
            <item.icon className="h-4 w-4" />
            {item.label}
          </Link>
        ))}
      </nav>
      <div className="border-t border-sidebar-border pt-3">
        <p className="truncate px-2 text-xs text-sidebar-foreground/70">{vendor.email}</p>
        <Button
          variant="ghost"
          size="sm"
          className="mt-2 w-full justify-start text-sidebar-foreground/80"
          onClick={() => logout()}
        >
          <LogOut className="mr-2 h-4 w-4" /> Sign out
        </Button>
      </div>
    </div>
  );

  return (
    <div className="min-h-svh overflow-x-clip bg-background">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 bg-sidebar px-3 py-5 lg:block">
        {sidebar()}
      </aside>
      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent
          side="left"
          className="w-72 max-w-[85vw] border-sidebar-border bg-sidebar p-3 text-sidebar-foreground"
        >
          <SheetHeader className="sr-only">
            <SheetTitle>Admin navigation</SheetTitle>
            <SheetDescription>Navigate the admin dashboard.</SheetDescription>
          </SheetHeader>
          {sidebar(() => setMenuOpen(false))}
        </SheetContent>
      </Sheet>

      <div className="min-w-0 lg:pl-60">
        <header className="sticky top-0 z-20 border-b border-border bg-card/95 px-3 py-3 backdrop-blur sm:px-6">
          <div className="flex flex-wrap items-center gap-3">
            <Button
              size="icon"
              variant="ghost"
              className="lg:hidden"
              onClick={() => setMenuOpen(true)}
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </Button>
            <div className="min-w-0 flex-1">
              <h1 className="truncate text-lg font-semibold tracking-tight">{title}</h1>
              {subtitle ? (
                <p className="truncate text-xs text-muted-foreground">{subtitle}</p>
              ) : null}
            </div>
            {actions}
          </div>
        </header>
        <main className="px-3 py-4 sm:px-6 sm:py-6">{children}</main>
      </div>
    </div>
  );
}

/** Prev / next pager for the admin tables (DRF PageNumberPagination). */
export function Pager({
  page,
  pageSize,
  count,
  onPage,
}: {
  page: number;
  pageSize: number;
  count: number;
  onPage: (page: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(count / pageSize));
  if (count === 0) return null;
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, count);
  return (
    <div className="mt-4 flex items-center justify-between gap-2 text-sm text-muted-foreground">
      <span className="tabular-nums">
        {from}–{to} of {count}
      </span>
      <div className="flex gap-2">
        <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => onPage(page - 1)}>
          Previous
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={page >= pages}
          onClick={() => onPage(page + 1)}
        >
          Next
        </Button>
      </div>
    </div>
  );
}

/** Small "status dot + label" chip so state is never colour-only. */
export function StateChip({ ok, yes, no }: { ok: boolean; yes: string; no: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs">
      <span
        aria-hidden
        className={cn("h-2 w-2 rounded-full", ok ? "bg-success" : "bg-muted-foreground/40")}
      />
      {ok ? yes : no}
    </span>
  );
}

export function ErrorCard({ message }: { message: string }) {
  return (
    <Card>
      <CardContent className="py-10 text-center text-sm text-destructive">{message}</CardContent>
    </Card>
  );
}

/** Debounce a fast-changing value (search boxes) before it hits the API. */
export function useDebounced<T>(value: T, ms = 300): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

/** True once the session is restored and belongs to staff — gate admin queries on it. */
export function useIsStaff(): boolean {
  const { isBootstrapping, vendor } = useAuth();
  return !isBootstrapping && Boolean(vendor?.is_staff);
}
