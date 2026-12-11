import React, { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Cpu, Download, Play, Upload } from 'lucide-react';
import { SAMPLE_DATASETS } from '../../data/catalog.ts';
import type { ParsedDataset, TrainMLResult } from '../../../server/mlEngine.ts';

export function MLLabView() {
  const [datasetKey, setDatasetKey] = useState<'iris' | 'housing' | 'churn' | 'custom'>('iris');
  const [datasetName, setDatasetName] = useState(SAMPLE_DATASETS.iris.name);
  const [csvText, setCsvText] = useState(SAMPLE_DATASETS.iris.csv);
  const [parsed, setParsed] = useState<ParsedDataset | null>(null);

  const [algorithm, setAlgorithm] = useState<
    'logistic_regression' | 'linear_regression' | 'knn' | 'naive_bayes' | 'decision_tree' | 'kmeans' | 'pca'
  >('logistic_regression');
  const [selectedFeatures, setSelectedFeatures] = useState<string[]>([
    'sepal_length',
    'sepal_width',
    'petal_length',
    'petal_width',
  ]);
  const [targetCol, setTargetCol] = useState<string>('species');
  const [testSize, setTestSize] = useState(0.25);
  const [kValue, setKValue] = useState(5);
  const [imputeStrategy, setImputeStrategy] = useState<'drop' | 'mean'>('mean');

  const [training, setTraining] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<(TrainMLResult & { experimentId?: string }) | null>(null);
  const [experiments, setExperiments] = useState<Array<{ id: string; name: string; algorithm: string; metrics_json: string; created_at: string }>>([]);

  const parseCsv = async (text: string) => {
    try {
      const res = await fetch('/api/ml/parse-csv', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'DevelopersKatta' },
        body: JSON.stringify({ csvText: text }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'CSV parse failed');
      setParsed(data);
      const numCols = (data as ParsedDataset).columnStats.filter((c) => c.type === 'numeric').map((c) => c.name);
      const lastCol = (data as ParsedDataset).headers[(data as ParsedDataset).headers.length - 1];
      setSelectedFeatures(numCols.filter((c) => c !== lastCol));
      setTargetCol(lastCol);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to parse dataset');
    }
  };

  const loadExperiments = () => {
    fetch('/api/ml/experiments', { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : { experiments: [] }))
      .then((d) => setExperiments(d.experiments || []))
      .catch(() => {});
  };

  useEffect(() => {
    parseCsv(csvText);
    loadExperiments();
  }, []);

  const handleDatasetSwitch = (key: 'iris' | 'housing' | 'churn') => {
    setDatasetKey(key);
    setDatasetName(SAMPLE_DATASETS[key].name);
    setCsvText(SAMPLE_DATASETS[key].csv);
    setResult(null);
    if (key === 'housing') setAlgorithm('linear_regression');
    else setAlgorithm('logistic_regression');
    parseCsv(SAMPLE_DATASETS[key].csv);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '');
      setDatasetKey('custom');
      setDatasetName(file.name);
      setCsvText(text);
      setResult(null);
      parseCsv(text);
    };
    reader.readAsText(file);
  };

  const handleTrain = async () => {
    setTraining(true);
    setError('');
    try {
      const res = await fetch('/api/ml/train', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'DevelopersKatta' },
        credentials: 'include',
        body: JSON.stringify({
          csvText,
          datasetName,
          algorithm,
          features: selectedFeatures,
          target: algorithm === 'kmeans' || algorithm === 'pca' ? undefined : targetCol,
          testSize,
          kValue,
          imputeStrategy,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Training failed');
      } else {
        setResult(data);
        loadExperiments();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Network error');
    } finally {
      setTraining(false);
    }
  };

  const downloadFile = (filename: string, content: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      {/* Dataset & Upload Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827]">
        <div className="flex flex-wrap items-center gap-2">
          {(['iris', 'housing', 'churn'] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => handleDatasetSwitch(k)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                datasetKey === k
                  ? 'border-violet-500 bg-violet-500/15 text-violet-300'
                  : 'border-slate-300 dark:border-slate-700 text-slate-500'
              }`}
            >
              {SAMPLE_DATASETS[k].name}
            </button>
          ))}
          <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-800 cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            Upload CSV
            <input type="file" accept=".csv,text/csv" onChange={handleFileUpload} className="hidden" />
          </label>
        </div>

        <button
          type="button"
          onClick={handleTrain}
          disabled={training || selectedFeatures.length === 0}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white"
        >
          <Play className="w-3.5 h-3.5" />
          {training ? 'Training Model...' : 'Train & Evaluate'}
        </button>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl border border-rose-500/40 bg-rose-500/10 text-xs text-rose-300">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Configuration Panel */}
        <div className="lg:col-span-4 space-y-4">
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Cpu className="w-4 h-4 text-violet-400" />
              Experiment Configuration
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Algorithm</label>
              <select
                value={algorithm}
                onChange={(e) => setAlgorithm(e.target.value as typeof algorithm)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19]"
              >
                <option value="logistic_regression">Logistic Regression (Classification)</option>
                <option value="linear_regression">Linear Regression (OLS / GD)</option>
                <option value="knn">K-Nearest Neighbors (KNN)</option>
                <option value="naive_bayes">Gaussian Naive Bayes</option>
                <option value="decision_tree">Decision Tree (Gini Impurity)</option>
                <option value="kmeans">K-Means Clustering</option>
                <option value="pca">Principal Component Analysis (PCA)</option>
              </select>
            </div>

            {algorithm !== 'kmeans' && algorithm !== 'pca' && parsed && (
              <div>
                <label className="block text-xs text-slate-400 mb-1">Target Column (y)</label>
                <select
                  value={targetCol}
                  onChange={(e) => {
                    const nextTarget = e.target.value;
                    setTargetCol(nextTarget);
                    setSelectedFeatures((prev) => prev.filter((f) => f !== nextTarget));
                  }}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19]"
                >
                  {parsed.headers.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {parsed && (
              <div>
                <label className="block text-xs text-slate-400 mb-1.5">Numeric Features (X)</label>
                <div className="space-y-1.5 max-h-36 overflow-y-auto">
                  {parsed.columnStats
                    .filter((c) => c.type === 'numeric' && (algorithm === 'kmeans' || algorithm === 'pca' || c.name !== targetCol))
                    .map((col) => (
                      <label key={col.name} className="flex items-center justify-between text-xs cursor-pointer">
                        <span className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={selectedFeatures.includes(col.name)}
                            onChange={() =>
                              setSelectedFeatures((prev) =>
                                prev.includes(col.name) ? prev.filter((f) => f !== col.name) : [...prev, col.name]
                              )
                            }
                            className="accent-violet-600"
                          />
                          <span className="font-mono">{col.name}</span>
                        </span>
                        <span className="text-slate-500">missing: {col.missing}</span>
                      </label>
                    ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Test Split ({Math.round(testSize * 100)}%)</label>
                <input
                  type="range"
                  min={0.15}
                  max={0.4}
                  step={0.05}
                  value={testSize}
                  onChange={(e) => setTestSize(Number(e.target.value))}
                  className="w-full"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Missing Values</label>
                <select
                  value={imputeStrategy}
                  onChange={(e) => setImputeStrategy(e.target.value as 'drop' | 'mean')}
                  className="w-full px-2 py-1 text-xs rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19]"
                >
                  <option value="mean">Mean Impute</option>
                  <option value="drop">Drop Rows</option>
                </select>
              </div>
            </div>

            {(algorithm === 'knn' || algorithm === 'kmeans') && (
              <div>
                <label className="block text-xs text-slate-400 mb-1">K Parameter: {kValue}</label>
                <input
                  type="range"
                  min={2}
                  max={9}
                  value={kValue}
                  onChange={(e) => setKValue(Number(e.target.value))}
                  className="w-full"
                />
              </div>
            )}
          </div>

          {/* Experiment Log */}
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] space-y-2">
            <h3 className="text-xs font-semibold text-slate-400">Tracked Experiments</h3>
            <div className="divide-y divide-slate-800/70 max-h-48 overflow-y-auto">
              {experiments.map((exp) => (
                <div key={exp.id} className="py-2 text-xs">
                  <div className="font-medium text-slate-200">{exp.name}</div>
                  <div className="font-mono text-[11px] text-slate-500 truncate">{exp.metrics_json}</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Results & Data Preview */}
        <div className="lg:col-span-8 space-y-4">
          {result ? (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {Object.entries(result.metrics).map(([k, v]) => (
                  <div key={k} className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827]">
                    <div className="text-xs text-slate-500 capitalize">{k.replace(/_/g, ' ')}</div>
                    <div className="mt-1 text-xl font-bold font-mono tabular-nums text-violet-400">
                      {typeof v === 'number' && ['accuracy', 'precision', 'recall', 'f1_score', 'pc1_explained_variance'].includes(k)
                        ? `${v}%`
                        : v}
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827]">
                  <h4 className="text-xs font-semibold mb-3">Feature Importance / Weight Magnitude</h4>
                  <div className="h-52">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={result.featureImportance} layout="vertical">
                        <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                        <XAxis type="number" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                        <YAxis type="category" dataKey="feature" width={95} tick={{ fontSize: 11, fill: '#94a3b8' }} />
                        <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', fontSize: 12 }} />
                        <Bar dataKey="importance" fill="#8b5cf6" radius={[0, 4, 4, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {result.rocCurve ? (
                  <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827]">
                    <h4 className="text-xs font-semibold mb-3">ROC Curve (TPR vs FPR)</h4>
                    <div className="h-52">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={[...result.rocCurve].sort((a, b) => a.fpr - b.fpr)}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                          <XAxis dataKey="fpr" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                          <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} />
                          <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', fontSize: 12 }} />
                          <Line type="monotone" dataKey="tpr" stroke="#38bdf8" strokeWidth={2} dot />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                ) : (
                  <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827]">
                    <h4 className="text-xs font-semibold mb-3">Sample Predictions ({result.testSamples} test rows)</h4>
                    <div className="divide-y divide-slate-800 text-xs font-mono">
                      {result.predictionsSample.slice(0, 6).map((p, i) => (
                        <div key={i} className="py-1.5 flex justify-between">
                          <span className="text-slate-400">Actual: {p.actual}</span>
                          <span className="text-emerald-400">Pred: {p.predicted}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {result.confusionMatrix && (
                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827]">
                  <h4 className="text-xs font-semibold mb-3">Confusion Matrix</h4>
                  <div className="overflow-x-auto">
                    <table className="text-xs font-mono border-collapse">
                      <thead>
                        <tr>
                          <th className="p-2 text-slate-500">Actual \ Pred</th>
                          {result.confusionMatrix.labels.map((l) => (
                            <th key={l} className="p-2 text-slate-300">{l}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {result.confusionMatrix.matrix.map((row, rIdx) => (
                          <tr key={rIdx}>
                            <td className="p-2 font-semibold text-slate-300">{result.confusionMatrix!.labels[rIdx]}</td>
                            {row.map((cell, cIdx) => (
                              <td
                                key={cIdx}
                                className={`p-2 text-center border border-slate-800 tabular-nums ${
                                  rIdx === cIdx ? 'bg-violet-500/20 text-violet-300 font-bold' : 'text-slate-400'
                                }`}
                              >
                                {cell}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap gap-3 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827]">
                <button
                  type="button"
                  onClick={() => downloadFile(`${algorithm}_model.json`, JSON.stringify(result.serializedModel, null, 2), 'application/json')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-700 hover:bg-slate-800"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export Serialized Model (.json)
                </button>
                <button
                  type="button"
                  onClick={() => downloadFile(`${algorithm}_train.py`, result.pythonExportScript, 'text/x-python')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-700 hover:bg-slate-800"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download Scikit-learn Python Script (.py)
                </button>
              </div>
            </>
          ) : (
            parsed && (
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold">{datasetName} Preview</h3>
                  <span className="text-xs font-mono tabular-nums text-slate-400">
                    {parsed.rowCount} rows · {parsed.headers.length} columns
                  </span>
                </div>
                <div className="overflow-x-auto max-h-80">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="border-b border-slate-800 text-slate-400 font-mono">
                      <tr>
                        {parsed.headers.map((h) => (
                          <th key={h} className="px-2.5 py-2">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60 font-mono tabular-nums">
                      {parsed.rows.slice(0, 10).map((row, idx) => (
                        <tr key={idx}>
                          {parsed.headers.map((h) => (
                            <td key={h} className="px-2.5 py-1.5">{row[h] ?? 'NULL'}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )
          )}
        </div>
      </div>
    </div>
  );
}
