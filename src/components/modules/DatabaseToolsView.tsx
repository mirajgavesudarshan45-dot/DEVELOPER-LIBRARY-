import { useEffect, useState } from 'react';
import Editor from '@monaco-editor/react';
import { Database, Download, Play, RefreshCw, Table2 } from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext.tsx';

interface TableSchema {
  name: string;
  columns: Array<{ cid: number; name: string; type: string; notnull: number; pk: number }>;
  foreignKeys: Array<{ from: string; table: string; to: string }>;
  rowCount: number;
}

const ENGINE_TEMPLATES: Record<string, string> = {
  sqlite: `SELECT c.name, c.tier, p.title AS product, o.quantity, (o.total_cents / 100.0) AS total_usd, o.status
FROM orders o
JOIN customers c ON c.id = o.customer_id
JOIN products p ON p.id = o.product_id
ORDER BY o.ordered_at DESC;`,
  postgresql: `-- PostgreSQL Query Template (External cluster required for remote execution)
SELECT table_name, column_name, data_type
FROM information_schema.columns
WHERE table_schema = 'public'
ORDER BY table_name, ordinal_position;`,
  mysql: `-- MySQL 8 Query Template (External cluster required for remote execution)
SELECT id, email, created_at FROM users ORDER BY created_at DESC LIMIT 25;`,
  mongodb: `// MongoDB Aggregation Pipeline Template
db.orders.aggregate([
  { $match: { status: "completed" } },
  { $group: { _id: "$customer_id", totalSpend: { $sum: "$total_cents" } } },
  { $sort: { totalSpend: -1 } }
]);`,
  redis: `# Redis CLI Command Reference
SET katta:session:101 "active" EX 3600
GET katta:session:101
ZADD leaderboard 950 "developer_1"`,
};

export function DatabaseToolsView() {
  const { theme } = useWorkspace();
  const [engine, setEngine] = useState<'sqlite' | 'postgresql' | 'mysql' | 'mongodb' | 'redis'>('sqlite');
  const [schema, setSchema] = useState<TableSchema[]>([]);
  const [sql, setSql] = useState(ENGINE_TEMPLATES.sqlite);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<{
    columns: string[];
    rows: Array<Record<string, unknown>>;
    rowCount: number;
    durationMs: number;
  } | null>(null);
  const [history, setHistory] = useState<string[]>([]);
  const [tab, setTab] = useState<'results' | 'er' | 'json'>('results');

  const fetchSchema = () => {
    fetch('/api/db-tools/schema')
      .then((r) => (r.ok ? r.json() : { schema: [] }))
      .then((d) => setSchema(d.schema || []))
      .catch(() => {});
  };

  useEffect(() => {
    fetchSchema();
  }, []);

  const handleRunSql = async () => {
    if (engine !== 'sqlite') {
      setError(`Live execution runs against the built-in SQLite Workspace Sandbox. Switch engine to SQLite or copy this ${engine.toUpperCase()} query for your external cluster.`);
      return;
    }
    setRunning(true);
    setError('');
    try {
      const res = await fetch('/api/db-tools/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'DevelopersKatta' },
        body: JSON.stringify({ sql }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'SQL execution failed');
      } else {
        setResult(data);
        setHistory((prev) => [sql.trim(), ...prev.filter((q) => q !== sql.trim())].slice(0, 10));
        fetchSchema();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Network error');
    } finally {
      setRunning(false);
    }
  };

  const handleExportCsv = () => {
    if (!result || result.rows.length === 0) return;
    const header = result.columns.join(',');
    const body = result.rows
      .map((r) => result.columns.map((c) => JSON.stringify(r[c] ?? '')).join(','))
      .join('\n');
    const blob = new Blob([`${header}\n${body}`], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'query_results.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827]">
        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Database engine"
            value={engine}
            onChange={(e) => {
              const next = e.target.value as typeof engine;
              setEngine(next);
              setSql(ENGINE_TEMPLATES[next]);
              setError('');
            }}
            className="px-3 py-1.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19]"
          >
            <option value="sqlite">SQLite 3 (Live Workspace Sandbox)</option>
            <option value="postgresql">PostgreSQL (Template Builder)</option>
            <option value="mysql">MySQL (Template Builder)</option>
            <option value="mongodb">MongoDB (Pipeline Builder)</option>
            <option value="redis">Redis (Command Reference)</option>
          </select>
          <span className="text-xs text-slate-500">
            {engine === 'sqlite' ? 'Connected to live workspace database' : 'External driver required for remote execution'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {result && (
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-800"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
          )}
          <button
            type="button"
            onClick={handleRunSql}
            disabled={running}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold rounded-lg bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white"
          >
            <Play className="w-3.5 h-3.5" />
            {running ? 'Running...' : 'Execute Query'}
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl border border-amber-500/30 bg-amber-500/10 text-xs text-amber-200">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Schema Explorer */}
        <div className="lg:col-span-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Database className="w-4 h-4 text-blue-400" />
              Tables ({schema.length})
            </div>
            <button type="button" onClick={fetchSchema} className="text-slate-400 hover:text-slate-200" aria-label="Refresh schema">
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-3">
            {schema.map((t) => (
              <div key={t.name} className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0F19]">
                <button
                  type="button"
                  onClick={() => setSql(`SELECT * FROM ${t.name} LIMIT 50;`)}
                  className="w-full flex items-center justify-between text-xs font-semibold text-slate-900 dark:text-slate-100 hover:text-violet-400"
                >
                  <span className="inline-flex items-center gap-1.5"><Table2 className="w-3.5 h-3.5 text-violet-400" />{t.name}</span>
                  <span className="font-mono text-slate-500 tabular-nums">{t.rowCount} rows</span>
                </button>
                <div className="mt-2 space-y-1">
                  {t.columns.map((c) => (
                    <div key={c.cid} className="flex items-center justify-between text-[11px] font-mono text-slate-500">
                      <span>{c.name}{c.pk ? ' (PK)' : ''}</span>
                      <span>{c.type}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {history.length > 0 && (
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-1.5">
              <div className="text-xs font-medium text-slate-400">Recent Queries</div>
              {history.slice(0, 4).map((q, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setSql(q)}
                  className="w-full text-left text-[11px] font-mono text-slate-500 hover:text-slate-200 truncate"
                >
                  {q}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* SQL Editor & Results */}
        <div className="lg:col-span-9 space-y-4">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-white dark:bg-[#111827]">
            <div className="h-[220px]">
              <Editor
                height="100%"
                language={engine === 'mongodb' ? 'javascript' : engine === 'redis' ? 'shell' : 'sql'}
                theme={theme === 'dark' ? 'vs-dark' : 'light'}
                value={sql}
                onChange={(v) => setSql(v ?? '')}
                options={{ minimap: { enabled: false }, fontSize: 13, automaticLayout: true }}
              />
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
            <div className="flex items-center justify-between px-4 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D1320]">
              <div className="flex items-center gap-1">
                {(
                  [
                    { id: 'results', label: 'Table Results' },
                    { id: 'er', label: 'ER Diagram' },
                    { id: 'json', label: 'JSON Viewer' },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTab(t.id)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md ${
                      tab === t.id ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm' : 'text-slate-500'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              {result && (
                <span className="text-xs font-mono tabular-nums text-slate-400">
                  {result.rowCount} rows · {result.durationMs}ms
                </span>
              )}
            </div>

            {tab === 'results' && (
              <div className="overflow-x-auto max-h-[280px]">
                {!result ? (
                  <div className="p-6 text-xs text-slate-500">Run a SQL query to inspect live tabular rows.</div>
                ) : result.rows.length === 0 ? (
                  <div className="p-6 text-xs text-slate-500">Query succeeded with 0 rows returned.</div>
                ) : (
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="bg-slate-50 dark:bg-[#0B0F19] border-b border-slate-200 dark:border-slate-800">
                      <tr>
                        {result.columns.map((col) => (
                          <th key={col} className="px-3 py-2 font-mono font-semibold text-slate-500 whitespace-nowrap">
                            {col}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                      {result.rows.map((row, idx) => (
                        <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-slate-800/30">
                          {result.columns.map((col) => (
                            <td key={col} className="px-3 py-2 font-mono tabular-nums whitespace-nowrap">
                              {row[col] === null ? <span className="text-slate-500">NULL</span> : String(row[col])}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}

            {tab === 'er' && (
              <div className="p-4 overflow-x-auto">
                <svg viewBox="0 0 760 240" className="w-full max-w-3xl h-56">
                  <defs>
                    <marker id="arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
                      <path d="M0,0 L8,4 L0,8 Z" fill="#8b5cf6" />
                    </marker>
                  </defs>
                  {schema.slice(0, 3).map((tbl, idx) => {
                    const x = 30 + idx * 250;
                    return (
                      <g key={tbl.name} transform={`translate(${x}, 20)`}>
                        <rect width="200" height="175" rx="8" fill="#0F1524" stroke="#334155" strokeWidth="1.5" />
                        <rect width="200" height="32" rx="8" fill="#1E293B" />
                        <text x="12" y="21" fill="#F8FAFC" fontSize="12" fontWeight="600" fontFamily="JetBrains Mono, monospace">
                          {tbl.name}
                        </text>
                        {tbl.columns.slice(0, 6).map((c, cIdx) => (
                          <text
                            key={c.name}
                            x="12"
                            y={52 + cIdx * 20}
                            fill={c.pk ? '#A78BFA' : '#94A3B8'}
                            fontSize="11"
                            fontFamily="JetBrains Mono, monospace"
                          >
                            {c.pk ? 'PK ' : '   '}
                            {c.name}: {c.type}
                          </text>
                        ))}
                      </g>
                    );
                  })}
                  <line x1="230" y1="90" x2="280" y2="90" stroke="#8b5cf6" strokeWidth="1.5" markerEnd="url(#arrow)" />
                  <line x1="480" y1="90" x2="530" y2="90" stroke="#38bdf8" strokeWidth="1.5" markerEnd="url(#arrow)" />
                </svg>
              </div>
            )}

            {tab === 'json' && (
              <pre className="p-4 bg-slate-950 text-slate-200 font-mono text-xs max-h-[280px] overflow-auto">
                {result ? JSON.stringify(result.rows, null, 2) : '[]'}
              </pre>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
