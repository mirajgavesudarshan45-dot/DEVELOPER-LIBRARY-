import React, { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3, Download, Upload } from 'lucide-react';
import { SAMPLE_DATASETS } from '../../data/catalog.ts';
import type { ParsedDataset } from '../../../server/mlEngine.ts';

export function DataScienceView() {
  const [csvText, setCsvText] = useState(SAMPLE_DATASETS.housing.csv);
  const [datasetName, setDatasetName] = useState(SAMPLE_DATASETS.housing.name);
  const [parsed, setParsed] = useState<ParsedDataset | null>(null);
  const [chartType, setChartType] = useState<'bar' | 'line' | 'scatter'>('scatter');
  const [xCol, setXCol] = useState('area_sqft');
  const [yCol, setYCol] = useState('price_k');
  const [error, setError] = useState('');

  const analyze = async (text: string) => {
    try {
      const res = await fetch('/api/ml/parse-csv', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'DevelopersKatta' },
        body: JSON.stringify({ csvText: text }),
      });
      const data = (await res.json()) as ParsedDataset & { error?: string };
      if (!res.ok) throw new Error(data.error || 'Parse error');
      setParsed(data);
      const nums = data.columnStats.filter((c) => c.type === 'numeric').map((c) => c.name);
      if (nums.length >= 2) {
        setXCol(nums[0]);
        setYCol(nums[nums.length - 1]);
      }
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to analyze CSV');
    }
  };

  useEffect(() => {
    analyze(csvText);
  }, []);

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '');
      setDatasetName(file.name);
      setCsvText(text);
      analyze(text);
    };
    reader.readAsText(file);
  };

  const handleDownloadReport = () => {
    if (!parsed) return;
    const lines = [
      `# Data Science Analysis Report: ${datasetName}`,
      `Rows: ${parsed.rowCount} | Columns: ${parsed.headers.length}`,
      '',
      '## Column Statistics',
      ...parsed.columnStats.map((c) =>
        c.type === 'numeric'
          ? `- **${c.name}** (numeric): mean=${c.mean}, median=${c.median}, std=${c.std}, min=${c.min}, max=${c.max}, missing=${c.missing}`
          : `- **${c.name}** (categorical): unique=${c.unique}, missing=${c.missing}`
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${datasetName.toLowerCase().replace(/\s+/g, '_')}_report.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const chartData = (parsed?.rows ?? []).slice(0, 80).map((r, i) => ({
    index: i + 1,
    x: typeof r[xCol] === 'number' ? r[xCol] : i + 1,
    y: typeof r[yCol] === 'number' ? r[yCol] : 0,
  }));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827]">
        <div className="flex flex-wrap items-center gap-2">
          {(['housing', 'iris', 'churn'] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => {
                setDatasetName(SAMPLE_DATASETS[k].name);
                setCsvText(SAMPLE_DATASETS[k].csv);
                analyze(SAMPLE_DATASETS[k].csv);
              }}
              className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-800"
            >
              {SAMPLE_DATASETS[k].name}
            </button>
          ))}
          <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-800 cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            Upload CSV
            <input type="file" accept=".csv,text/csv" onChange={handleUpload} className="hidden" />
          </label>
        </div>

        <button
          type="button"
          onClick={handleDownloadReport}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-lg bg-violet-600 hover:bg-violet-500 text-white"
        >
          <Download className="w-3.5 h-3.5" />
          Export Markdown Report
        </button>
      </div>

      {error && <div className="p-3 rounded-xl border border-rose-500/40 bg-rose-500/10 text-xs text-rose-300">{error}</div>}

      {parsed && (
        <>
          {/* Summary Statistics Table */}
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827]">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold">{datasetName} — Statistical Profile</h3>
              <span className="text-xs font-mono tabular-nums text-slate-400">
                {parsed.rowCount} rows · {parsed.headers.length} columns
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-400">
                  <tr>
                    <th className="py-2 pr-3">Column</th>
                    <th className="py-2 pr-3">Type</th>
                    <th className="py-2 pr-3">Missing</th>
                    <th className="py-2 pr-3">Unique</th>
                    <th className="py-2 pr-3">Mean</th>
                    <th className="py-2 pr-3">Median</th>
                    <th className="py-2 pr-3">Std Dev</th>
                    <th className="py-2">Min / Max</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 font-mono tabular-nums">
                  {parsed.columnStats.map((c) => (
                    <tr key={c.name}>
                      <td className="py-2 pr-3 font-semibold text-slate-200">{c.name}</td>
                      <td className="py-2 pr-3 text-slate-400">{c.type}</td>
                      <td className="py-2 pr-3">{c.missing}</td>
                      <td className="py-2 pr-3">{c.unique}</td>
                      <td className="py-2 pr-3">{c.mean ?? '—'}</td>
                      <td className="py-2 pr-3">{c.median ?? '—'}</td>
                      <td className="py-2 pr-3">{c.std ?? '—'}</td>
                      <td className="py-2">{c.min !== undefined ? `${c.min} / ${c.max}` : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Interactive Chart Studio */}
            <div className="lg:col-span-7 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-blue-400" />
                  Interactive Chart Studio
                </h3>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <select value={chartType} onChange={(e) => setChartType(e.target.value as typeof chartType)} className="px-2 py-1 rounded border border-slate-700 bg-[#0B0F19]">
                    <option value="scatter">Scatter</option>
                    <option value="bar">Bar</option>
                    <option value="line">Line</option>
                  </select>
                  <select value={xCol} onChange={(e) => setXCol(e.target.value)} className="px-2 py-1 rounded border border-slate-700 bg-[#0B0F19] font-mono">
                    {parsed.headers.map((h) => <option key={h} value={h}>X: {h}</option>)}
                  </select>
                  <select value={yCol} onChange={(e) => setYCol(e.target.value)} className="px-2 py-1 rounded border border-slate-700 bg-[#0B0F19] font-mono">
                    {parsed.columnStats.filter((c) => c.type === 'numeric').map((c) => (
                      <option key={c.name} value={c.name}>Y: {c.name}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  {chartType === 'scatter' ? (
                    <ScatterChart>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                      <XAxis dataKey="x" name={xCol} tick={{ fontSize: 11, fill: '#94a3b8' }} />
                      <YAxis dataKey="y" name={yCol} tick={{ fontSize: 11, fill: '#94a3b8' }} />
                      <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', fontSize: 12 }} />
                      <Scatter data={chartData} fill="#38bdf8" />
                    </ScatterChart>
                  ) : chartType === 'bar' ? (
                    <BarChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                      <XAxis dataKey="x" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                      <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} />
                      <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', fontSize: 12 }} />
                      <Bar dataKey="y" fill="#8b5cf6" />
                    </BarChart>
                  ) : (
                    <LineChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                      <XAxis dataKey="x" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                      <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} />
                      <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', fontSize: 12 }} />
                      <Line type="monotone" dataKey="y" stroke="#38bdf8" strokeWidth={2} dot={false} />
                    </LineChart>
                  )}
                </ResponsiveContainer>
              </div>
            </div>

            {/* Pearson Correlation Matrix */}
            <div className="lg:col-span-5 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827]">
              <h3 className="text-sm font-semibold mb-3">Pearson Correlation Matrix</h3>
              <div className="overflow-x-auto">
                <table className="text-[11px] font-mono border-collapse">
                  <thead>
                    <tr>
                      <th className="p-1.5" />
                      {parsed.correlationMatrix.columns.map((c) => (
                        <th key={c} className="p-1.5 text-slate-400 truncate max-w-[72px]">{c}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {parsed.correlationMatrix.columns.map((rowCol, rIdx) => (
                      <tr key={rowCol}>
                        <td className="p-1.5 text-slate-300 font-semibold">{rowCol}</td>
                        {parsed.correlationMatrix.values[rIdx].map((val, cIdx) => {
                          const alpha = Math.min(0.6, Math.abs(val) * 0.55);
                          const bg = val >= 0 ? `rgba(124, 58, 237, ${alpha})` : `rgba(56, 189, 248, ${alpha})`;
                          return (
                            <td
                              key={cIdx}
                              style={{ backgroundColor: bg }}
                              className="p-1.5 text-center border border-slate-800 tabular-nums text-slate-100"
                            >
                              {val.toFixed(2)}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
