import { useNavigate } from "@tanstack/react-router";
import {
  AlertTriangle,
  Bell,
  CheckCheck,
  MessagesSquare,
  PackageCheck,
  PackageMinus,
  PackageX,
  Receipt,
  Trash2,
} from "lucide-react";
import { useEffect, useRef, type ComponentType, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useAuth } from "@/lib/auth-context";
import {
  NotificationsProvider,
  useNotifications,
  type AppNotification,
  type NotificationType,
} from "@/lib/notifications-store";
import { usePortal } from "@/lib/portal-store";
import { cn } from "@/lib/utils";

/** Provider + event bridge; mount inside AuthProvider and PortalProvider. */
export function NotificationsShell({ children }: { children: ReactNode }) {
  const { vendor, isAuthenticated } = useAuth();
  const scope = vendor ? `vendor-${vendor.id}` : "anon";
  return (
    <NotificationsProvider scope={scope}>
      {isAuthenticated ? <NotificationEventsBridge /> : null}
      {children}
    </NotificationsProvider>
  );
}

function stockBucket(stock: unknown): "ok" | "low" | "out" {
  const n = typeof stock === "number" && Number.isFinite(stock) ? stock : 0;
  if (n <= 0) return "out";
  if (n < 5) return "low";
  return "ok";
}

function relativeTime(iso: string) {
  try {
    const then = new Date(iso).getTime();
    if (Number.isNaN(then)) return "";
    const diffSec = Math.round((Date.now() - then) / 1000);
    if (diffSec < 45) return "Just now";
    if (diffSec < 3600) return `${Math.max(1, Math.round(diffSec / 60))}m ago`;
    if (diffSec < 86400) return `${Math.max(1, Math.round(diffSec / 3600))}h ago`;
    if (diffSec < 604800) return `${Math.max(1, Math.round(diffSec / 86400))}d ago`;
    return new Date(iso).toLocaleDateString("en-KE", { day: "numeric", month: "short" });
  } catch {
    return "";
  }
}

const TYPE_ICON: Record<NotificationType, ComponentType<{ className?: string }>> = {
  message: MessagesSquare,
  order: Receipt,
  low_stock: AlertTriangle,
  out_of_stock: PackageX,
  product_published: PackageCheck,
  product_unpublished: PackageMinus,
};

/** Watches portal data and emits in-app notifications (client-side). Never throws. */
export function NotificationEventsBridge() {
  const { addNotification } = useNotifications();
  const { lastIncoming, orders, ordersReady, products, productsReady } = usePortal();

  const seenOrders = useRef<Set<string> | null>(null);
  const stockState = useRef<Map<string, "ok" | "low" | "out">>(new Map());
  const bootstrapped = useRef({ orders: false, products: false });

  useEffect(() => {
    try {
      const list = Array.isArray(orders) ? orders : [];
      if (!ordersReady) {
        bootstrapped.current.orders = false;
        seenOrders.current = null;
        return;
      }
      if (!bootstrapped.current.orders) {
        seenOrders.current = new Set(list.map((o) => o.id).filter(Boolean));
        bootstrapped.current.orders = true;
        return;
      }
      const seen = seenOrders.current ?? new Set<string>();
      for (const order of list) {
        if (!order?.id || seen.has(order.id)) continue;
        seen.add(order.id);
        const amount =
          typeof order.amount === "number" && Number.isFinite(order.amount)
            ? order.amount.toLocaleString("en-KE")
            : "0";
        addNotification({
          type: "order",
          title: "New order",
          body: `${order.customer || "Customer"} · ${order.product || "Product"} · ${amount} KES`,
          meta: { orderId: order.id },
          dedupeKey: `order-${order.id}`,
        });
      }
      seenOrders.current = seen;
    } catch {
      /* never break portal */
    }
  }, [orders, ordersReady, addNotification]);

  useEffect(() => {
    try {
      const list = Array.isArray(products) ? products : [];
      if (!productsReady) {
        bootstrapped.current.products = false;
        stockState.current = new Map();
        return;
      }
      if (!bootstrapped.current.products) {
        const next = new Map<string, "ok" | "low" | "out">();
        for (const product of list) {
          if (!product?.id) continue;
          next.set(product.id, stockBucket(product.stock));
        }
        stockState.current = next;
        bootstrapped.current.products = true;
        return;
      }

      for (const product of list) {
        if (!product?.id) continue;
        const next = stockBucket(product.stock);
        const prev = stockState.current.get(product.id) ?? "ok";
        stockState.current.set(product.id, next);
        if (next === prev) continue;

        const name = product.name || "Product";
        if (next === "out") {
          addNotification({
            type: "out_of_stock",
            title: "Out of stock",
            body: `${name} has 0 units left`,
            meta: { productId: product.id },
            dedupeKey: `out-${product.id}`,
          });
        } else if (next === "low" && prev === "ok") {
          const units = typeof product.stock === "number" ? product.stock : 0;
          addNotification({
            type: "low_stock",
            title: "Low stock",
            body: `${name} has only ${units} unit${units === 1 ? "" : "s"} left`,
            meta: { productId: product.id },
            dedupeKey: `low-${product.id}`,
          });
        }
      }
    } catch {
      /* never break portal */
    }
  }, [products, productsReady, addNotification]);

  useEffect(() => {
    try {
      if (!lastIncoming?.thread?.id) return;
      const { thread, text, key } = lastIncoming;
      addNotification({
        type: "message",
        title: `Message from ${thread.farmer || "Farmer"}`,
        body: text || "New farmer message",
        meta: { threadId: thread.id },
        dedupeKey: `message-${key || thread.id}`,
      });
    } catch {
      /* never break portal */
    }
  }, [lastIncoming, addNotification]);

  return null;
}

export function NotificationCenter() {
  const navigate = useNavigate();
  const { openChat } = usePortal();
  const {
    notifications,
    unreadCount,
    markRead,
    markAllRead,
    removeNotification,
    clearAll,
  } = useNotifications();

  const onOpen = (n: AppNotification) => {
    try {
      markRead(n.id);
      const meta = n.meta ?? {};
      if (n.type === "message" && meta.threadId) {
        void openChat(meta.threadId);
        void navigate({ to: "/messages" });
        return;
      }
      if (n.type === "order") {
        void navigate({ to: "/orders" });
        return;
      }
      if (
        n.type === "low_stock" ||
        n.type === "out_of_stock" ||
        n.type === "product_published" ||
        n.type === "product_unpublished"
      ) {
        void navigate({ to: "/inventory" });
      }
    } catch {
      /* deep-link failures should not crash UI */
    }
  };

  const items = Array.isArray(notifications) ? notifications : [];
  const unread = typeof unreadCount === "number" ? unreadCount : 0;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          size="sm"
          variant="outline"
          className="relative shrink-0"
          aria-label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
        >
          <Bell className="h-4 w-4" />
          {unread > 0 ? (
            <span className="absolute -right-1.5 -top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-destructive px-1 text-[10px] font-bold leading-none text-destructive-foreground">
              {unread > 99 ? "99+" : unread}
            </span>
          ) : null}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="w-[min(100vw-1.5rem,22rem)] p-0"
        sideOffset={8}
      >
        <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-2.5">
          <div>
            <p className="text-sm font-semibold">Notifications</p>
            <p className="text-[11px] text-muted-foreground">
              {unread > 0 ? `${unread} unread` : "You're all caught up"}
            </p>
          </div>
          <div className="flex items-center gap-1">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              disabled={unread === 0}
              onClick={() => markAllRead()}
              aria-label="Mark all as read"
              title="Mark all as read"
            >
              <CheckCheck className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-muted-foreground hover:text-destructive"
              disabled={items.length === 0}
              onClick={() => clearAll()}
              aria-label="Clear all notifications"
              title="Clear all"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {items.length === 0 ? (
          <div className="flex flex-col items-center gap-3 px-4 py-10 text-center">
            <span className="grid h-12 w-12 place-items-center rounded-lg border border-border bg-primary-soft text-primary">
              <Bell className="h-5 w-5" aria-hidden />
            </span>
            <div className="space-y-1">
              <p className="text-sm font-semibold">No notifications yet</p>
              <p className="max-w-[16rem] text-xs text-muted-foreground">
                New messages, orders, and stock alerts will show up here.
              </p>
            </div>
          </div>
        ) : (
          <ScrollArea className="h-[min(24rem,60vh)]">
            <ul className="space-y-1 p-1.5">
              {items.map((n) => {
                if (!n?.id) return null;
                const Icon = TYPE_ICON[n.type] ?? Bell;
                return (
                  <li key={n.id} className="group relative">
                    <button
                      type="button"
                      onClick={() => onOpen(n)}
                      className={cn(
                        "flex w-full gap-2.5 rounded-md border px-2.5 py-2.5 text-left transition-colors",
                        n.read
                          ? "border-transparent hover:bg-muted/70"
                          : "border-primary/15 bg-primary-soft/70 hover:bg-primary-soft",
                      )}
                    >
                      <span
                        className={cn(
                          "mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-md border",
                          n.type === "out_of_stock" || n.type === "low_stock"
                            ? "border-warning/30 bg-warning/15 text-warning-foreground"
                            : n.type === "order"
                              ? "border-success/25 bg-success/10 text-success"
                              : n.type === "message"
                                ? "border-info/25 bg-info/10 text-info"
                                : !n.read
                                  ? "border-primary/20 bg-card text-primary"
                                  : "border-border bg-muted text-muted-foreground",
                        )}
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                      <span className="min-w-0 flex-1 pr-6">
                        <span className="flex items-start justify-between gap-2">
                          <span className="truncate text-sm font-medium">{n.title || "Update"}</span>
                          <span className="shrink-0 text-[10px] text-muted-foreground">
                            {relativeTime(n.createdAt)}
                          </span>
                        </span>
                        <span className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                          {n.body || ""}
                        </span>
                        {!n.read ? (
                          <span className="mt-1.5 inline-flex items-center gap-1 text-[10px] font-medium text-primary">
                            <span className="inline-block h-1.5 w-1.5 rounded-full bg-primary" />
                            Unread
                          </span>
                        ) : null}
                      </span>
                    </button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="absolute right-1.5 top-1.5 h-7 w-7 opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
                      onClick={(e) => {
                        e.stopPropagation();
                        removeNotification(n.id);
                      }}
                      aria-label="Delete notification"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </li>
                );
              })}
            </ul>
          </ScrollArea>
        )}
      </PopoverContent>
    </Popover>
  );
}
