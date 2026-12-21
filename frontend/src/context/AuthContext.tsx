"use client";
/**
 * AuthContext — estado global de autenticación.
 * Envuelve toda la app. Lee /api/auth/me al arrancar.
 */
import { createContext, useContext, useEffect, useState, useCallback, useRef, ReactNode } from "react";
import { hydrateSavedScriptsFromServer } from "@/lib/scriptLibrary";
import { hydrateChartAlertsFromServer } from "@/components/chart/chartAlertStore";
import { hydrateCarteraAssetAlertsFromServer } from "@/lib/carteraAssetAlerts";

export type UserRole = "admin" | "embajador" | "usuario";

export interface AuthUser {
  id: number;
  email: string;
  nombre: string;
  role: UserRole;
  foto_url: string | null;
  created_at: string;
}

interface AuthState {
  user: AuthUser | null;
  subscribed: boolean;
  role: UserRole | null;
  loading: boolean;
  token: string | null;
}

interface AuthActions {
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, nombre: string) => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
  resendVerification: (email: string) => Promise<void>;
}

const AuthContext = createContext<(AuthState & AuthActions) | null>(null);

const API = process.env.NEXT_PUBLIC_API_URL ?? "";

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({
    user: null, subscribed: false, role: null, loading: true, token: null,
  });

  const DEV_ADMIN_USER = {
    id: 1,
    email: "admin@avizorchart.dev",
    nombre: "Admin",
    role: "admin" as const,
    foto_url: null,
    created_at: "2025-01-01T00:00:00",
  };

  const refresh = useCallback(async () => {
    // ── Modo desarrollo: admin de serie, sin login ─────────────────────────
    if (process.env.NODE_ENV === "development") {
      setState({ user: DEV_ADMIN_USER, subscribed: true, role: "admin", loading: false, token: null });
      return;
    }
    // ── Producción: auth normal ────────────────────────────────────────────
    try {
      const r = await fetch(`${API}/api/auth/me`, { credentials: "include" });
      const data = await r.json();
      if (data.authenticated) {
        setState({
          user: data.user,
          subscribed: data.subscribed,
          role: data.role,
          loading: false,
          token: null,
        });
      } else {
        setState({ user: null, subscribed: false, role: null, loading: false, token: null });
      }
    } catch {
      setState({ user: null, subscribed: false, role: null, loading: false, token: null });
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  // Al iniciar sesión, trae lo guardado en el servidor (indicadores, alertas)
  // y sustituye lo que hubiera en este navegador. Solo una vez por sesión,
  // no en cada refresh().
  const hydratedUserId = useRef<number | null>(null);
  useEffect(() => {
    const uid = state.user?.id ?? null;
    if (uid && hydratedUserId.current !== uid) {
      hydratedUserId.current = uid;
      hydrateSavedScriptsFromServer();
      hydrateChartAlertsFromServer();
      hydrateCarteraAssetAlertsFromServer();
    }
    if (!uid) {
      hydratedUserId.current = null;
    }
  }, [state.user?.id]);

  const login = async (email: string, password: string) => {
    const r = await fetch(`${API}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ email, password }),
    });
    const data = await r.json();
    if (!r.ok) throw new Error(data.detail ?? "Error al iniciar sesión");
    setState({
      user: data.user,
      subscribed: data.subscribed,
      role: data.user.role,
      loading: false,
      token: data.token,
    });
  };

  const register = async (email: string, password: string, nombre: string) => {
    const r = await fetch(`${API}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ email, password, nombre }),
    });
    const data = await r.json();
    if (!r.ok) throw new Error(data.detail ?? "Error al registrarse");
    // El backend ya no loguea automáticamente: solo envía email de verificación
    // Lanzamos un marcador especial para que LoginModal muestre la pantalla de "revisa tu correo"
    const err = Object.assign(new Error("EMAIL_SENT"), { emailSent: true, email: data.email });
    throw err;
  };

  const resendVerification = async (email: string) => {
    await fetch(`${API}/api/auth/resend-verification`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });
  };

  const logout = async () => {
    await fetch(`${API}/api/auth/logout`, { method: "POST", credentials: "include" });
    setState({ user: null, subscribed: false, role: null, loading: false, token: null });
  };

  return (
    <AuthContext.Provider value={{ ...state, login, register, logout, refresh, resendVerification }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth debe usarse dentro de AuthProvider");
  return ctx;
}
