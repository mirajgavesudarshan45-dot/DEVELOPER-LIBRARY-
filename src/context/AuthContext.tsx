import React, { createContext, useContext, useEffect, useState } from 'react';
import type { SystemCapabilities, UserProfile } from '../types/katta.ts';

interface AuthContextValue {
  user: UserProfile | null;
  loading: boolean;
  hasAdmin: boolean;
  adminPasscodeConfigured: boolean;
  capabilities: SystemCapabilities | null;
  authModalOpen: boolean;
  setAuthModalOpen: (open: boolean) => void;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshStatus: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [hasAdmin, setHasAdmin] = useState(false);
  const [adminPasscodeConfigured, setAdminPasscodeConfigured] = useState(false);
  const [capabilities, setCapabilities] = useState<SystemCapabilities | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const refreshStatus = async () => {
    try {
      const [authRes, healthRes] = await Promise.all([
        fetch('/api/auth/status', { credentials: 'include' }),
        fetch('/api/health'),
      ]);
      if (authRes.ok) {
        const data = await authRes.json();
        setUser(data.user ?? null);
        setHasAdmin(Boolean(data.hasAdmin));
        setAdminPasscodeConfigured(Boolean(data.adminPasscodeConfigured));
      }
      if (healthRes.ok) {
        setCapabilities(await healthRes.json());
      }
    } catch {
      // ignore transient startup failures
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshStatus();
  }, []);

  const login = async (email: string, password: string) => {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'DevelopersKatta' },
      credentials: 'include',
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Login failed');
    setUser(data.user);
    setAuthModalOpen(false);
    refreshStatus();
  };

  const register = async (name: string, email: string, password: string) => {
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'DevelopersKatta' },
      credentials: 'include',
      body: JSON.stringify({ name, email, password }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Registration failed');
    setUser(data.user);
    setAuthModalOpen(false);
    refreshStatus();
  };

  const logout = async () => {
    await fetch('/api/auth/logout', {
      method: 'POST',
      headers: { 'X-Requested-With': 'DevelopersKatta' },
      credentials: 'include',
    });
    setUser(null);
    refreshStatus();
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        hasAdmin,
        adminPasscodeConfigured,
        capabilities,
        authModalOpen,
        setAuthModalOpen,
        login,
        register,
        logout,
        refreshStatus,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
