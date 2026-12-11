import { useEffect, useMemo, useState } from 'react';
import Editor from '@monaco-editor/react';
import JSZip from 'jszip';
import {
  Download,
  Monitor,
  Palette,
  RefreshCw,
  Smartphone,
  Tablet,
} from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext.tsx';

type StudioTab = 'preview' | 'utilities' | 'starters';

const DEFAULT_HTML = `<div class="card">
  <h1>Devlopers Library Web Sandbox</h1>
  <p>Edit HTML, CSS, and JavaScript live with isolated console capture.</p>
  <button id="ping-btn">Trigger Event</button>
  <p id="status"></p>
</div>`;

const DEFAULT_CSS = `body {
  font-family: system-ui, sans-serif;
  background: #0f172a;
  color: #f8fafc;
  display: grid;
  place-items: center;
  min-height: 90vh;
  margin: 0;
}
.card {
  max-width: 420px;
  padding: 24px;
  border-radius: 12px;
  background: #1e293b;
  border: 1px solid #334155;
}
button {
  background: #7c3aed;
  color: white;
  border: 0;
  padding: 10px 16px;
  border-radius: 8px;
  cursor: pointer;
  font-weight: 600;
}`;

const DEFAULT_JS = `document.getElementById('ping-btn').addEventListener('click', () => {
  const ts = new Date().toLocaleTimeString();
  document.getElementById('status').textContent = 'Clicked at ' + ts;
  console.log('Sandbox button clicked at', ts);
});`;

const BACKEND_STARTERS: Record<string, { title: string; filename: string; lang: string; code: string }> = {
  express: {
    title: 'Express.js REST Starter',
    filename: 'server.ts',
    lang: 'typescript',
    code: `import express from 'express';
import helmet from 'helmet';

const app = express();
app.use(helmet());
app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'katta-express-starter' });
});

app.listen(3000, () => console.log('Listening on port 3000'));
`,
  },
  fastapi: {
    title: 'Python FastAPI Starter',
    filename: 'main.py',
    lang: 'python',
    code: `from fastapi import FastAPI
from pydantic import BaseModel

app = FastAPI(title="Devlopers Library FastAPI Starter")

class Item(BaseModel):
    name: str
    price: float

@app.get("/health")
def health():
    return {"status": "ok"}

@app.post("/items")
def create_item(item: Item):
    return {"created": item}
`,
  },
  nextjs: {
    title: 'Next.js Route Handler Starter',
    filename: 'route.ts',
    lang: 'typescript',
    code: `import { NextResponse } from 'next/server';

export async function GET() {
  return NextResponse.json({
    framework: 'Next.js App Router',
    timestamp: new Date().toISOString(),
  });
}
`,
  },
  graphql: {
    title: 'GraphQL Schema & Resolver',
    filename: 'schema.graphql',
    lang: 'graphql',
    code: `type Project {
  id: ID!
  name: String!
  language: String!
}

type Query {
  projects: [Project!]!
}

type Mutation {
  createProject(name: String!, language: String!): Project!
}
`,
  },
};

export function WebStudioView() {
  const { theme } = useWorkspace();
  const [studioTab, setStudioTab] = useState<StudioTab>('preview');
  const [activeEditor, setActiveEditor] = useState<'html' | 'css' | 'js'>('html');
  const [html, setHtml] = useState(DEFAULT_HTML);
  const [css, setCss] = useState(DEFAULT_CSS);
  const [js, setJs] = useState(DEFAULT_JS);
  const [viewport, setViewport] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [consoleLogs, setConsoleLogs] = useState<Array<{ level: string; text: string }>>([]);
  const [previewKey, setPreviewKey] = useState(0);

  // Utilities state
  const [baseHex, setBaseHex] = useState('#7c3aed');
  const [gradA, setGradA] = useState('#7c3aed');
  const [gradB, setGradB] = useState('#2563eb');
  const [gradAngle, setGradAngle] = useState(135);
  const [jsonInput, setJsonInput] = useState('{"platform":"Devlopers Library","modules":["Compiler","ML Lab","Web Studio"]}');
  const [jsonError, setJsonError] = useState('');
  const [svgCode, setSvgCode] = useState(
    '<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">\n  <rect x="10" y="10" width="100" height="100" rx="20" fill="#7c3aed" />\n  <circle cx="60" cy="60" r="26" fill="#38bdf8" />\n</svg>'
  );
  const [starterKey, setStarterKey] = useState<keyof typeof BACKEND_STARTERS>('express');

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.data?.source === 'katta-web-sandbox') {
        setConsoleLogs((prev) => [...prev.slice(-24), { level: e.data.level, text: e.data.text }]);
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  const srcDoc = useMemo(() => {
    return `<!doctype html>
<html>
<head>
<style>${css}</style>
</head>
<body>
${html}
<script>
(function() {
  const send = (level, args) => {
    try {
      window.parent.postMessage({
        source: 'katta-web-sandbox',
        level,
        text: Array.from(args).map(a => typeof a === 'object' ? JSON.stringify(a) : String(a)).join(' ')
      }, '*');
    } catch {}
  };
  const origLog = console.log;
  const origErr = console.error;
  console.log = function() { send('log', arguments); origLog.apply(console, arguments); };
  console.error = function() { send('error', arguments); origErr.apply(console, arguments); };
  window.onerror = function(msg) { send('error', [msg]); };
})();
try {
${js}
} catch (err) {
  console.error(err.message || String(err));
}
</script>
</body>
</html>`;
  }, [html, css, js, previewKey]);

  const handleDownloadZip = async () => {
    const zip = new JSZip();
    zip.file('index.html', `<!doctype html>\n<html>\n<head>\n<link rel="stylesheet" href="styles.css" />\n</head>\n<body>\n${html}\n<script src="app.js"></script>\n</body>\n</html>`);
    zip.file('styles.css', css);
    zip.file('app.js', js);
    const blob = await zip.generateAsync({ type: 'blob' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'katta-web-project.zip';
    a.click();
    URL.revokeObjectURL(url);
  };

  const paletteSwatches = useMemo(() => {
    const hex = baseHex.replace('#', '');
    if (!/^[0-9a-fA-F]{6}$/.test(hex)) return [];
    const r = parseInt(hex.slice(0, 2), 16);
    const g = parseInt(hex.slice(2, 4), 16);
    const b = parseInt(hex.slice(4, 6), 16);
    return [0.2, 0.45, 0.7, 1, 1.25].map((factor, i) => {
      const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
      const nr = clamp(r * factor);
      const ng = clamp(g * factor);
      const nb = clamp(b * factor);
      const out = `#${[nr, ng, nb].map((x) => x.toString(16).padStart(2, '0')).join('')}`;
      return { shade: (i + 1) * 200, hex: out };
    });
  }, [baseHex]);

  const formatJson = () => {
    try {
      const parsed = JSON.parse(jsonInput);
      setJsonInput(JSON.stringify(parsed, null, 2));
      setJsonError('');
    } catch (err) {
      setJsonError(err instanceof Error ? err.message : 'Invalid JSON');
    }
  };

  const viewportWidth = viewport === 'desktop' ? '100%' : viewport === 'tablet' ? '768px' : '375px';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827]">
        <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#0B0F19]">
          {(
            [
              { id: 'preview', label: 'Live Frontend Studio' },
              { id: 'utilities', label: 'CSS, SVG & JSON Tools' },
              { id: 'starters', label: 'Backend & Full-Stack Starters' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setStudioTab(t.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                studioTab === t.id
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={handleDownloadZip}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-lg bg-violet-600 hover:bg-violet-500 text-white transition-colors whitespace-nowrap"
        >
          <Download className="w-3.5 h-3.5" />
          Download ZIP
        </button>
      </div>

      {studioTab === 'preview' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
            <div className="flex items-center justify-between px-3 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D1320]">
              <div className="flex items-center gap-1">
                {(['html', 'css', 'js'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setActiveEditor(tab)}
                    className={`px-3 py-1 text-xs font-mono rounded-md ${
                      activeEditor === tab
                        ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-500'
                    }`}
                  >
                    {tab.toUpperCase()}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  setConsoleLogs([]);
                  setPreviewKey((k) => k + 1);
                }}
                className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-slate-200"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Reload Preview
              </button>
            </div>
            <div className="h-[460px]">
              <Editor
                height="100%"
                language={activeEditor === 'js' ? 'javascript' : activeEditor}
                theme={theme === 'dark' ? 'vs-dark' : 'light'}
                value={activeEditor === 'html' ? html : activeEditor === 'css' ? css : js}
                onChange={(val) => {
                  if (activeEditor === 'html') setHtml(val ?? '');
                  else if (activeEditor === 'css') setCss(val ?? '');
                  else setJs(val ?? '');
                }}
                options={{ minimap: { enabled: false }, fontSize: 13, automaticLayout: true }}
              />
            </div>
          </div>

          <div className="lg:col-span-6 flex flex-col gap-4">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden flex-1 flex flex-col">
              <div className="flex items-center justify-between px-3 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D1320]">
                <span className="text-xs font-medium text-slate-500">Isolated Sandboxed Iframe</span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setViewport('desktop')}
                    className={`p-1.5 rounded ${viewport === 'desktop' ? 'bg-slate-800 text-white' : 'text-slate-400'}`}
                    aria-label="Desktop preview"
                  >
                    <Monitor className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewport('tablet')}
                    className={`p-1.5 rounded ${viewport === 'tablet' ? 'bg-slate-800 text-white' : 'text-slate-400'}`}
                    aria-label="Tablet preview"
                  >
                    <Tablet className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewport('mobile')}
                    className={`p-1.5 rounded ${viewport === 'mobile' ? 'bg-slate-800 text-white' : 'text-slate-400'}`}
                    aria-label="Mobile preview"
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <div className="flex-1 bg-slate-900/40 flex justify-center overflow-auto p-2 min-h-[320px]">
                <iframe
                  key={previewKey}
                  title="Live Web Preview"
                  sandbox="allow-scripts"
                  srcDoc={srcDoc}
                  style={{ width: viewportWidth }}
                  className="h-full min-h-[300px] bg-white rounded-lg border border-slate-700/50 transition-all"
                />
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-950 p-3 h-32 overflow-y-auto font-mono text-xs">
              <div className="flex items-center justify-between text-slate-400 mb-1.5">
                <span>Console Output</span>
                <button type="button" onClick={() => setConsoleLogs([])} className="hover:text-white">
                  Clear
                </button>
              </div>
              {consoleLogs.length === 0 ? (
                <div className="text-slate-600">No console messages captured yet.</div>
              ) : (
                consoleLogs.map((c, idx) => (
                  <div key={idx} className={c.level === 'error' ? 'text-rose-400' : 'text-emerald-300'}>
                    [{c.level}] {c.text}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {studioTab === 'utilities' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] space-y-4">
            <div className="flex items-center gap-2">
              <Palette className="w-4 h-4 text-violet-400" />
              <h3 className="text-sm font-semibold">Color Palette & CSS Gradient Generator</h3>
            </div>
            <div className="flex items-center gap-3">
              <input type="color" value={baseHex} onChange={(e) => setBaseHex(e.target.value)} className="h-9 w-12 rounded cursor-pointer" />
              <input
                type="text"
                value={baseHex}
                onChange={(e) => setBaseHex(e.target.value)}
                className="px-3 py-1.5 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19]"
              />
            </div>
            <div className="grid grid-cols-5 gap-2">
              {paletteSwatches.map((s) => (
                <div key={s.shade} className="space-y-1">
                  <div className="h-12 rounded-lg border border-slate-700/40" style={{ backgroundColor: s.hex }} />
                  <div className="text-[11px] font-mono text-slate-400 text-center">{s.hex}</div>
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex flex-wrap items-center gap-3">
                <input type="color" value={gradA} onChange={(e) => setGradA(e.target.value)} className="h-8 w-10 rounded" />
                <input type="color" value={gradB} onChange={(e) => setGradB(e.target.value)} className="h-8 w-10 rounded" />
                <input
                  type="range"
                  min={0}
                  max={360}
                  value={gradAngle}
                  onChange={(e) => setGradAngle(Number(e.target.value))}
                  className="flex-1"
                />
                <span className="text-xs font-mono tabular-nums">{gradAngle}deg</span>
              </div>
              <div
                className="h-20 rounded-lg border border-slate-700/40"
                style={{ background: `linear-gradient(${gradAngle}deg, ${gradA}, ${gradB})` }}
              />
              <code className="block p-2.5 text-xs font-mono rounded-lg bg-slate-950 text-slate-200">
                background: linear-gradient({gradAngle}deg, {gradA}, {gradB});
              </code>
            </div>
          </div>

          <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">JSON Formatter & SVG Editor</h3>
              <button
                type="button"
                onClick={formatJson}
                className="px-3 py-1 text-xs font-medium rounded-lg bg-blue-600 hover:bg-blue-500 text-white"
              >
                Validate & Format JSON
              </button>
            </div>
            <textarea
              rows={5}
              value={jsonInput}
              onChange={(e) => setJsonInput(e.target.value)}
              className="w-full p-2.5 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19]"
            />
            {jsonError && <div className="text-xs text-rose-400">{jsonError}</div>}

            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <textarea
                rows={5}
                value={svgCode}
                onChange={(e) => setSvgCode(e.target.value)}
                className="p-2.5 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19]"
              />
              <div className="flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-950 p-3">
                <img
                  src={`data:image/svg+xml;utf8,${encodeURIComponent(svgCode)}`}
                  alt="SVG live preview"
                  className="w-28 h-28 object-contain"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {studioTab === 'starters' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-4 space-y-2">
            {Object.entries(BACKEND_STARTERS).map(([key, starter]) => (
              <button
                key={key}
                type="button"
                onClick={() => setStarterKey(key as keyof typeof BACKEND_STARTERS)}
                className={`w-full p-3.5 rounded-xl border text-left transition-colors ${
                  starterKey === key
                    ? 'border-violet-500 bg-violet-500/10'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827]'
                }`}
              >
                <div className="text-sm font-semibold">{starter.title}</div>
                <div className="text-xs font-mono text-slate-500 mt-0.5">{starter.filename}</div>
              </button>
            ))}
          </div>
          <div className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-white dark:bg-[#111827]">
            <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D1320]">
              <span className="text-xs font-mono">{BACKEND_STARTERS[starterKey].filename}</span>
              <button
                type="button"
                onClick={() => {
                  const s = BACKEND_STARTERS[starterKey];
                  const blob = new Blob([s.code], { type: 'text/plain;charset=utf-8' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = s.filename;
                  a.click();
                  URL.revokeObjectURL(url);
                }}
                className="text-xs text-violet-400 hover:text-violet-300 font-medium"
              >
                Download Template
              </button>
            </div>
            <div className="h-[420px]">
              <Editor
                height="100%"
                language={BACKEND_STARTERS[starterKey].lang}
                theme={theme === 'dark' ? 'vs-dark' : 'light'}
                value={BACKEND_STARTERS[starterKey].code}
                options={{ readOnly: true, minimap: { enabled: false }, fontSize: 13 }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
