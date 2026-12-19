import {
  createContext,
  createElement,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export type NotificationType =
  | "message"
  | "order"
  | "low_stock"
  | "out_of_stock"
  | "product_published"
  | "product_unpublished";

export type NotificationMeta = {
  threadId?: string;
  orderId?: string;
  productId?: string;
  dedupeKey?: string;
};

export type AppNotification = {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  createdAt: string;
  read: boolean;
  meta: NotificationMeta;
};

export type NotificationInput = {
  type: NotificationType;
  title: string;
  body: string;
  meta?: NotificationMeta;
  dedupeKey?: string;
};

const MAX_NOTIFICATIONS = 100;
const STORAGE_PREFIX = "salama_agrovet_notifications_v1:";

const NOTIFICATION_TYPES = new Set<NotificationType>([
  "message",
  "order",
  "low_stock",
  "out_of_stock",
  "product_published",
  "product_unpublished",
]);

type Emitter = (input: NotificationInput) => void;

const emitters = new Set<Emitter>();

function asText(value: unknown, fallback = ""): string {
  if (typeof value === "string") return value;
  if (value == null) return fallback;
  try {
    return String(value);
  } catch {
    return fallback;
  }
}

function sanitizeMeta(meta: unknown): NotificationMeta {
  if (!meta || typeof meta !== "object") return {};
  const raw = meta as Record<string, unknown>;
  const next: NotificationMeta = {};
  if (typeof raw.threadId === "string") next.threadId = raw.threadId;
  if (typeof raw.orderId === "string") next.orderId = raw.orderId;
  if (typeof raw.productId === "string") next.productId = raw.productId;
  if (typeof raw.dedupeKey === "string") next.dedupeKey = raw.dedupeKey;
  return next;
}

function sanitizeInput(input: NotificationInput): NotificationInput | null {
  try {
    if (!input || typeof input !== "object") return null;
    if (!NOTIFICATION_TYPES.has(input.type)) return null;
    const title = asText(input.title).trim();
    const body = asText(input.body).trim();
    if (!title) return null;
    return {
      type: input.type,
      title,
      body,
      meta: sanitizeMeta(input.meta),
      dedupeKey:
        typeof input.dedupeKey === "string" && input.dedupeKey
          ? input.dedupeKey
          : undefined,
    };
  } catch {
    return null;
  }
}

/** Fire a notification from non-React code (e.g. portal-store actions). Never throws. */
export function emitNotification(input: NotificationInput) {
  try {
    const safe = sanitizeInput(input);
    if (!safe) return;
    emitters.forEach((emit) => {
      try {
        emit(safe);
      } catch {
        /* ignore listener failures */
      }
    });
  } catch {
    /* never break callers */
  }
}

function subscribeEmitter(emit: Emitter) {
  emitters.add(emit);
  return () => {
    emitters.delete(emit);
  };
}

function canUseStorage() {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

function storageKey(scope: string) {
  return `${STORAGE_PREFIX}${asText(scope, "anon") || "anon"}`;
}

function readStored(scope: string): AppNotification[] {
  if (!canUseStorage()) return [];
  try {
    const raw = window.localStorage.getItem(storageKey(scope));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((row): AppNotification | null => {
        try {
          if (!row || typeof row !== "object") return null;
          const n = row as Record<string, unknown>;
          const type = n.type;
          if (typeof type !== "string" || !NOTIFICATION_TYPES.has(type as NotificationType)) {
            return null;
          }
          const id = asText(n.id);
          const title = asText(n.title).trim();
          if (!id || !title) return null;
          return {
            id,
            type: type as NotificationType,
            title,
            body: asText(n.body),
            createdAt: asText(n.createdAt, new Date(0).toISOString()),
            read: Boolean(n.read),
            meta: sanitizeMeta(n.meta),
          };
        } catch {
          return null;
        }
      })
      .filter((n): n is AppNotification => n != null)
      .slice(0, MAX_NOTIFICATIONS);
  } catch {
    return [];
  }
}

function writeStored(scope: string, items: AppNotification[]) {
  if (!canUseStorage()) return;
  try {
    window.localStorage.setItem(
      storageKey(scope),
      JSON.stringify(Array.isArray(items) ? items.slice(0, MAX_NOTIFICATIONS) : []),
    );
  } catch {
    /* quota / private mode — ignore */
  }
}

function uid() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

type Ctx = {
  notifications: AppNotification[];
  unreadCount: number;
  addNotification: (input: NotificationInput) => AppNotification | null;
  markRead: (id: string) => void;
  markAllRead: () => void;
  removeNotification: (id: string) => void;
  clearAll: () => void;
};

const NotificationsContext = createContext<Ctx | null>(null);

export function NotificationsProvider({
  scope = "anon",
  children,
}: {
  scope?: string;
  children: ReactNode;
}) {
  const [notifications, setNotifications] = useState<AppNotification[]>(() => {
    try {
      return readStored(scope);
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      setNotifications(readStored(scope));
    } catch {
      setNotifications([]);
    }
  }, [scope]);

  useEffect(() => {
    try {
      writeStored(scope, notifications);
    } catch {
      /* ignore persistence failures */
    }
  }, [scope, notifications]);

  const addNotification = useCallback((input: NotificationInput) => {
    try {
      const safe = sanitizeInput(input);
      if (!safe) return null;

      const dedupeKey = safe.dedupeKey ?? safe.meta?.dedupeKey;
      const created: AppNotification = {
        id: uid(),
        type: safe.type,
        title: safe.title,
        body: safe.body,
        createdAt: new Date().toISOString(),
        read: false,
        meta: {
          ...safe.meta,
          ...(dedupeKey ? { dedupeKey } : {}),
        },
      };

      setNotifications((prev) => {
        const list = Array.isArray(prev) ? prev : [];
        if (dedupeKey) {
          const exists = list.some(
            (n) => !n.read && (n.meta?.dedupeKey === dedupeKey || n.id === dedupeKey),
          );
          if (exists) return list;
        }
        return [created, ...list].slice(0, MAX_NOTIFICATIONS);
      });

      return created;
    } catch {
      return null;
    }
  }, []);

  useEffect(
    () =>
      subscribeEmitter((input) => {
        try {
          addNotification(input);
        } catch {
          /* ignore */
        }
      }),
    [addNotification],
  );

  const markRead = useCallback((id: string) => {
    try {
      const target = asText(id);
      if (!target) return;
      setNotifications((prev) =>
        (Array.isArray(prev) ? prev : []).map((n) =>
          n.id === target ? { ...n, read: true } : n,
        ),
      );
    } catch {
      /* ignore */
    }
  }, []);

  const markAllRead = useCallback(() => {
    try {
      setNotifications((prev) =>
        (Array.isArray(prev) ? prev : []).map((n) => (n.read ? n : { ...n, read: true })),
      );
    } catch {
      /* ignore */
    }
  }, []);

  const removeNotification = useCallback((id: string) => {
    try {
      const target = asText(id);
      if (!target) return;
      setNotifications((prev) => (Array.isArray(prev) ? prev : []).filter((n) => n.id !== target));
    } catch {
      /* ignore */
    }
  }, []);

  const clearAll = useCallback(() => {
    try {
      setNotifications([]);
    } catch {
      /* ignore */
    }
  }, []);

  const unreadCount = useMemo(() => {
    try {
      return (Array.isArray(notifications) ? notifications : []).reduce(
        (sum, n) => sum + (n.read ? 0 : 1),
        0,
      );
    } catch {
      return 0;
    }
  }, [notifications]);

  const value = useMemo<Ctx>(
    () => ({
      notifications: Array.isArray(notifications) ? notifications : [],
      unreadCount,
      addNotification,
      markRead,
      markAllRead,
      removeNotification,
      clearAll,
    }),
    [
      notifications,
      unreadCount,
      addNotification,
      markRead,
      markAllRead,
      removeNotification,
      clearAll,
    ],
  );

  // Keep this module JSX-free (.ts) so Vite/oxc can transform it safely.
  return createElement(NotificationsContext.Provider, { value }, children);
}

export function useNotifications() {
  const ctx = useContext(NotificationsContext);
  if (!ctx) throw new Error("useNotifications must be used inside NotificationsProvider");
  return ctx;
}
