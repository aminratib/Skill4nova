import { createContext, useCallback, useContext, useMemo, useState, useEffect, type ReactNode } from "react";
import type { DemoRole } from "../config/demoAccounts";

const STORAGE_KEY = "skill4nova_session";
const TOKEN_KEY = "skill4nova_token";
const AVATAR_KEY = "skill4nova_avatar"; // ← NOUVELLE CLÉ POUR L'AVATAR
const API_BASE_URL = "http://localhost:5000";

export type SessionUser = {
  id?: number;
  email: string;
  name: string;
  role: DemoRole;
  status?: string;
};

type AuthContextType = {
  user: SessionUser | null;
  token: string | null;
  avatar: string | null;
  login: (email: string, password: string) => Promise<{ ok: true; redirectPath: string } | { ok: false; message: string }>;
  register: (payload: Record<string, any>) => Promise<{ ok: true; redirectPath: string } | { ok: false; message: string }>;
  logout: () => void;
  updateAvatar: (url: string) => void;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function mapBackendRole(roleString: string): DemoRole {
  switch (roleString) {
    case "HR_MANAGER":
      return "hr";
    case "ADMIN":
      return "admin";
    case "TRAINER":
      return "trainer";
    case "EMPLOYEE":
      return "employee";
    default:
      return "employee";
  }
}

function loadSession(): { user: SessionUser | null; token: string | null } {
  try {
    const rawUser = localStorage.getItem(STORAGE_KEY);
    const rawToken = localStorage.getItem(TOKEN_KEY);
    if (!rawUser || !rawToken) return { user: null, token: null };
    const parsed = JSON.parse(rawUser) as SessionUser;
    if (!parsed?.email || !parsed?.role) return { user: null, token: null };
    return { user: parsed, token: rawToken };
  } catch {
    return { user: null, token: null };
  }
}

// ← NOUVELLE FONCTION POUR CHARGER L'AVATAR DEPUIS LE LOCALSTORAGE
function loadAvatar(): string | null {
  try {
    const rawAvatar = localStorage.getItem(AVATAR_KEY);
    return rawAvatar || null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<{ user: SessionUser | null; token: string | null }>(
    () => (typeof window !== "undefined" ? loadSession() : { user: null, token: null })
  );

  // ← MODIFICATION: Charger l'avatar depuis le localStorage au démarrage
  const [avatar, setAvatar] = useState<string | null>(() => {
    return typeof window !== "undefined" ? loadAvatar() : null;
  });

  // Fonction pour charger l'avatar depuis le backend
  const loadAvatarFromBackend = useCallback(async (authToken: string) => {
    try {
      const res = await fetch(`${API_BASE_URL}/hr/profile`, {
        headers: { Authorization: `Bearer ${authToken}` }
      });
      const data = await res.json();
      if (data.profile?.avatar_url) {
        setAvatar(data.profile.avatar_url);
        // ← SAUVEGARDER L'AVATAR DU BACKEND DANS LE LOCALSTORAGE
        localStorage.setItem(AVATAR_KEY, data.profile.avatar_url);
      }
    } catch (error) {
      console.error("Error loading avatar:", error);
    }
  }, []);

  // Charger l'avatar au démarrage si le token existe
  useEffect(() => {
    if (session.token && session.user?.id) {
      loadAvatarFromBackend(session.token);
    }
  }, [session.token, session.user?.id, loadAvatarFromBackend]);

  // ← MODIFICATION: Sauvegarder l'avatar dans le localStorage lors de la mise à jour
  const updateAvatar = useCallback((url: string) => {
    setAvatar(url);
    localStorage.setItem(AVATAR_KEY, url);
  }, []);

 const login = useCallback(async (email: string, password: string) => {
  try {
    const response = await fetch(`${API_BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    const data = await response.json();
    if (!response.ok) {
      return { ok: false as const, message: data.error || data.errors || 'Erreur de connexion' };
    }
    const sessionUser: SessionUser = {
      id: data.user.id,
      email: data.user.email,
      name: data.user.name,
      role: mapBackendRole(data.user.role),
      status: data.user.status
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(sessionUser));
    localStorage.setItem(TOKEN_KEY, data.access_token);

    // ✅ Ajout : Log du login pour supervision admin
    try {
      await fetch(`${API_BASE_URL}/admin/log-login`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${data.access_token}`
        }
      });
    } catch (error) {
      console.error('Échec du log de connexion:', error);
      // Silencieux si échec
    }

    if (data.profile?.avatar_url) {
      setAvatar(data.profile.avatar_url);
      localStorage.setItem(AVATAR_KEY, data.profile.avatar_url);
    }
    setSession({ user: sessionUser, token: data.access_token });
    const { dashboardPathForRole } = await import("../config/demoAccounts");
    return { ok: true as const, redirectPath: dashboardPathForRole(sessionUser.role) };
  } catch (err) {
    console.error('Login Error:', err);
    return { ok: false as const, message: 'Impossible de se connecter au serveur backend' };
  }
}, []);


  const register = useCallback(async (payload: Record<string, any>) => {
    try {
      const response = await fetch(`${API_BASE_URL}/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const data = await response.json();

      if (!response.ok) {
        return { ok: false as const, message: data.error || JSON.stringify(data.errors) || "Erreur d'inscription" };
      }

      const sessionUser: SessionUser = {
        id: data.user.id,
        email: data.user.email,
        name: data.user.name,
        role: mapBackendRole(data.user.role),
        status: data.user.status
      };

      localStorage.setItem(STORAGE_KEY, JSON.stringify(sessionUser));
      localStorage.setItem(TOKEN_KEY, data.access_token);

      // Charger l'avatar après register et le sauvegarder dans le localStorage
      if (data.profile?.avatar_url) {
        setAvatar(data.profile.avatar_url);
        localStorage.setItem(AVATAR_KEY, data.profile.avatar_url);
      }

      setSession({ user: sessionUser, token: data.access_token });

      let initialPath = "/";
      const { dashboardPathForRole } = await import("../config/demoAccounts");
      initialPath = dashboardPathForRole(sessionUser.role);
      return { ok: true as const, redirectPath: initialPath };
    } catch (err) {
      console.error("Register Error:", err);
      return { ok: false as const, message: "Impossible de se connecter au serveur backend" };
    }
  }, []);

  // ← MODIFICATION: Supprimer l'avatar du localStorage lors du logout
  const logout = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(AVATAR_KEY); // ← SUPPRIMER L'AVATAR DU LOCALSTORAGE
    setAvatar(null);
    setSession({ user: null, token: null });
  }, []);

  const value = useMemo(
    () => ({
      user: session.user,
      token: session.token,
      avatar,
      login,
      register,
      logout,
      updateAvatar
    }),
    [session, login, register, logout, avatar, updateAvatar]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
