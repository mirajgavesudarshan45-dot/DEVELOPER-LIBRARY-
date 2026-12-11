import { useEffect, useState } from 'react';
import { Copy, FileCode2, FolderPlus, Play, Plus, Trash2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';

interface HeaderRow {
  key: string;
  value: string;
}

interface ApiResponseData {
  status: number;
  statusText: string;
  durationMs: number;
  headers: Record<string, string>;
  body: string;
  sizeBytes: number;
}

export function ApiToolkitView() {
  const { user } = useAuth();
  const [method, setMethod] = useState<'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'>('GET');
  const [url, setUrl] = useState('https://jsonplaceholder.typicode.com/posts/1');
  const [headers, setHeaders] = useState<HeaderRow[]>([{ key: 'Accept', value: 'application/json' }]);
  const [envVars, setEnvVars] = useState<Record<string, string>>({ baseUrl: 'https://jsonplaceholder.typicode.com' });
  const [body, setBody] = useState('{\n  "title": "Devlopers Library API Test",\n  "body": "Verified payload",\n  "userId": 1\n}');
  const [authType, setAuthType] = useState<'none' | 'bearer' | 'apikey'>('none');
  const [authToken, setAuthToken] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [response, setResponse] = useState<ApiResponseData | null>(null);
  const [activeTab, setActiveTab] = useState<'headers' | 'body' | 'env' | 'openapi' | 'history'>('headers');
  const [history, setHistory] = useState<Array<{ id: string; method: string; url: string; status: number; duration_ms: number; created_at: string }>>([]);
  const [collectionName, setCollectionName] = useState('My API Collection');
  const [saveNotice, setSaveNotice] = useState('');

  const loadHistory = () => {
    fetch('/api/api-history', { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : { history: [] }))
      .then((d) => setHistory(d.history || []))
      .catch(() => {});
  };

  useEffect(() => {
    loadHistory();
  }, []);

  const interpolateVars = (input: string) => {
    return input.replace(/\{\{(\w+)\}\}/g, (_, k) => envVars[k] ?? `{{${k}}}`);
  };

  const handleSend = async () => {
    setSending(true);
    setError('');
    try {
      const resolvedUrl = interpolateVars(url.trim());
      const reqHeaders: Record<string, string> = {};
      headers.forEach((h) => {
        if (h.key.trim()) reqHeaders[h.key.trim()] = interpolateVars(h.value);
      });
      if (authType === 'bearer' && authToken.trim()) {
        reqHeaders['Authorization'] = `Bearer ${authToken.trim()}`;
      } else if (authType === 'apikey' && authToken.trim()) {
        reqHeaders['X-API-Key'] = authToken.trim();
      }
      if (['POST', 'PUT', 'PATCH'].includes(method) && !reqHeaders['Content-Type']) {
        reqHeaders['Content-Type'] = 'application/json';
      }

      const res = await fetch('/api/proxy-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'DevelopersKatta' },
        credentials: 'include',
        body: JSON.stringify({
          method,
          url: resolvedUrl,
          headers: reqHeaders,
          body: ['POST', 'PUT', 'PATCH'].includes(method) ? interpolateVars(body) : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Request failed');
        setResponse(null);
      } else {
        setResponse(data);
        loadHistory();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Network error');
    } finally {
      setSending(false);
    }
  };

  const generateCurl = () => {
    const resolvedUrl = interpolateVars(url.trim());
    const hFlags = headers
      .filter((h) => h.key.trim())
      .map((h) => `-H "${h.key}: ${h.value}"`)
      .join(' ');
    const dataFlag = ['POST', 'PUT', 'PATCH'].includes(method) ? `-d '${body.replace(/\n/g, ' ')}'` : '';
    return `curl -X ${method} "${resolvedUrl}" ${hFlags} ${dataFlag}`.trim();
  };

  const generateOpenApiSpec = () => {
    let parsedPath = '/endpoint';
    let serverUrl = 'https://api.example.com';
    try {
      const u = new URL(interpolateVars(url));
      parsedPath = u.pathname || '/';
      serverUrl = `${u.protocol}//${u.host}`;
    } catch {
      // fallback
    }
    return `openapi: 3.0.3
info:
  title: ${collectionName}
  version: 1.0.0
servers:
  - url: ${serverUrl}
paths:
  ${parsedPath}:
    ${method.toLowerCase()}:
      summary: ${method} ${parsedPath}
      responses:
        '200':
          description: Successful response`;
  };

  const handleSaveCollection = async () => {
    if (!user) {
      setSaveNotice('Sign in to save API collections to your workspace');
      return;
    }
    const res = await fetch('/api/api-collections', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'DevelopersKatta' },
      credentials: 'include',
      body: JSON.stringify({
        name: collectionName,
        items: [{ method, url, headers, body }],
        envVars,
      }),
    });
    if (res.ok) {
      setSaveNotice('Saved collection');
      setTimeout(() => setSaveNotice(''), 2500);
    }
  };

  return (
    <div className="space-y-4">
      {/* Request Bar */}
      <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] space-y-3">
        <div className="flex flex-col sm:flex-row gap-2">
          <select
            aria-label="HTTP Method"
            value={method}
            onChange={(e) => setMethod(e.target.value as typeof method)}
            className="px-3 py-2 text-sm font-mono font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19]"
          >
            {(['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] as const).map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>

          <input
            type="text"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://api.example.com/v1/resource or {{baseUrl}}/posts/1"
            className="flex-1 px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19] focus:outline-none focus:ring-2 focus:ring-violet-500"
          />

          <button
            type="button"
            onClick={handleSend}
            disabled={sending}
            className="inline-flex items-center justify-center gap-2 px-5 py-2 text-sm font-semibold rounded-lg bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white transition-colors whitespace-nowrap"
          >
            <Play className="w-4 h-4" />
            {sending ? 'Sending...' : 'Send Request'}
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={collectionName}
              onChange={(e) => setCollectionName(e.target.value)}
              className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19] text-xs"
            />
            <button
              type="button"
              onClick={handleSaveCollection}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-800"
            >
              <FolderPlus className="w-3.5 h-3.5" />
              Save to Collection
            </button>
            {saveNotice && <span className="text-emerald-400">{saveNotice}</span>}
          </div>

          <button
            type="button"
            onClick={() => navigator.clipboard.writeText(generateCurl())}
            className="inline-flex items-center gap-1.5 text-slate-400 hover:text-slate-200"
          >
            <Copy className="w-3.5 h-3.5" />
            Copy cURL
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl border border-rose-500/40 bg-rose-500/10 text-xs text-rose-300">
          {error}
        </div>
      )}

      {/* Split Config & Response */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
          <div className="flex items-center gap-1 px-3 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D1320] overflow-x-auto">
            {(
              [
                { id: 'headers', label: 'Headers & Auth' },
                { id: 'body', label: 'JSON Body' },
                { id: 'env', label: 'Env Vars' },
                { id: 'openapi', label: 'OpenAPI 3.0' },
                { id: 'history', label: 'History' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap ${
                  activeTab === t.id
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-500'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="p-4 min-h-[360px]">
            {activeTab === 'headers' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
                  <div>
                    <label className="block text-xs text-slate-500 mb-1">Authentication Mode</label>
                    <select
                      value={authType}
                      onChange={(e) => setAuthType(e.target.value as typeof authType)}
                      className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19]"
                    >
                      <option value="none">No Auth</option>
                      <option value="bearer">Bearer Token</option>
                      <option value="apikey">X-API-Key Header</option>
                    </select>
                  </div>
                  {authType !== 'none' && (
                    <div>
                      <label className="block text-xs text-slate-500 mb-1">Credential Value (Session Memory Only)</label>
                      <input
                        type="password"
                        value={authToken}
                        onChange={(e) => setAuthToken(e.target.value)}
                        placeholder="Paste token..."
                        className="w-full px-2.5 py-1.5 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19]"
                      />
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-slate-400">Request Headers</span>
                    <button
                      type="button"
                      onClick={() => setHeaders([...headers, { key: '', value: '' }])}
                      className="inline-flex items-center gap-1 text-xs text-violet-400"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Header
                    </button>
                  </div>
                  {headers.map((h, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <input
                        type="text"
                        placeholder="Header Key"
                        value={h.key}
                        onChange={(e) => {
                          const next = [...headers];
                          next[i] = { ...h, key: e.target.value };
                          setHeaders(next);
                        }}
                        className="flex-1 px-2.5 py-1.5 text-xs font-mono rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19]"
                      />
                      <input
                        type="text"
                        placeholder="Value"
                        value={h.value}
                        onChange={(e) => {
                          const next = [...headers];
                          next[i] = { ...h, value: e.target.value };
                          setHeaders(next);
                        }}
                        className="flex-1 px-2.5 py-1.5 text-xs font-mono rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19]"
                      />
                      <button
                        type="button"
                        onClick={() => setHeaders(headers.filter((_, idx) => idx !== i))}
                        className="text-slate-400 hover:text-rose-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeTab === 'body' && (
              <textarea
                rows={13}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                className="w-full p-3 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19]"
              />
            )}

            {activeTab === 'env' && (
              <div className="space-y-3">
                <p className="text-xs text-slate-500">
                  Reference variables in URLs or headers using <code className="font-mono">{'{{baseUrl}}'}</code> syntax.
                </p>
                {Object.entries(envVars).map(([k, v]) => (
                  <div key={k} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={k}
                      readOnly
                      className="w-36 px-2.5 py-1.5 text-xs font-mono rounded border border-slate-700 bg-slate-900 text-slate-300"
                    />
                    <input
                      type="text"
                      value={v}
                      onChange={(e) => setEnvVars({ ...envVars, [k]: e.target.value })}
                      className="flex-1 px-2.5 py-1.5 text-xs font-mono rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19]"
                    />
                  </div>
                ))}
              </div>
            )}

            {activeTab === 'openapi' && (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span className="inline-flex items-center gap-1.5"><FileCode2 className="w-3.5 h-3.5" /> Generated OpenAPI 3.0 Spec</span>
                  <button
                    type="button"
                    onClick={() => navigator.clipboard.writeText(generateOpenApiSpec())}
                    className="text-violet-400 hover:text-violet-300"
                  >
                    Copy YAML
                  </button>
                </div>
                <pre className="p-3 rounded-lg bg-slate-950 text-slate-200 font-mono text-xs overflow-auto">
                  {generateOpenApiSpec()}
                </pre>
              </div>
            )}

            {activeTab === 'history' && (
              <div className="divide-y divide-slate-200 dark:divide-slate-800 max-h-[320px] overflow-y-auto">
                {history.map((h) => (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => {
                      setMethod(h.method as typeof method);
                      setUrl(h.url);
                    }}
                    className="w-full py-2.5 flex items-center justify-between gap-2 text-left text-xs hover:bg-slate-800/30 px-1"
                  >
                    <div className="truncate">
                      <span className="font-mono font-semibold text-blue-400 mr-2">{h.method}</span>
                      <span className="text-slate-300">{h.url}</span>
                    </div>
                    <span className="font-mono tabular-nums text-slate-400 shrink-0">
                      {h.status} · {h.duration_ms}ms
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Response Viewer */}
        <div className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden flex flex-col">
          <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D1320]">
            <span className="text-xs font-semibold">Response</span>
            {response && (
              <div className="text-xs font-mono tabular-nums text-slate-400">
                <span className={response.status < 400 ? 'text-emerald-400 font-semibold' : 'text-rose-400 font-semibold'}>
                  {response.status} {response.statusText}
                </span>
                {' · '}
                {response.durationMs}ms · {(response.sizeBytes / 1024).toFixed(2)} KB
              </div>
            )}
          </div>

          <div className="flex-1 p-4 bg-slate-950 font-mono text-xs overflow-auto max-h-[380px]">
            {!response ? (
              <div className="text-slate-500">
                Send an HTTP request to inspect live status, latency, headers, and formatted payload. SSRF protections block local/private network targets.
              </div>
            ) : (
              <pre className="whitespace-pre-wrap break-words text-slate-100">
                {(() => {
                  try {
                    return JSON.stringify(JSON.parse(response.body), null, 2);
                  } catch {
                    return response.body;
                  }
                })()}
              </pre>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
