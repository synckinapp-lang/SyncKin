import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api, setToken } from "@/src/api";

export type User = {
  id: string;
  display_name: string;
  username: string;
  email?: string;
  bio?: string;
  avatar_url?: string | null;
  paypal_url?: string | null;
  fundraiser_enabled?: boolean;
  fundraiser_goal?: number;
  fundraiser_raised?: number;
  fundraiser_paypal_url?: string | null;
  progress_enabled?: boolean;
  progress_percent?: number;
};

type AuthState = {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  signup: (payload: any) => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
};

const AuthCtx = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const me = await api<User>("/auth/me");
      setUser(me);
    } catch {
      setUser(null);
    }
  }, []);

  useEffect(() => {
    (async () => {
      await refresh();
      setLoading(false);
    })();
  }, [refresh]);

  const login = async (email: string, password: string) => {
    const data = await api<{ access_token: string; user: User }>("/auth/login", {
      method: "POST",
      body: { email, password },
      auth: false,
    });
    await setToken(data.access_token);
    setUser(data.user);
  };

  const signup = async (payload: any) => {
    const data = await api<{ access_token: string; user: User }>("/auth/signup", {
      method: "POST",
      body: payload,
      auth: false,
    });
    await setToken(data.access_token);
    setUser(data.user);
  };

  const logout = async () => {
    await setToken(null);
    setUser(null);
  };

  return (
    <AuthCtx.Provider value={{ user, loading, login, signup, logout, refresh }}>
      {children}
    </AuthCtx.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthCtx);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
