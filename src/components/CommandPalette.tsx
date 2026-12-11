import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, BookOpen, Code2, Cpu, FolderKanban, Search, Terminal, X } from 'lucide-react';
import { LANGUAGES, LEARNING_ROADMAPS, NAV_ITEMS } from '../data/catalog.ts';
import { useWorkspace } from '../context/WorkspaceContext.tsx';
import type { ModuleId } from '../types/katta.ts';

interface SearchResult {
  id: string;
  title: string;
  subtitle: string;
  category: string;
  moduleId: ModuleId;
  action?: () => void;
}

const ML_ALGORITHMS = [
  'Linear Regression',
  'Logistic Regression',
  'Decision Trees',
  'Random Forest',
  'KNN',
  'Naive Bayes',
  'SVM',
  'K-Means',
  'DBSCAN',
  'PCA',
  'Gradient Boosting',
  'XGBoost',
  'LightGBM',
];

export function CommandPalette() {
  const { commandOpen, setCommandOpen, navigate } = useWorkspace();
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!commandOpen) setQuery('');
  }, [commandOpen]);

  const items = useMemo<SearchResult[]>(() => {
    const list: SearchResult[] = [
      ...NAV_ITEMS.map((n) => ({
        id: `nav-${n.id}`,
        title: n.label,
        subtitle: n.description,
        category: 'Workspace Module',
        moduleId: n.id,
      })),
      ...LANGUAGES.map((l) => ({
        id: `lang-${l.id}`,
        title: `${l.name} Compiler`,
        subtitle: `${l.level} · ${l.localSupported ? 'Local Sandbox Ready' : 'Requires Judge0'}`,
        category: 'Compiler',
        moduleId: 'compiler' as ModuleId,
        action: () => {
          localStorage.setItem('katta_selected_lang', l.id);
        },
      })),
      ...ML_ALGORITHMS.map((algo) => ({
        id: `ml-${algo}`,
        title: algo,
        subtitle: 'Machine Learning Lab Algorithm',
        category: 'ML Lab',
        moduleId: 'ml-lab' as ModuleId,
      })),
      ...LEARNING_ROADMAPS.map((r) => ({
        id: `road-${r.id}`,
        title: `${r.title} Roadmap`,
        subtitle: `${r.category} · ${r.modules.length} modules`,
        category: 'Learning Hub',
        moduleId: 'learning-hub' as ModuleId,
        action: () => {
          localStorage.setItem('katta_selected_roadmap', r.id);
        },
      })),
    ];

    if (!query.trim()) return list.slice(0, 14);
    const q = query.toLowerCase();
    return list
      .filter(
        (item) =>
          item.title.toLowerCase().includes(q) ||
          item.subtitle.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q)
      )
      .slice(0, 16);
  }, [query]);

  if (!commandOpen) return null;

  const getIcon = (cat: string) => {
    switch (cat) {
      case 'Compiler':
        return <Terminal className="w-4 h-4 text-sky-400 shrink-0" />;
      case 'ML Lab':
        return <Cpu className="w-4 h-4 text-violet-400 shrink-0" />;
      case 'Learning Hub':
        return <BookOpen className="w-4 h-4 text-emerald-400 shrink-0" />;
      case 'Workspace Module':
        return <Code2 className="w-4 h-4 text-indigo-400 shrink-0" />;
      default:
        return <FolderKanban className="w-4 h-4 text-slate-400 shrink-0" />;
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4 bg-slate-950/70 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Global Command Center"
      onClick={() => setCommandOpen(false)}
    >
      <div
        className="w-full max-w-2xl rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-slate-200 dark:border-slate-800">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setCommandOpen(false);
              if (e.key === 'Enter' && items[0]) {
                items[0].action?.();
                navigate(items[0].moduleId);
                setCommandOpen(false);
              }
            }}
            placeholder="Search compilers, tools, ML algorithms, roadmaps, or modules..."
            className="w-full bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setCommandOpen(false)}
            className="p-1.5 rounded-md text-slate-400 hover:text-slate-200 hover:bg-slate-800/60"
            aria-label="Close Command Center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[400px] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/70">
          {items.length === 0 ? (
            <div className="px-4 py-10 text-center text-sm text-slate-500">
              No matching tools, languages, or roadmaps found for &ldquo;{query}&rdquo;.
            </div>
          ) : (
            items.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  item.action?.();
                  navigate(item.moduleId);
                  setCommandOpen(false);
                }}
                className="w-full flex items-center justify-between gap-4 px-4 py-3 text-left hover:bg-slate-100 dark:hover:bg-slate-800/60 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  {getIcon(item.category)}
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {item.title}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {item.category} · {item.subtitle}
                    </div>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
              </button>
            ))
          )}
        </div>

        <div className="flex items-center justify-between px-4 py-2 text-xs text-slate-500 bg-slate-50 dark:bg-[#0D1320] border-t border-slate-200 dark:border-slate-800">
          <span>Press Enter to open top result</span>
          <span className="font-mono">Esc to close</span>
        </div>
      </div>
    </div>
  );
}
