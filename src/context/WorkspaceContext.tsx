import React, { createContext, useContext, useEffect, useState } from 'react';
import type { ModuleId } from '../types/katta.ts';
import { useAuth } from './AuthContext.tsx';

interface WorkspaceContextValue {
  activeModule: ModuleId;
  navigate: (mod: ModuleId) => void;
  theme: 'dark' | 'light';
  toggleTheme: () => void;
  favorites: ModuleId[];
  toggleFavorite: (mod: ModuleId) => void;
  recentTools: ModuleId[];
  commandOpen: boolean;
  setCommandOpen: (open: boolean) => void;
  sidebarCollapsed: boolean;
  setSidebarCollapsed: (collapsed: boolean) => void;
  dashboardWidgets: Record<string, boolean>;
  toggleWidget: (key: string) => void;
}

const DEFAULT_WIDGETS: Record<string, boolean> = {
  quickActions: true,
  recentProjects: true,
  recentExecutions: true,
  learningProgress: true,
  recentApi: true,
  platformTelemetry: true,
};

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [activeModule, setActiveModule] = useState<ModuleId>('dashboard');
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [favorites, setFavorites] = useState<ModuleId[]>(['compiler', 'ml-lab', 'api-toolkit', 'ai-toolkit']);
  const [recentTools, setRecentTools] = useState<ModuleId[]>(['compiler', 'web-studio', 'database-tools']);
  const [commandOpen, setCommandOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [dashboardWidgets, setDashboardWidgets] = useState<Record<string, boolean>>(DEFAULT_WIDGETS);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  useEffect(() => {
    if (!user) return;
    fetch('/api/preferences', { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((prefs) => {
        if (!prefs) return;
        if (Array.isArray(prefs.favorites) && prefs.favorites.length) setFavorites(prefs.favorites);
        if (Array.isArray(prefs.recentTools)) setRecentTools(prefs.recentTools);
        if (prefs.dashboardWidgets && Object.keys(prefs.dashboardWidgets).length) {
          setDashboardWidgets({ ...DEFAULT_WIDGETS, ...prefs.dashboardWidgets });
        }
        if (prefs.theme === 'light' || prefs.theme === 'dark') setTheme(prefs.theme);
      })
      .catch(() => {});
  }, [user]);

  const syncPrefs = (nextFavs: ModuleId[], nextRecent: ModuleId[], nextWidgets: Record<string, boolean>, nextTheme: 'dark' | 'light') => {
    if (!user) return;
    fetch('/api/preferences', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'DevelopersKatta' },
      credentials: 'include',
      body: JSON.stringify({
        favorites: nextFavs,
        recentTools: nextRecent,
        dashboardWidgets: nextWidgets,
        theme: nextTheme,
      }),
    }).catch(() => {});
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const navigate = (mod: ModuleId) => {
    setActiveModule(mod);
    const nextRecent = [mod, ...recentTools.filter((t) => t !== mod)].slice(0, 6);
    setRecentTools(nextRecent);
    syncPrefs(favorites, nextRecent, dashboardWidgets, theme);
  };

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    syncPrefs(favorites, recentTools, dashboardWidgets, next);
  };

  const toggleFavorite = (mod: ModuleId) => {
    const nextFavs = favorites.includes(mod) ? favorites.filter((f) => f !== mod) : [...favorites, mod];
    setFavorites(nextFavs);
    syncPrefs(nextFavs, recentTools, dashboardWidgets, theme);
  };

  const toggleWidget = (key: string) => {
    const nextWidgets = { ...dashboardWidgets, [key]: !dashboardWidgets[key] };
    setDashboardWidgets(nextWidgets);
    syncPrefs(favorites, recentTools, nextWidgets, theme);
  };

  return (
    <WorkspaceContext.Provider
      value={{
        activeModule,
        navigate,
        theme,
        toggleTheme,
        favorites,
        toggleFavorite,
        recentTools,
        commandOpen,
        setCommandOpen,
        sidebarCollapsed,
        setSidebarCollapsed,
        dashboardWidgets,
        toggleWidget,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error('useWorkspace must be used inside WorkspaceProvider');
  return ctx;
}
