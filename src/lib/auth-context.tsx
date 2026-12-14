import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useNavigate } from "@tanstack/react-router";

import { api, setUnauthorizedHandler } from "@/lib/api-client";
import { ApiError, messageFromUnknown } from "@/lib/api-error";
import { clearTokens, getAccessToken, setTokens } from "@/lib/auth-storage";
import { usePortal } from "@/lib/portal-store";
import { apiStoreToProfile, type ApiStore } from "@/lib/store-api";

export type StoreSummary = {
  id: number;
  name: string;
  town: string;
  county: string;
  till: string;
  attendant_phone: string;
  open: boolean;
  onboarded: boolean;
};

export type VendorMe = {
  id: number;
  email: string;
  phone: string;
  /** SalamaFarm staff — may open /admin-portal. */
  is_staff?: boolean;
  created_at: string;
  store: StoreSummary | null;
};

/** Staff accounts without a store only use the admin dashboard. */
export const isAdminOnly = (me: VendorMe | null | undefined) => Boolean(me?.is_staff && !me.store);

/** Where to land after sign-in. */
export const homePathFor = (me: VendorMe | null | undefined) =>
  isAdminOnly(me) ? "/admin-portal" : "/";

type TokenPair = { access: string; refresh: string };

type RegisterInput = {
  email: string;
  password: string;
  phone?: string;
  store: {
    name: string;
    town: string;
    county: string;
    till: string;
    attendant_phone: string;
  };
};

type AuthCtx = {
  vendor: VendorMe | null;
  isAuthenticated: boolean;
  isBootstrapping: boolean;
  login: (email: string, password: string) => Promise<VendorMe>;
  register: (input: RegisterInput) => Promise<VendorMe>;
  requestPasswordReset: (email: string) => Promise<void>;
  completePasswordReset: (input: {
    uid: string;
    token: string;
    password: string;
  }) => Promise<VendorMe | null>;
  logout: () => void;
  refreshMe: () => Promise<VendorMe | null>;
};

const AuthContext = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const {
    refreshStore,
    resetProfile,
    hydrateProfile,
    refreshProducts,
    resetProducts,
    refreshOrders,
    resetOrders,
    refreshCustomers,
    resetCustomers,
    refreshWeeklySales,
    resetWeeklySales,
    refreshAppVisits,
    resetAppVisits,
    refreshThreads,
    resetThreads,
  } = usePortal();
  const navigate = useNavigate();
  const [vendor, setVendor] = useState<VendorMe | null>(null);
  const [isBootstrapping, setIsBootstrapping] = useState(true);

  const loadStoreProfile = useCallback(async () => {
    try {
      await refreshStore();
    } catch (err) {
      console.warn("Failed to load store profile", err);
      throw err;
    }
  }, [refreshStore]);

  const loadProducts = useCallback(async () => {
    try {
      await refreshProducts();
    } catch (err) {
      console.warn("Failed to load products", err);
    }
  }, [refreshProducts]);

  const loadOrders = useCallback(async () => {
    try {
      await refreshOrders();
    } catch (err) {
      console.warn("Failed to load orders", err);
    }
  }, [refreshOrders]);

  const loadCustomers = useCallback(async () => {
    try {
      await refreshCustomers();
    } catch (err) {
      console.warn("Failed to load customers", err);
    }
  }, [refreshCustomers]);

  const loadWeeklySales = useCallback(async () => {
    try {
      await refreshWeeklySales();
    } catch (err) {
      console.warn("Failed to load weekly sales", err);
    }
  }, [refreshWeeklySales]);

  const loadAppVisits = useCallback(async () => {
    try {
      await refreshAppVisits();
    } catch (err) {
      console.warn("Failed to load app visits", err);
    }
  }, [refreshAppVisits]);

  const loadThreads = useCallback(async () => {
    try {
      await refreshThreads();
    } catch (err) {
      console.warn("Failed to load threads", err);
    }
  }, [refreshThreads]);

  const logout = useCallback(() => {
    clearTokens();
    setVendor(null);
    resetProfile();
    resetProducts();
    resetOrders();
    resetCustomers();
    resetWeeklySales();
    resetAppVisits();
    resetThreads();
    void navigate({ to: "/login" });
  }, [
    navigate,
    resetProfile,
    resetProducts,
    resetOrders,
    resetCustomers,
    resetWeeklySales,
    resetAppVisits,
    resetThreads,
  ]);

  const refreshMe = useCallback(async () => {
    if (!getAccessToken()) {
      setVendor(null);
      return null;
    }
    const me = await api.get<VendorMe>("/auth/me/");
    setVendor(me);
    if (isAdminOnly(me)) return me;
    try {
      await loadStoreProfile();
    } catch {
      if (me.store) {
        hydrateProfile(
          apiStoreToProfile({
            id: me.store.id,
            name: me.store.name,
            town: me.store.town,
            county: me.store.county,
            till: me.store.till,
            attendant_phone: me.store.attendant_phone,
            open: me.store.open,
            onboarded: me.store.onboarded,
          }),
        );
      }
    }
    await loadProducts();
    await loadOrders();
    await loadCustomers();
    await loadWeeklySales();
    await loadAppVisits();
    await loadThreads();
    return me;
  }, [
    loadStoreProfile,
    hydrateProfile,
    loadProducts,
    loadOrders,
    loadCustomers,
    loadWeeklySales,
    loadAppVisits,
    loadThreads,
  ]);

  const login = useCallback(
    async (email: string, password: string) => {
      try {
        const tokens = await api.post<TokenPair>(
          "/auth/token/",
          { email, password },
          { auth: false },
        );
        if (!tokens?.access) {
          throw new ApiError("Login succeeded but no access token was returned.", 500, tokens);
        }
        setTokens(tokens.access, tokens.refresh);
        const me = await api.get<VendorMe>("/auth/me/");
        setVendor(me);
        if (isAdminOnly(me)) return me;
        try {
          await loadStoreProfile();
        } catch {
          if (me.store) {
            hydrateProfile(
              apiStoreToProfile({
                id: me.store.id,
                name: me.store.name,
                town: me.store.town,
                county: me.store.county,
                till: me.store.till,
                attendant_phone: me.store.attendant_phone,
                open: me.store.open,
                onboarded: me.store.onboarded,
              }),
            );
          }
        }
        await loadProducts();
        await loadOrders();
        await loadCustomers();
        await loadWeeklySales();
        await loadAppVisits();
        await loadThreads();
        return me;
      } catch (err) {
        console.error("Sign-in failed", err);
        if (err instanceof ApiError) throw err;
        throw new ApiError(messageFromUnknown(err) || "Could not sign in.", 0, err);
      }
    },
    [
      loadStoreProfile,
      hydrateProfile,
      loadProducts,
      loadOrders,
      loadCustomers,
      loadWeeklySales,
      loadAppVisits,
      loadThreads,
    ],
  );

  const register = useCallback(
    async (input: RegisterInput) => {
      try {
        await api.post(
          "/auth/register/",
          {
            email: input.email,
            password: input.password,
            phone: input.phone || input.store.attendant_phone,
            store: input.store,
          },
          { auth: false },
        );
        const me = await login(input.email, input.password);
        try {
          const store = await api.patch<ApiStore>("/store/", { onboarded: true });
          hydrateProfile(apiStoreToProfile(store));
          const next = {
            ...me,
            store: {
              id: store.id,
              name: store.name,
              town: store.town,
              county: store.county,
              till: store.till,
              attendant_phone: store.attendant_phone,
              open: store.open,
              onboarded: store.onboarded,
            },
          };
          setVendor(next);
          return next;
        } catch (patchErr) {
          console.warn("Account created but store onboarded flag could not be saved", patchErr);
          return me;
        }
      } catch (err) {
        console.error("Account creation failed", err);
        if (err instanceof ApiError) throw err;
        throw new ApiError(messageFromUnknown(err) || "Could not create account.", 0, err);
      }
    },
    [login, hydrateProfile],
  );

  const requestPasswordReset = useCallback(async (email: string) => {
    try {
      await api.post("/auth/forgot-password/", { email }, { auth: false });
    } catch (err) {
      console.error("Password reset email failed", err);
      if (err instanceof ApiError) throw err;
      throw new ApiError(messageFromUnknown(err) || "Could not send reset email.", 0, err);
    }
  }, []);

  const completePasswordReset = useCallback(
    async (input: { uid: string; token: string; password: string }) => {
      try {
        await api.post("/auth/reset-password/", input, { auth: false });
        try {
          return await refreshMe();
        } catch {
          return null;
        }
      } catch (err) {
        console.error("Password update failed", err);
        if (err instanceof ApiError) throw err;
        throw new ApiError(messageFromUnknown(err) || "Could not update password.", 0, err);
      }
    },
    [refreshMe],
  );

  useEffect(() => {
    setUnauthorizedHandler(() => {
      clearTokens();
      setVendor(null);
      resetProfile();
      resetProducts();
      resetOrders();
      resetCustomers();
      resetWeeklySales();
      resetAppVisits();
      resetThreads();
      void navigate({ to: "/login" });
    });
    return () => setUnauthorizedHandler(null);
  }, [
    navigate,
    resetProfile,
    resetProducts,
    resetOrders,
    resetCustomers,
    resetWeeklySales,
    resetAppVisits,
    resetThreads,
  ]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!getAccessToken()) {
        if (!cancelled) setIsBootstrapping(false);
        return;
      }
      try {
        await refreshMe();
      } catch (err) {
        if (!cancelled) {
          clearTokens();
          setVendor(null);
          resetProfile();
          resetProducts();
          resetOrders();
          resetCustomers();
          resetWeeklySales();
          resetAppVisits();
          resetThreads();
          if (!(err instanceof ApiError && err.status === 401)) {
            console.warn("Failed to restore session", err);
          }
        }
      } finally {
        if (!cancelled) setIsBootstrapping(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [
    refreshMe,
    resetProfile,
    resetProducts,
    resetOrders,
    resetCustomers,
    resetWeeklySales,
    resetAppVisits,
    resetThreads,
  ]);

  const value = useMemo<AuthCtx>(
    () => ({
      vendor,
      isAuthenticated: Boolean(vendor),
      isBootstrapping,
      login,
      register,
      requestPasswordReset,
      completePasswordReset,
      logout,
      refreshMe,
    }),
    [
      vendor,
      isBootstrapping,
      login,
      register,
      requestPasswordReset,
      completePasswordReset,
      logout,
      refreshMe,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
