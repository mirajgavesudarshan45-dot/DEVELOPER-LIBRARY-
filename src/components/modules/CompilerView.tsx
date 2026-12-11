import { useEffect, useState } from 'react';
import Editor from '@monaco-editor/react';
import {
  CheckCircle2,
  Download,
  FilePlus,
  History,
  Play,
  Plus,
  Share2,
  Trash2,
  XCircle,
} from 'lucide-react';
import { LANGUAGES } from '../../data/catalog.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import { useWorkspace } from '../../context/WorkspaceContext.tsx';
import type { CompilerTestCase, ExecutionResponse } from '../../types/katta.ts';

interface FileTab {
  name: string;
  content: string;
}

export function CompilerView() {
  const { theme } = useWorkspace();
  const { capabilities } = useAuth();

  const [levelFilter, setLevelFilter] = useState<'All' | 'Beginner' | 'Intermediate' | 'Advanced'>('All');
  const [selectedLangId, setSelectedLangId] = useState<string>(() => {
    return localStorage.getItem('katta_selected_lang') || 'python';
  });

  const currentLang = LANGUAGES.find((l) => l.id === selectedLangId) ?? LANGUAGES[0];
  const [files, setFiles] = useState<FileTab[]>([
    { name: `main.${currentLang.extension}`, content: currentLang.starterCode },
  ]);
  const [activeFileIdx, setActiveFileIdx] = useState(0);
  const [stdin, setStdin] = useState('');
  const [running, setRunning] = useState(false);
  const [output, setOutput] = useState<ExecutionResponse | null>(null);
  const [activeRightTab, setActiveRightTab] = useState<'terminal' | 'testcases' | 'history'>('terminal');
  const [history, setHistory] = useState<Array<{ id: string; language: string; exit_code: number; runtime_ms: number; stdout: string; code: string; created_at: string }>>([]);
  const [testCases, setTestCases] = useState<CompilerTestCase[]>([
    { id: 'tc-1', name: 'Sample Case 1', stdin: '', expectedStdout: '' },
  ]);
  const [testResults, setTestResults] = useState<Record<string, { passed: boolean; actual: string; runtimeMs: number }>>({});
  const [shareMsg, setShareMsg] = useState('');

  const compilerCapability = capabilities?.compilers?.[currentLang.id];
  const isRunnable = compilerCapability ? compilerCapability.available : currentLang.localSupported;
  const providerLabel = compilerCapability?.provider ?? (currentLang.localSupported ? 'local-sandbox' : 'judge0-required');

  useEffect(() => {
    localStorage.setItem('katta_selected_lang', selectedLangId);
  }, [selectedLangId]);

  const loadHistory = () => {
    fetch('/api/compile/history', { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : { history: [] }))
      .then((d) => setHistory(d.history || []))
      .catch(() => {});
  };

  useEffect(() => {
    loadHistory();
  }, []);

  const handleSelectLanguage = (langId: string) => {
    const spec = LANGUAGES.find((l) => l.id === langId);
    if (!spec) return;
    setSelectedLangId(langId);
    setFiles([{ name: `main.${spec.extension}`, content: spec.starterCode }]);
    setActiveFileIdx(0);
    setOutput(null);
    setTestResults({});
  };

  const handleRun = async () => {
    setRunning(true);
    setActiveRightTab('terminal');
    try {
      const activeCode = files[activeFileIdx]?.content ?? '';
      const res = await fetch('/api/compile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'DevelopersKatta' },
        credentials: 'include',
        body: JSON.stringify({
          language: currentLang.id,
          code: activeCode,
          stdin,
        }),
      });
      const data = (await res.json()) as ExecutionResponse & { error?: string };
      if (!res.ok) {
        setOutput({
          stdout: '',
          stderr: data.error || 'Execution request failed',
          exitCode: 1,
          runtimeMs: 0,
          memoryKb: 0,
          provider: 'unavailable',
        });
      } else {
        setOutput(data);
        loadHistory();
      }
    } catch (err) {
      setOutput({
        stdout: '',
        stderr: err instanceof Error ? err.message : 'Network error',
        exitCode: 1,
        runtimeMs: 0,
        memoryKb: 0,
        provider: 'unavailable',
      });
    } finally {
      setRunning(false);
    }
  };

  const handleRunTests = async () => {
    setRunning(true);
    setActiveRightTab('testcases');
    const code = files[activeFileIdx]?.content ?? '';
    const nextResults: Record<string, { passed: boolean; actual: string; runtimeMs: number }> = {};

    for (const tc of testCases) {
      try {
        const res = await fetch('/api/compile', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'DevelopersKatta' },
          credentials: 'include',
          body: JSON.stringify({ language: currentLang.id, code, stdin: tc.stdin }),
        });
        const data = (await res.json()) as ExecutionResponse;
        const actual = (data.stdout || data.stderr || '').trim();
        const expected = tc.expectedStdout.trim();
        nextResults[tc.id] = {
          passed: data.exitCode === 0 && (expected === '' ? true : actual === expected),
          actual,
          runtimeMs: data.runtimeMs,
        };
      } catch {
        nextResults[tc.id] = { passed: false, actual: 'Execution error', runtimeMs: 0 };
      }
    }
    setTestResults(nextResults);
    setRunning(false);
  };

  const handleAddFile = () => {
    const idx = files.length + 1;
    setFiles([...files, { name: `module_${idx}.${currentLang.extension}`, content: '' }]);
    setActiveFileIdx(files.length);
  };

  const handleDownloadSource = () => {
    const active = files[activeFileIdx];
    if (!active) return;
    const blob = new Blob([active.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = active.name;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleShareSnapshot = async () => {
    const payload = JSON.stringify({ language: currentLang.id, files, stdin }, null, 2);
    try {
      await navigator.clipboard.writeText(payload);
      setShareMsg('Copied snippet JSON to clipboard');
      setTimeout(() => setShareMsg(''), 2500);
    } catch {
      setShareMsg('Clipboard unavailable');
    }
  };

  const visibleLanguages = LANGUAGES.filter((l) => levelFilter === 'All' || l.level === levelFilter);

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827]">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#0B0F19]">
            {(['All', 'Beginner', 'Intermediate', 'Advanced'] as const).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setLevelFilter(lvl)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  levelFilter === lvl
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>

          <select
            aria-label="Select programming language"
            value={selectedLangId}
            onChange={(e) => handleSelectLanguage(e.target.value)}
            className="px-3 py-1.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-violet-500"
          >
            {visibleLanguages.map((lang) => (
              <option key={lang.id} value={lang.id}>
                {lang.name} ({lang.level}) {lang.localSupported ? '— Local Sandbox' : '— Judge0'}
              </option>
            ))}
          </select>

          <span className="text-xs text-slate-500 dark:text-slate-400">
            Provider: <span className={isRunnable ? 'text-emerald-400 font-medium' : 'text-amber-400 font-medium'}>{providerLabel}</span>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {shareMsg && <span className="text-xs text-emerald-400 mr-1">{shareMsg}</span>}
          <button
            type="button"
            onClick={handleDownloadSource}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Download
          </button>
          <button
            type="button"
            onClick={handleShareSnapshot}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <Share2 className="w-3.5 h-3.5" />
            Copy Snapshot
          </button>
          <button
            type="button"
            onClick={handleRunTests}
            disabled={running}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-blue-500/40 bg-blue-500/10 text-blue-400 hover:bg-blue-500/20 disabled:opacity-50 transition-colors whitespace-nowrap"
          >
            Run Test Cases
          </button>
          <button
            type="button"
            onClick={handleRun}
            disabled={running}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold rounded-lg bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white transition-colors whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5" />
            {running ? 'Running...' : 'Execute'}
          </button>
        </div>
      </div>

      {!isRunnable && (
        <div className="p-3.5 rounded-xl border border-amber-500/30 bg-amber-500/10 text-xs text-amber-200">
          {currentLang.name} requires an external Judge0 execution service (<code className="font-mono">JUDGE0_API_URL</code>). Local isolated sandbox execution is active for C, C++, Python, JavaScript, TypeScript, Bash, and SQL.
        </div>
      )}

      {/* Split Editor & Terminal */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Monaco Editor Panel */}
        <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden flex flex-col">
          <div className="flex items-center justify-between px-3 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D1320]">
            <div className="flex items-center gap-1 overflow-x-auto">
              {files.map((f, idx) => (
                <div
                  key={f.name}
                  className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-mono cursor-pointer ${
                    idx === activeFileIdx
                      ? 'bg-white dark:bg-[#1E293B] text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-500 hover:text-slate-300'
                  }`}
                  onClick={() => setActiveFileIdx(idx)}
                >
                  <span>{f.name}</span>
                  {files.length > 1 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        const next = files.filter((_, i) => i !== idx);
                        setFiles(next);
                        setActiveFileIdx(Math.max(0, idx - 1));
                      }}
                      className="text-slate-400 hover:text-rose-400"
                      aria-label={`Close ${f.name}`}
                    >
                      ×
                    </button>
                  )}
                </div>
              ))}
              <button
                type="button"
                onClick={handleAddFile}
                className="p-1 rounded text-slate-400 hover:text-slate-200"
                title="Add file"
              >
                <FilePlus className="w-3.5 h-3.5" />
              </button>
            </div>
            <span className="text-[11px] font-mono text-slate-500">{currentLang.monacoId}</span>
          </div>

          <div className="h-[460px]">
            <Editor
              height="100%"
              language={currentLang.monacoId}
              theme={theme === 'dark' ? 'vs-dark' : 'light'}
              value={files[activeFileIdx]?.content ?? ''}
              onChange={(val) => {
                const updated = [...files];
                updated[activeFileIdx] = { ...updated[activeFileIdx], content: val ?? '' };
                setFiles(updated);
              }}
              options={{
                minimap: { enabled: false },
                fontSize: 13,
                fontFamily: 'JetBrains Mono, monospace',
                automaticLayout: true,
                scrollBeyondLastLine: false,
                padding: { top: 12 },
              }}
            />
          </div>
        </div>

        {/* Right Panel: Stdin + Terminal / Test Cases / History */}
        <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden flex flex-col">
          <div className="flex items-center justify-between px-3 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D1320]">
            <div className="flex items-center gap-1">
              {(
                [
                  { id: 'terminal', label: 'Output Terminal' },
                  { id: 'testcases', label: `Test Cases (${testCases.length})` },
                  { id: 'history', label: 'History' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveRightTab(tab.id)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                    activeRightTab === tab.id
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-500 hover:text-slate-300'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            {output && (
              <span className="text-[11px] font-mono tabular-nums text-slate-400">
                exit {output.exitCode} · {output.runtimeMs}ms · {output.memoryKb}KB
              </span>
            )}
          </div>

          {activeRightTab === 'terminal' && (
            <div className="flex-1 flex flex-col divide-y divide-slate-200 dark:divide-slate-800">
              <div className="p-3">
                <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                  Standard Input (stdin)
                </label>
                <textarea
                  rows={3}
                  value={stdin}
                  onChange={(e) => setStdin(e.target.value)}
                  placeholder="Optional input passed to program stdin..."
                  className="w-full p-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0F19] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-violet-500"
                />
              </div>

              <div className="flex-1 p-3 bg-slate-950 text-slate-100 font-mono text-xs overflow-auto min-h-[300px]">
                {!output ? (
                  <div className="text-slate-500">Click Execute to run code in an isolated ephemeral sandbox.</div>
                ) : (
                  <div className="space-y-3">
                    {output.stdout && (
                      <div>
                        <div className="text-[11px] text-emerald-400 mb-1">stdout</div>
                        <pre className="whitespace-pre-wrap break-words text-slate-100">{output.stdout}</pre>
                      </div>
                    )}
                    {output.stderr && (
                      <div>
                        <div className="text-[11px] text-rose-400 mb-1">stderr</div>
                        <pre className="whitespace-pre-wrap break-words text-rose-300">{output.stderr}</pre>
                      </div>
                    )}
                    {!output.stdout && !output.stderr && (
                      <div className="text-slate-500">(Program exited with code {output.exitCode} and empty output)</div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeRightTab === 'testcases' && (
            <div className="p-3 space-y-3 overflow-y-auto max-h-[460px]">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-500">Automated input/output assertions</span>
                <button
                  type="button"
                  onClick={() =>
                    setTestCases([
                      ...testCases,
                      { id: `tc-${Date.now()}`, name: `Case ${testCases.length + 1}`, stdin: '', expectedStdout: '' },
                    ])
                  }
                  className="inline-flex items-center gap-1 text-xs text-violet-400 hover:text-violet-300"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Case
                </button>
              </div>
              {testCases.map((tc, idx) => {
                const res = testResults[tc.id];
                return (
                  <div
                    key={tc.id}
                    className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0F19] space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium">{tc.name}</span>
                      <div className="flex items-center gap-2">
                        {res && (
                          <span className={`inline-flex items-center gap-1 text-xs font-medium ${res.passed ? 'text-emerald-400' : 'text-rose-400'}`}>
                            {res.passed ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                            {res.passed ? 'Passed' : 'Failed'} ({res.runtimeMs}ms)
                          </span>
                        )}
                        {testCases.length > 1 && (
                          <button
                            type="button"
                            onClick={() => setTestCases(testCases.filter((t) => t.id !== tc.id))}
                            className="text-slate-400 hover:text-rose-400"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <textarea
                        rows={2}
                        placeholder="stdin"
                        value={tc.stdin}
                        onChange={(e) => {
                          const next = [...testCases];
                          next[idx] = { ...tc, stdin: e.target.value };
                          setTestCases(next);
                        }}
                        className="p-2 text-xs font-mono rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827]"
                      />
                      <textarea
                        rows={2}
                        placeholder="expected stdout"
                        value={tc.expectedStdout}
                        onChange={(e) => {
                          const next = [...testCases];
                          next[idx] = { ...tc, expectedStdout: e.target.value };
                          setTestCases(next);
                        }}
                        className="p-2 text-xs font-mono rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827]"
                      />
                    </div>
                    {res && !res.passed && (
                      <div className="text-[11px] font-mono text-rose-300">Actual: {res.actual || '(empty)'}</div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {activeRightTab === 'history' && (
            <div className="divide-y divide-slate-200 dark:divide-slate-800 overflow-y-auto max-h-[460px]">
              {history.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">No executions recorded yet.</div>
              ) : (
                history.map((h) => (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => {
                      const spec = LANGUAGES.find((l) => l.id === h.language);
                      if (spec) {
                        setSelectedLangId(spec.id);
                        setFiles([{ name: `main.${spec.extension}`, content: h.code }]);
                        setActiveFileIdx(0);
                      }
                    }}
                    className="w-full p-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono font-semibold flex items-center gap-1.5">
                        <History className="w-3.5 h-3.5 text-slate-400" />
                        {h.language}
                      </span>
                      <span className="font-mono tabular-nums text-slate-400">
                        exit {h.exit_code} · {h.runtime_ms}ms
                      </span>
                    </div>
                    <div className="text-[11px] font-mono text-slate-500 truncate mt-1">
                      {h.stdout || h.code.slice(0, 60)}
                    </div>
                  </button>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
