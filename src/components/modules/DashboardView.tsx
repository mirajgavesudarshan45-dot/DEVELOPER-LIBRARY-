import { useEffect, useState } from 'react';
import {
  Activity,
  ArrowRight,
  BookOpen,
  Clock,
  Cpu,
  FolderKanban,
  SlidersHorizontal,
  Star,
  Terminal,
  Webhook,
} from 'lucide-react';
import { NAV_ITEMS } from '../../data/catalog.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import { useWorkspace } from '../../context/WorkspaceContext.tsx';
import type { ProjectRecord } from '../../types/katta.ts';

interface ExecHistoryItem {
  id: string;
  language: string;
  exit_code: number;
  runtime_ms: number;
  provider: string;
  created_at: string;
}

interface ApiHistoryItem {
  id: string;
  method: string;
  url: string;
  status: number;
  duration_ms: number;
  created_at: string;
}

export function DashboardView() {
  const { user, capabilities, setAuthModalOpen } = useAuth();
  const { navigate, favorites, recentTools, dashboardWidgets, toggleWidget } = useWorkspace();

  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [executions, setExecutions] = useState<ExecHistoryItem[]>([]);
  const [apiHistory, setApiHistory] = useState<ApiHistoryItem[]>([]);
  const [experimentsCount, setExperimentsCount] = useState(0);
  const [customizing, setCustomizing] = useState(false);

  useEffect(() => {
    fetch('/api/compile/history', { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : { history: [] }))
      .then((d) => setExecutions((d.history || []).slice(0, 5)))
      .catch(() => {});

    fetch('/api/api-history', { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : { history: [] }))
      .then((d) => setApiHistory((d.history || []).slice(0, 5)))
      .catch(() => {});

    fetch('/api/ml/experiments', { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : { experiments: [] }))
      .then((d) => setExperimentsCount((d.experiments || []).length))
      .catch(() => {});

    if (user) {
      fetch('/api/projects', { credentials: 'include' })
        .then((r) => (r.ok ? r.json() : { projects: [] }))
        .then((d) => setProjects((d.projects || []).slice(0, 5)))
        .catch(() => {});
    }
  }, [user]);

  const favoriteItems = NAV_ITEMS.filter((n) => favorites.includes(n.id));
  const recentItems = recentTools
    .map((id) => NAV_ITEMS.find((n) => n.id === id))
    .filter((x): x is NonNullable<typeof x> => Boolean(x));

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <section className="relative rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-[#0F1524]">
        <img
          src="/src/assets/images/katta_workspace_banner_1796966339337.jpg"
          alt="Devlopers Library laboratory environment"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-35"
        />
        <div className="relative z-10 p-6 lg:p-8 bg-gradient-to-r from-[#0B0F19]/95 via-[#0B0F19]/85 to-[#0B0F19]/60 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="max-w-2xl space-y-2">
            <div className="text-xs font-medium text-violet-300">
              {user ? `Welcome back, ${user.name}` : 'All-in-One Developer Ecosystem'}
            </div>
            <h2 className="text-2xl lg:text-3xl font-bold tracking-tight text-white [text-wrap:balance]">
              Devlopers Library Workspace
            </h2>
            <p className="text-sm text-slate-300 max-w-xl">
              One Platform. Every Tool. Unlimited Possibilities. Compile code in isolated sandboxes, train ML models, test APIs, query SQL databases, and run Gemini AI workflows.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => navigate('compiler')}
              className="px-4 py-2.5 text-sm font-medium rounded-lg bg-violet-600 hover:bg-violet-500 text-white transition-colors whitespace-nowrap"
            >
              Open Code Compiler
            </button>
            <button
              type="button"
              onClick={() => setCustomizing(!customizing)}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg border border-slate-700 bg-slate-900/80 text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              <SlidersHorizontal className="w-4 h-4" />
              Customize Widgets
            </button>
          </div>
        </div>
      </section>

      {customizing && (
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827]">
          <div className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-3">
            Toggle Visible Dashboard Widgets
          </div>
          <div className="flex flex-wrap gap-2">
            {[
              { key: 'quickActions', label: 'Favorite & Recent Tools' },
              { key: 'recentProjects', label: 'Recent Projects' },
              { key: 'recentExecutions', label: 'Recent Code Runs' },
              { key: 'recentApi', label: 'Recent API Calls' },
              { key: 'platformTelemetry', label: 'Workspace Summary' },
            ].map((w) => (
              <button
                key={w.key}
                type="button"
                onClick={() => toggleWidget(w.key)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                  dashboardWidgets[w.key]
                    ? 'border-violet-500/50 bg-violet-500/15 text-violet-300'
                    : 'border-slate-300 dark:border-slate-700 text-slate-500'
                }`}
              >
                {dashboardWidgets[w.key] ? 'Shown: ' : 'Hidden: '}
                {w.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Workspace Summary KPI Strip */}
      {dashboardWidgets.platformTelemetry && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827]">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>Local Sandbox Languages</span>
              <Terminal className="w-4 h-4 text-sky-500" />
            </div>
            <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
              7 Active
            </div>
            <div className="mt-1 text-xs text-slate-500">
              C · C++ · Python · JS · TS · Bash · SQL
            </div>
          </div>

          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827]">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>ML Experiments Logged</span>
              <Cpu className="w-4 h-4 text-violet-500" />
            </div>
            <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
              {experimentsCount}
            </div>
            <div className="mt-1 text-xs text-slate-500">
              {capabilities?.computeMode ?? 'CPU Sandbox'}
            </div>
          </div>

          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827]">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>Saved Projects</span>
              <FolderKanban className="w-4 h-4 text-emerald-500" />
            </div>
            <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
              {user ? projects.length : 'Guest'}
            </div>
            <div className="mt-1 text-xs text-slate-500">
              {user ? 'Persisted in workspace DB' : 'Sign in to persist projects'}
            </div>
          </div>

          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827]">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>Gemini AI Engine</span>
              <Activity className="w-4 h-4 text-blue-500" />
            </div>
            <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
              {capabilities?.aiConfigured ? 'Connected' : 'Key Required'}
            </div>
            <div className="mt-1 text-xs text-slate-500">
              Server-side @google/genai proxy
            </div>
          </div>
        </div>
      )}

      {/* Favorites & Recently Used Tools */}
      {dashboardWidgets.quickActions && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827]">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Star className="w-4 h-4 text-amber-400" />
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Favorite Tools</h3>
              </div>
              <span className="text-xs text-slate-500">{favoriteItems.length} pinned</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {favoriteItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigate(item.id)}
                  className="flex items-center justify-between p-3 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-violet-500/50 bg-slate-50 dark:bg-[#0B0F19] text-left transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {item.label}
                    </div>
                    <div className="text-xs text-slate-500 truncate mt-0.5">{item.description}</div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-400 shrink-0 ml-2" />
                </button>
              ))}
            </div>
          </div>

          <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827]">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-blue-400" />
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Recently Opened</h3>
              </div>
              <button
                type="button"
                onClick={() => navigate('learning-hub')}
                className="inline-flex items-center gap-1.5 text-xs text-violet-500 hover:text-violet-400 font-medium"
              >
                <BookOpen className="w-3.5 h-3.5" />
                Learning Roadmaps
              </button>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {recentItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigate(item.id)}
                  className="w-full flex items-center justify-between py-2.5 text-left hover:text-violet-400 transition-colors"
                >
                  <span className="text-sm font-medium">{item.label}</span>
                  <span className="text-xs text-slate-500">{item.category}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Activity Feeds */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {dashboardWidgets.recentProjects && (
          <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827]">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Projects</h3>
              <button
                type="button"
                onClick={() => navigate('projects')}
                className="text-xs text-violet-500 hover:text-violet-400 font-medium"
              >
                Manage All
              </button>
            </div>
            {!user ? (
              <div className="text-xs text-slate-500 space-y-3 py-4">
                <p>Sign in to save multi-file repositories, snapshots, and project docs.</p>
                <button
                  type="button"
                  onClick={() => setAuthModalOpen(true)}
                  className="px-3 py-1.5 rounded-lg bg-violet-600 text-white font-medium"
                >
                  Sign In to Save Projects
                </button>
              </div>
            ) : projects.length === 0 ? (
              <div className="text-xs text-slate-500 py-4">
                No projects created yet. Open Projects to create your first workspace repository.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {projects.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => navigate('projects')}
                    className="w-full py-2.5 flex items-center justify-between text-left"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">{p.name}</div>
                      <div className="text-xs text-slate-500">
                        {p.type} · {p.progress}% complete
                      </div>
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {dashboardWidgets.recentExecutions && (
          <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827]">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Recent Compiler Runs</h3>
              <button
                type="button"
                onClick={() => navigate('compiler')}
                className="text-xs text-violet-500 hover:text-violet-400 font-medium"
              >
                Open IDE
              </button>
            </div>
            {executions.length === 0 ? (
              <div className="text-xs text-slate-500 py-4">
                Run code in the Universal Compiler to view execution runtime and status history.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {executions.map((ex) => (
                  <div key={ex.id} className="py-2.5 flex items-center justify-between text-xs">
                    <div>
                      <span className="font-mono font-medium text-slate-900 dark:text-slate-100">{ex.language}</span>
                      <span className="text-slate-500 ml-2">· {ex.provider}</span>
                    </div>
                    <div className="font-mono tabular-nums text-slate-400">
                      exit {ex.exit_code} · {ex.runtime_ms}ms
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {dashboardWidgets.recentApi && (
          <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827]">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Recent API Requests</h3>
              <button
                type="button"
                onClick={() => navigate('api-toolkit')}
                className="inline-flex items-center gap-1 text-xs text-violet-500 hover:text-violet-400 font-medium"
              >
                <Webhook className="w-3.5 h-3.5" />
                Test API
              </button>
            </div>
            {apiHistory.length === 0 ? (
              <div className="text-xs text-slate-500 py-4">
                Send an HTTP request in API Toolkit to inspect status codes and latency.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {apiHistory.map((item) => (
                  <div key={item.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0 truncate">
                      <span className="font-mono font-semibold text-blue-400 mr-2">{item.method}</span>
                      <span className="text-slate-400 truncate">{item.url}</span>
                    </div>
                    <span className="font-mono tabular-nums text-slate-300 shrink-0">
                      {item.status} · {item.duration_ms}ms
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
