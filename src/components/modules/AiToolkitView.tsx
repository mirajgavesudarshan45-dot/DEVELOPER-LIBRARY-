import { useMemo, useState } from 'react';
import { Bot, Calculator, Play, Search } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';

type AiTask = 'assistant' | 'explain' | 'bugs' | 'refactor' | 'docs' | 'sql' | 'regex' | 'prompt';

export function AiToolkitView() {
  const { capabilities } = useAuth();
  const [section, setSection] = useState<'studio' | 'tokens' | 'rag' | 'regex-tester'>('studio');
  const [task, setTask] = useState<AiTask>('assistant');
  const [promptInput, setPromptInput] = useState('Write a clean TypeScript rate limiter middleware using token bucket.');
  const [codeContext, setCodeContext] = useState('');
  const [systemInstruction, setSystemInstruction] = useState('Be concise and focus on production security.');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [output, setOutput] = useState('');
  const [meta, setMeta] = useState<{ model?: string; usageTokens?: number }>({});

  // Token Counter
  const [tokenText, setTokenText] = useState('Devlopers Library unifies compilers, ML labs, and Gemini AI tooling.');
  const [tokenResult, setTokenResult] = useState<{ totalTokens: number; model: string } | null>(null);

  // Regex live tester
  const [regexPattern, setRegexPattern] = useState('^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}$');
  const [regexFlags, setRegexFlags] = useState('gm');
  const [regexSample, setRegexSample] = useState('alice@katta.dev\ninvalid-email@\nbob.smith@cloud.io');

  // RAG Chunking & Embedding Similarity
  const [ragDoc, setRagDoc] = useState(
    'Argon2id is the recommended memory-hard password hashing function.\n\nJudge0 provides isolated Docker-based execution for 20+ programming languages.\n\nDrizzle ORM generates parameterized SQL queries to prevent SQL injection.'
  );
  const [ragQuery, setRagQuery] = useState('How should passwords be hashed securely?');
  const [ragResults, setRagResults] = useState<Array<{ chunk: string; score: number }>>([]);
  const [ragLoading, setRagLoading] = useState(false);

  const handleRunAi = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/ai/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'DevelopersKatta' },
        body: JSON.stringify({
          task,
          input: promptInput,
          context: codeContext || undefined,
          systemInstruction: task === 'prompt' ? systemInstruction : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Gemini request failed');
      } else {
        setOutput(data.text);
        setMeta({ model: data.model, usageTokens: data.usageTokens });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Network error');
    } finally {
      setLoading(false);
    }
  };

  const handleCountTokens = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/ai/count-tokens', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'DevelopersKatta' },
        body: JSON.stringify({ text: tokenText }),
      });
      const data = await res.json();
      if (!res.ok) setError(data.error || 'Token count failed');
      else setTokenResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Network error');
    } finally {
      setLoading(false);
    }
  };

  const handleRagSearch = async () => {
    setRagLoading(true);
    setError('');
    try {
      const chunks = ragDoc
        .split(/\n{2,}/)
        .map((c) => c.trim())
        .filter(Boolean);
      if (chunks.length === 0) throw new Error('Provide at least one document paragraph.');

      const embedText = async (text: string): Promise<number[]> => {
        const res = await fetch('/api/ai/embed', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'DevelopersKatta' },
          body: JSON.stringify({ text }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Embedding failed');
        return data.values;
      };

      const qVec = await embedText(ragQuery);
      const chunkVecs = await Promise.all(chunks.map((c) => embedText(c)));
      const cosine = (a: number[], b: number[]) => {
        let dot = 0;
        let na = 0;
        let nb = 0;
        for (let i = 0; i < Math.min(a.length, b.length); i++) {
          dot += a[i] * b[i];
          na += a[i] * a[i];
          nb += b[i] * b[i];
        }
        return na && nb ? dot / (Math.sqrt(na) * Math.sqrt(nb)) : 0;
      };

      const ranked = chunks
        .map((chunk, idx) => ({ chunk, score: Number(cosine(qVec, chunkVecs[idx]).toFixed(4)) }))
        .sort((a, b) => b.score - a.score);
      setRagResults(ranked);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'RAG embedding search failed');
    } finally {
      setRagLoading(false);
    }
  };

  const regexMatches = useMemo(() => {
    try {
      const re = new RegExp(regexPattern, regexFlags);
      return regexSample.split('\n').map((line) => ({
        line,
        matched: re.test(line),
      }));
    } catch (err) {
      return [{ line: err instanceof Error ? err.message : 'Invalid regex', matched: false }];
    }
  }, [regexPattern, regexFlags, regexSample]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827]">
        <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#0B0F19] overflow-x-auto">
          {(
            [
              { id: 'studio', label: 'Gemini Code & Prompt Studio' },
              { id: 'tokens', label: 'Token Counter' },
              { id: 'rag', label: 'RAG & Vector Similarity' },
              { id: 'regex-tester', label: 'Live Regex Tester' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSection(t.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
                section === t.id ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm' : 'text-slate-500'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <span className="text-xs text-slate-400">
          AI Provider:{' '}
          <strong className={capabilities?.aiConfigured ? 'text-emerald-400' : 'text-amber-400'}>
            {capabilities?.aiConfigured ? 'Live Gemini Server Proxy' : 'GEMINI_API_KEY Not Configured'}
          </strong>
        </span>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl border border-rose-500/40 bg-rose-500/10 text-xs text-rose-300">
          {error}
        </div>
      )}

      {section === 'studio' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Bot className="w-4 h-4 text-violet-400" />
              Select AI Workflow
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  { id: 'assistant', label: 'Code Assistant' },
                  { id: 'explain', label: 'Code Explanation' },
                  { id: 'bugs', label: 'Bug & Security Finder' },
                  { id: 'refactor', label: 'Code Refactoring' },
                  { id: 'docs', label: 'Docs Generator' },
                  { id: 'sql', label: 'SQL Generator' },
                  { id: 'regex', label: 'Regex Generator' },
                  { id: 'prompt', label: 'Prompt Playground' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTask(item.id)}
                  className={`px-2.5 py-2 text-xs font-medium rounded-lg border text-left transition-colors ${
                    task === item.id
                      ? 'border-violet-500 bg-violet-500/15 text-violet-300'
                      : 'border-slate-200 dark:border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {task === 'prompt' && (
              <div>
                <label className="block text-xs text-slate-400 mb-1">System Instruction</label>
                <input
                  type="text"
                  value={systemInstruction}
                  onChange={(e) => setSystemInstruction(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19]"
                />
              </div>
            )}

            <div>
              <label className="block text-xs text-slate-400 mb-1">Prompt / Requirement</label>
              <textarea
                rows={4}
                value={promptInput}
                onChange={(e) => setPromptInput(e.target.value)}
                className="w-full p-2.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19]"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Optional Code / Schema Context</label>
              <textarea
                rows={5}
                value={codeContext}
                onChange={(e) => setCodeContext(e.target.value)}
                placeholder="Paste code snippet, SQL schema, or error stack trace..."
                className="w-full p-2.5 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19]"
              />
            </div>

            <button
              type="button"
              onClick={handleRunAi}
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold rounded-lg bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white"
            >
              <Play className="w-3.5 h-3.5" />
              {loading ? 'Generating via Gemini...' : 'Run Gemini AI'}
            </button>
          </div>

          <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden flex flex-col">
            <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D1320]">
              <span className="text-xs font-semibold">AI Response</span>
              {meta.model && (
                <span className="text-xs font-mono tabular-nums text-slate-400">
                  {meta.model} {meta.usageTokens ? `· ${meta.usageTokens} tokens` : ''}
                </span>
              )}
            </div>
            <div className="flex-1 p-4 bg-slate-950 text-slate-100 font-mono text-xs overflow-auto min-h-[420px]">
              {output ? (
                <pre className="whitespace-pre-wrap break-words leading-relaxed">{output}</pre>
              ) : (
                <div className="text-slate-500">
                  Responses are generated live on the server using the configured Gemini API key. No simulated AI output is used.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {section === 'tokens' && (
        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Calculator className="w-4 h-4 text-blue-400" />
            Live Gemini Token Counter
          </div>
          <textarea
            rows={5}
            value={tokenText}
            onChange={(e) => setTokenText(e.target.value)}
            className="w-full p-3 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19]"
          />
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="text-xs font-mono tabular-nums text-slate-400">
              Characters: {tokenText.length} · Words: {tokenText.trim() ? tokenText.trim().split(/\s+/).length : 0}
              {tokenResult && (
                <span className="ml-3 text-violet-400 font-semibold">
                  Gemini Tokens: {tokenResult.totalTokens} ({tokenResult.model})
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={handleCountTokens}
              disabled={loading}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-violet-600 hover:bg-violet-500 text-white"
            >
              {loading ? 'Counting...' : 'Count Gemini Tokens'}
            </button>
          </div>
        </div>
      )}

      {section === 'rag' && (
        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] space-y-4">
          <h3 className="text-sm font-semibold">Vector Embedding & Cosine Similarity Playground</h3>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Knowledge Chunks (separated by blank lines)</label>
              <textarea
                rows={7}
                value={ragDoc}
                onChange={(e) => setRagDoc(e.target.value)}
                className="w-full p-3 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19]"
              />
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Retrieval Query</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={ragQuery}
                    onChange={(e) => setRagQuery(e.target.value)}
                    className="flex-1 px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19]"
                  />
                  <button
                    type="button"
                    onClick={handleRagSearch}
                    disabled={ragLoading}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-violet-600 hover:bg-violet-500 text-white"
                  >
                    <Search className="w-3.5 h-3.5" />
                    {ragLoading ? 'Embedding...' : 'Rank Chunks'}
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                {ragResults.map((r, idx) => (
                  <div key={idx} className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0F19]">
                    <div className="text-[11px] font-mono text-violet-400 mb-1">
                      Rank #{idx + 1} · Cosine Similarity: {r.score}
                    </div>
                    <p className="text-xs text-slate-300">{r.chunk}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {section === 'regex-tester' && (
        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <input
              type="text"
              value={regexPattern}
              onChange={(e) => setRegexPattern(e.target.value)}
              placeholder="Regex pattern"
              className="sm:col-span-3 px-3 py-2 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19]"
            />
            <input
              type="text"
              value={regexFlags}
              onChange={(e) => setRegexFlags(e.target.value)}
              placeholder="Flags (gm)"
              className="px-3 py-2 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19]"
            />
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <textarea
              rows={5}
              value={regexSample}
              onChange={(e) => setRegexSample(e.target.value)}
              className="p-3 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19]"
            />
            <div className="p-3 rounded-lg border border-slate-800 bg-slate-950 space-y-1.5 font-mono text-xs">
              {regexMatches.map((m, i) => (
                <div key={i} className="flex items-center justify-between">
                  <span className="text-slate-300">{m.line}</span>
                  <span className={m.matched ? 'text-emerald-400' : 'text-rose-400'}>
                    {m.matched ? 'MATCH' : 'NO MATCH'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
