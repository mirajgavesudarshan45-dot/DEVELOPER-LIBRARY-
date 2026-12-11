import { useMemo, useState } from 'react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Download, Network, Play, Plus, Trash2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';

interface LayerSpec {
  id: string;
  type: 'Dense' | 'Conv2D' | 'LSTM' | 'MultiHeadAttention' | 'Dropout' | 'BatchNorm';
  units: number;
  activation: 'relu' | 'gelu' | 'sigmoid' | 'softmax' | 'none';
}

const ARCHITECTURE_PRESETS: Record<string, { label: string; layers: LayerSpec[] }> = {
  ann: {
    label: 'Artificial Neural Network (MLP)',
    layers: [
      { id: 'l1', type: 'Dense', units: 64, activation: 'relu' },
      { id: 'l2', type: 'Dropout', units: 20, activation: 'none' },
      { id: 'l3', type: 'Dense', units: 32, activation: 'relu' },
      { id: 'l4', type: 'Dense', units: 2, activation: 'softmax' },
    ],
  },
  cnn: {
    label: 'Convolutional Neural Network (CNN)',
    layers: [
      { id: 'c1', type: 'Conv2D', units: 32, activation: 'relu' },
      { id: 'c2', type: 'BatchNorm', units: 32, activation: 'none' },
      { id: 'c3', type: 'Conv2D', units: 64, activation: 'relu' },
      { id: 'c4', type: 'Dense', units: 10, activation: 'softmax' },
    ],
  },
  lstm: {
    label: 'Sequence LSTM / GRU',
    layers: [
      { id: 'r1', type: 'LSTM', units: 128, activation: 'relu' },
      { id: 'r2', type: 'Dropout', units: 25, activation: 'none' },
      { id: 'r3', type: 'Dense', units: 1, activation: 'sigmoid' },
    ],
  },
  transformer: {
    label: 'Transformer Encoder Block',
    layers: [
      { id: 't1', type: 'MultiHeadAttention', units: 256, activation: 'none' },
      { id: 't2', type: 'BatchNorm', units: 256, activation: 'none' },
      { id: 't3', type: 'Dense', units: 512, activation: 'gelu' },
      { id: 't4', type: 'Dense', units: 10, activation: 'softmax' },
    ],
  },
};

export function DeepLearningView() {
  const { capabilities } = useAuth();
  const [preset, setPreset] = useState('ann');
  const [layers, setLayers] = useState<LayerSpec[]>(ARCHITECTURE_PRESETS.ann.layers);
  const [framework, setFramework] = useState<'pytorch' | 'keras' | 'jax' | 'huggingface'>('pytorch');
  const [learningRate, setLearningRate] = useState(0.08);
  const [epochs, setEpochs] = useState(30);
  const [trainingLogs, setTrainingLogs] = useState<Array<{ epoch: number; loss: number; accuracy: number }>>([]);
  const [trainedWeights, setTrainedWeights] = useState<{ w1: number[][]; b1: number[]; w2: number[]; b2: number } | null>(null);
  const [inferX1, setInferX1] = useState(0);
  const [inferX2, setInferX2] = useState(1);

  // Real CPU MLP Backprop Training on XOR dataset (4 samples, genuine gradient descent)
  const handleRunCpuMlpTraining = () => {
    const X = [
      [0, 0],
      [0, 1],
      [1, 0],
      [1, 1],
    ];
    const Y = [0, 1, 1, 0];
    const hidden = 4;
    const w1 = Array.from({ length: 2 }, () => Array.from({ length: hidden }, () => (Math.random() - 0.5) * 1.4));
    const b1 = new Array(hidden).fill(0);
    const w2 = Array.from({ length: hidden }, () => (Math.random() - 0.5) * 1.4);
    let b2 = 0;

    const sig = (z: number) => 1 / (1 + Math.exp(-Math.max(-15, Math.min(15, z))));
    const logs: Array<{ epoch: number; loss: number; accuracy: number }> = [];

    const totalSteps = epochs * 10;
    for (let step = 1; step <= totalSteps; step++) {
      let totalLoss = 0;
      let correct = 0;

      for (let s = 0; s < X.length; s++) {
        const x = X[s];
        const y = Y[s];
        const h = b1.map((b, j) => sig(x[0] * w1[0][j] + x[1] * w1[1][j] + b));
        const out = sig(h.reduce((sum, hj, j) => sum + hj * w2[j], b2));

        const eps = 1e-6;
        totalLoss += -(y * Math.log(out + eps) + (1 - y) * Math.log(1 - out + eps));
        if ((out >= 0.5 ? 1 : 0) === y) correct++;

        const dOut = out - y;
        for (let j = 0; j < hidden; j++) {
          const dH = dOut * w2[j] * h[j] * (1 - h[j]);
          w2[j] -= learningRate * dOut * h[j];
          w1[0][j] -= learningRate * dH * x[0];
          w1[1][j] -= learningRate * dH * x[1];
          b1[j] -= learningRate * dH;
        }
        b2 -= learningRate * dOut;
      }

      if (step % 10 === 0) {
        logs.push({
          epoch: step / 10,
          loss: Number((totalLoss / X.length).toFixed(4)),
          accuracy: Number(((correct / X.length) * 100).toFixed(1)),
        });
      }
    }
    setTrainingLogs(logs);
    setTrainedWeights({ w1, b1, w2, b2 });
  };

  const inferProb = useMemo(() => {
    if (!trainedWeights) return null;
    const sig = (z: number) => 1 / (1 + Math.exp(-Math.max(-15, Math.min(15, z))));
    const { w1, b1, w2, b2 } = trainedWeights;
    const h = b1.map((b, j) => sig(inferX1 * w1[0][j] + inferX2 * w1[1][j] + b));
    return sig(h.reduce((s, hj, j) => s + hj * w2[j], b2));
  }, [trainedWeights, inferX1, inferX2]);

  const generatedCode = useMemo(() => {
    if (framework === 'pytorch') {
      const defs = layers
        .map((l, i) => {
          if (l.type === 'Dense') return `        self.fc${i} = nn.LazyLinear(${l.units})`;
          if (l.type === 'Conv2D') return `        self.conv${i} = nn.LazyConv2d(${l.units}, kernel_size=3, padding=1)`;
          if (l.type === 'LSTM') return `        self.lstm${i} = nn.LSTM(input_size=64, hidden_size=${l.units}, batch_first=True)`;
          if (l.type === 'Dropout') return `        self.drop${i} = nn.Dropout(${(l.units / 100).toFixed(2)})`;
          if (l.type === 'BatchNorm') return `        self.bn${i} = nn.BatchNorm1d(${l.units})`;
          return `        self.attn${i} = nn.MultiheadAttention(embed_dim=${l.units}, num_heads=8, batch_first=True)`;
        })
        .join('\n');
      return `import torch\nimport torch.nn as nn\n\nclass KattaNet(nn.Module):\n    def __init__(self):\n        super().__init__()\n${defs}\n\nmodel = KattaNet()\noptimizer = torch.optim.AdamW(model.parameters(), lr=${learningRate})\n`;
    }
    if (framework === 'keras') {
      const seq = layers
        .map((l) => `    tf.keras.layers.${l.type === 'MultiHeadAttention' ? 'MultiHeadAttention(num_heads=8, key_dim=32)' : `${l.type}(${l.units}${l.activation !== 'none' ? `, activation="${l.activation}"` : ''})`}`)
        .join(',\n');
      return `import tensorflow as tf\n\nmodel = tf.keras.Sequential([\n${seq}\n])\nmodel.compile(optimizer=tf.keras.optimizers.Adam(${learningRate}), loss="categorical_crossentropy", metrics=["accuracy"])\n`;
    }
    if (framework === 'jax') {
      return `import jax\nimport flax.linen as nn\n\nclass KattaFlaxModel(nn.Module):\n    @nn.compact\n    def __call__(self, x):\n${layers
        .map((l) => `        x = nn.Dense(${l.units})(x)`)
        .join('\n')}\n        return x\n`;
    }
    return `from transformers import AutoModelForSequenceClassification, AutoTokenizer\n\nmodel_id = "distilbert-base-uncased"\ntokenizer = AutoTokenizer.from_pretrained(model_id)\nmodel = AutoModelForSequenceClassification.from_pretrained(model_id, num_labels=2)\n`;
  }, [framework, layers, learningRate]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827]">
        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Architecture Preset"
            value={preset}
            onChange={(e) => {
              setPreset(e.target.value);
              setLayers(ARCHITECTURE_PRESETS[e.target.value].layers);
            }}
            className="px-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19]"
          >
            {Object.entries(ARCHITECTURE_PRESETS).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label}
              </option>
            ))}
          </select>

          <span className="text-xs text-slate-400">
            Compute Runtime: <strong className="text-amber-300">{capabilities?.gpuAvailable ? 'GPU Accelerated' : 'CPU Only (External GPU provider not configured)'}</strong>
          </span>
        </div>

        <button
          type="button"
          onClick={handleRunCpuMlpTraining}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-violet-600 hover:bg-violet-500 text-white"
        >
          <Play className="w-3.5 h-3.5" />
          Train CPU MLP Demo (XOR Backprop)
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Layer Stack Editor */}
        <div className="lg:col-span-5 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold flex items-center gap-2">
              <Network className="w-4 h-4 text-violet-400" />
              Layer Architecture
            </h3>
            <button
              type="button"
              onClick={() =>
                setLayers([...layers, { id: `l-${Date.now()}`, type: 'Dense', units: 32, activation: 'relu' }])
              }
              className="inline-flex items-center gap-1 text-xs text-violet-400 hover:text-violet-300"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Layer
            </button>
          </div>

          <div className="space-y-2 max-h-64 overflow-y-auto">
            {layers.map((l, idx) => (
              <div key={l.id} className="flex items-center gap-2 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0F19] text-xs">
                <select
                  value={l.type}
                  onChange={(e) => {
                    const next = [...layers];
                    next[idx] = { ...l, type: e.target.value as LayerSpec['type'] };
                    setLayers(next);
                  }}
                  className="px-2 py-1 rounded border border-slate-700 bg-slate-900"
                >
                  {['Dense', 'Conv2D', 'LSTM', 'MultiHeadAttention', 'Dropout', 'BatchNorm'].map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
                <input
                  type="number"
                  value={l.units}
                  onChange={(e) => {
                    const next = [...layers];
                    next[idx] = { ...l, units: Number(e.target.value) || 1 };
                    setLayers(next);
                  }}
                  className="w-16 px-2 py-1 rounded border border-slate-700 bg-slate-900 font-mono"
                />
                <select
                  value={l.activation}
                  onChange={(e) => {
                    const next = [...layers];
                    next[idx] = { ...l, activation: e.target.value as LayerSpec['activation'] };
                    setLayers(next);
                  }}
                  className="px-2 py-1 rounded border border-slate-700 bg-slate-900"
                >
                  {['relu', 'gelu', 'sigmoid', 'softmax', 'none'].map((a) => (
                    <option key={a} value={a}>{a}</option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setLayers(layers.filter((x) => x.id !== l.id))}
                  className="ml-auto text-slate-400 hover:text-rose-400"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-800 text-xs">
            <label>
              <span className="text-slate-400">Learning Rate</span>
              <input
                type="number"
                step={0.01}
                value={learningRate}
                onChange={(e) => setLearningRate(Number(e.target.value) || 0.05)}
                className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-700 bg-[#0B0F19] font-mono"
              />
            </label>
            <label>
              <span className="text-slate-400">Epochs</span>
              <input
                type="number"
                value={epochs}
                onChange={(e) => setEpochs(Math.max(5, Math.min(100, Number(e.target.value) || 30)))}
                className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-700 bg-[#0B0F19] font-mono"
              />
            </label>
          </div>
        </div>

        {/* Training Curves & Inference */}
        <div className="lg:col-span-7 space-y-4">
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827]">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold">Epoch Loss & Accuracy Monitor</h3>
              {trainingLogs.length > 0 && (
                <span className="text-xs font-mono tabular-nums text-emerald-400">
                  Final Loss: {trainingLogs[trainingLogs.length - 1].loss} · Acc: {trainingLogs[trainingLogs.length - 1].accuracy}%
                </span>
              )}
            </div>
            <div className="h-52">
              {trainingLogs.length === 0 ? (
                <div className="h-full flex items-center justify-center text-xs text-slate-500">
                  Click &ldquo;Train CPU MLP Demo&rdquo; to execute real gradient descent backpropagation in-browser.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={trainingLogs}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="epoch" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} />
                    <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', fontSize: 12 }} />
                    <Line type="monotone" dataKey="loss" stroke="#f43f5e" strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          {trainedWeights && (
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] flex flex-wrap items-center justify-between gap-4 text-xs">
              <div className="flex items-center gap-3">
                <span className="font-semibold">Live XOR Inference Test:</span>
                <select value={inferX1} onChange={(e) => setInferX1(Number(e.target.value))} className="px-2 py-1 rounded border border-slate-700 bg-[#0B0F19] font-mono">
                  <option value={0}>x1 = 0</option>
                  <option value={1}>x1 = 1</option>
                </select>
                <select value={inferX2} onChange={(e) => setInferX2(Number(e.target.value))} className="px-2 py-1 rounded border border-slate-700 bg-[#0B0F19] font-mono">
                  <option value={0}>x2 = 0</option>
                  <option value={1}>x2 = 1</option>
                </select>
              </div>
              <div className="font-mono tabular-nums text-violet-300">
                Output Probability: {inferProb?.toFixed(4)} (Class {inferProb && inferProb >= 0.5 ? 1 : 0})
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Framework Code Generator */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D1320]">
          <div className="flex items-center gap-1">
            {(['pytorch', 'keras', 'jax', 'huggingface'] as const).map((fw) => (
              <button
                key={fw}
                type="button"
                onClick={() => setFramework(fw)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md capitalize ${
                  framework === fw ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm' : 'text-slate-500'
                }`}
              >
                {fw}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => {
              const blob = new Blob([generatedCode], { type: 'text/x-python' });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = `katta_${framework}_model.py`;
              a.click();
              URL.revokeObjectURL(url);
            }}
            className="inline-flex items-center gap-1.5 text-xs text-violet-400 hover:text-violet-300"
          >
            <Download className="w-3.5 h-3.5" />
            Export Model Code (.py)
          </button>
        </div>
        <pre className="p-4 bg-slate-950 text-slate-200 font-mono text-xs overflow-x-auto">
          {generatedCode}
        </pre>
      </div>
    </div>
  );
}
