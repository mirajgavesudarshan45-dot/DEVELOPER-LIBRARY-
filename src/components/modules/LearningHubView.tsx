import { useEffect, useState } from 'react';
import Editor from '@monaco-editor/react';
import { Award, BookOpen, CheckCircle2, Play, XCircle } from 'lucide-react';
import { LEARNING_ROADMAPS } from '../../data/catalog.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import { useWorkspace } from '../../context/WorkspaceContext.tsx';

export function LearningHubView() {
  const { user } = useAuth();
  const { theme } = useWorkspace();

  const [selectedRoadmapId, setSelectedRoadmapId] = useState(
    () => localStorage.getItem('katta_selected_roadmap') || LEARNING_ROADMAPS[0].id
  );
  const roadmap = LEARNING_ROADMAPS.find((r) => r.id === selectedRoadmapId) ?? LEARNING_ROADMAPS[0];
  const [selectedModuleIdx, setSelectedModuleIdx] = useState(0);
  const mod = roadmap.modules[selectedModuleIdx] ?? roadmap.modules[0];

  const [code, setCode] = useState(mod.starterCode);
  const [running, setRunning] = useState(false);
  const [testResults, setTestResults] = useState<Array<{ passed: boolean; expected: string; actual: string }>>([]);
  const [selectedQuizOption, setSelectedQuizOption] = useState<number | null>(null);
  const [quizChecked, setQuizChecked] = useState(false);
  const [completedMap, setCompletedMap] = useState<Record<string, string[]>>({});

  useEffect(() => {
    setSelectedModuleIdx(0);
  }, [selectedRoadmapId]);

  useEffect(() => {
    setCode(mod.starterCode);
    setTestResults([]);
    setSelectedQuizOption(null);
    setQuizChecked(false);
  }, [mod.id]);

  useEffect(() => {
    if (!user) return;
    fetch('/api/learning/progress', { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : { progress: [] }))
      .then((d) => {
        const next: Record<string, string[]> = {};
        for (const row of d.progress || []) {
          next[row.roadmap_id] = JSON.parse(row.completed_modules_json || '[]');
        }
        setCompletedMap(next);
      })
      .catch(() => {});
  }, [user]);

  const markModuleComplete = async () => {
    const existing = completedMap[roadmap.id] || [];
    if (existing.includes(mod.id)) return;
    const updated = [...existing, mod.id];
    setCompletedMap({ ...completedMap, [roadmap.id]: updated });

    if (user) {
      await fetch('/api/learning/progress', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'DevelopersKatta' },
        credentials: 'include',
        body: JSON.stringify({ roadmapId: roadmap.id, completedModules: updated }),
      }).catch(() => {});
    }
  };

  const handleRunChallenge = async () => {
    setRunning(true);
    const results: Array<{ passed: boolean; expected: string; actual: string }> = [];
    for (const tc of mod.testCases) {
      try {
        const res = await fetch('/api/compile', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'DevelopersKatta' },
          body: JSON.stringify({ language: mod.starterLanguage, code, stdin: tc.stdin }),
        });
        const data = await res.json();
        const actual = (data.stdout || data.stderr || '').trim();
        results.push({
          passed: data.exitCode === 0 && actual === tc.expected.trim(),
          expected: tc.expected,
          actual,
        });
      } catch {
        results.push({ passed: false, expected: tc.expected, actual: 'Execution failed' });
      }
    }
    setTestResults(results);
    setRunning(false);
    if (results.length > 0 && results.every((r) => r.passed)) {
      markModuleComplete();
    }
  };

  const handleDownloadCertificate = () => {
    const recipient = user?.name || 'Developer Learner';
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="560" viewBox="0 0 900 560">
      <rect width="900" height="560" fill="#0B0F19"/>
      <rect x="24" y="24" width="852" height="512" rx="16" fill="none" stroke="#7C3AED" stroke-width="3"/>
      <text x="450" y="110" text-anchor="middle" fill="#A78BFA" font-family="sans-serif" font-size="18" font-weight="600">DEVLOPERS LIBRARY CERTIFICATE OF COMPLETION</text>
      <text x="450" y="220" text-anchor="middle" fill="#F8FAFC" font-family="sans-serif" font-size="40" font-weight="700">${recipient}</text>
      <text x="450" y="290" text-anchor="middle" fill="#CBD5E1" font-family="sans-serif" font-size="20">has completed the ${roadmap.title} Engineering Track</text>
      <text x="450" y="420" text-anchor="middle" fill="#64748B" font-family="monospace" font-size="14">Issued ${new Date().toISOString().slice(0, 10)}</text>
    </svg>`;
    const blob = new Blob([svg], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `katta_${roadmap.id}_certificate.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const completedInTrack = completedMap[roadmap.id] || [];
  const pct = Math.round((completedInTrack.length / roadmap.modules.length) * 100);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      {/* 15 Roadmaps Directory */}
      <div className="lg:col-span-4 space-y-2 max-h-[680px] overflow-y-auto pr-1">
        <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] flex items-center justify-between">
          <span className="text-xs font-semibold flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-violet-400" />
            15 Engineering Roadmaps
          </span>
        </div>
        {LEARNING_ROADMAPS.map((r) => {
          const done = (completedMap[r.id] || []).length;
          return (
            <button
              key={r.id}
              type="button"
              onClick={() => setSelectedRoadmapId(r.id)}
              className={`w-full p-3.5 rounded-xl border text-left transition-colors ${
                selectedRoadmapId === r.id
                  ? 'border-violet-500 bg-violet-500/10'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold">{r.title}</span>
                <span className="text-[11px] font-mono tabular-nums text-slate-400">
                  {done}/{r.modules.length}
                </span>
              </div>
              <div className="text-xs text-slate-500 mt-0.5">{r.category} · {r.description}</div>
            </button>
          );
        })}
      </div>

      {/* Active Roadmap Module + Sandbox Challenge + Quiz */}
      <div className="lg:col-span-8 space-y-4">
        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs text-violet-400 font-medium">{roadmap.category} · {mod.level}</div>
              <h3 className="text-lg font-bold mt-0.5">{roadmap.title}: {mod.title}</h3>
              <p className="text-xs text-slate-400 mt-1">{mod.summary}</p>
            </div>
            <button
              type="button"
              onClick={handleDownloadCertificate}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-violet-500/40 bg-violet-500/10 text-violet-300 hover:bg-violet-500/20"
            >
              <Award className="w-3.5 h-3.5" />
              Certificate ({pct}%)
            </button>
          </div>

          {roadmap.modules.length > 1 && (
            <div className="flex flex-wrap gap-2">
              {roadmap.modules.map((m, idx) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSelectedModuleIdx(idx)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border ${
                    idx === selectedModuleIdx
                      ? 'border-violet-500 bg-violet-500/15 text-violet-300'
                      : 'border-slate-700 text-slate-400'
                  }`}
                >
                  {idx + 1}. {m.title}
                </button>
              ))}
            </div>
          )}

          <div className="text-xs text-slate-400">
            Key Concepts: <span className="text-slate-200">{mod.concepts.join(' · ')}</span>
          </div>
        </div>

        {/* Practice Challenge */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D1320]">
            <div>
              <div className="text-xs font-semibold">Coding Challenge ({mod.starterLanguage})</div>
              <div className="text-xs text-slate-400">{mod.exercisePrompt}</div>
            </div>
            <button
              type="button"
              onClick={handleRunChallenge}
              disabled={running}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold rounded-lg bg-violet-600 hover:bg-violet-500 text-white"
            >
              <Play className="w-3.5 h-3.5" />
              {running ? 'Testing...' : 'Verify Solution'}
            </button>
          </div>
          <div className="h-56">
            <Editor
              height="100%"
              language={mod.starterLanguage === 'cpp' ? 'cpp' : mod.starterLanguage}
              theme={theme === 'dark' ? 'vs-dark' : 'light'}
              value={code}
              onChange={(v) => setCode(v ?? '')}
              options={{ minimap: { enabled: false }, fontSize: 13 }}
            />
          </div>
          {testResults.length > 0 && (
            <div className="p-3 border-t border-slate-800 bg-slate-950 space-y-1.5 text-xs font-mono">
              {testResults.map((r, i) => (
                <div key={i} className="flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    {r.passed ? <CheckCircle2 className="w-4 h-4 text-emerald-400" /> : <XCircle className="w-4 h-4 text-rose-400" />}
                    Test #{i + 1}: expected &ldquo;{r.expected}&rdquo;
                  </span>
                  <span className={r.passed ? 'text-emerald-400' : 'text-rose-400'}>
                    got &ldquo;{r.actual}&rdquo;
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Quiz */}
        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] space-y-3">
          <h4 className="text-sm font-semibold">Knowledge Check Quiz</h4>
          <p className="text-xs text-slate-300">{mod.quiz.question}</p>
          <div className="space-y-2">
            {mod.quiz.options.map((opt, idx) => (
              <label
                key={idx}
                className={`flex items-center gap-3 p-2.5 rounded-lg border text-xs cursor-pointer ${
                  selectedQuizOption === idx ? 'border-violet-500 bg-violet-500/10' : 'border-slate-800'
                }`}
              >
                <input
                  type="radio"
                  name="quiz"
                  checked={selectedQuizOption === idx}
                  onChange={() => {
                    setSelectedQuizOption(idx);
                    setQuizChecked(false);
                  }}
                  className="accent-violet-600"
                />
                <span>{opt}</span>
              </label>
            ))}
          </div>
          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              disabled={selectedQuizOption === null}
              onClick={() => {
                setQuizChecked(true);
                if (selectedQuizOption === mod.quiz.correctIndex) markModuleComplete();
              }}
              className="px-4 py-1.5 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white"
            >
              Check Answer
            </button>
            {quizChecked && (
              <span className={`text-xs font-medium ${selectedQuizOption === mod.quiz.correctIndex ? 'text-emerald-400' : 'text-rose-400'}`}>
                {selectedQuizOption === mod.quiz.correctIndex ? 'Correct — Module completed!' : 'Not quite — review the concept and try again.'}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
