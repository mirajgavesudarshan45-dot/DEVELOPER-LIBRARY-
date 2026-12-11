export interface ParsedDataset {
  headers: string[];
  rows: Array<Record<string, string | number | null>>;
  rowCount: number;
  columnStats: Array<{
    name: string;
    type: 'numeric' | 'categorical';
    missing: number;
    unique: number;
    mean?: number;
    median?: number;
    std?: number;
    min?: number;
    max?: number;
  }>;
  correlationMatrix: {
    columns: string[];
    values: number[][];
  };
}

export function parseCsvText(csvText: string): ParsedDataset {
  const lines = csvText
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    throw new Error('CSV must include a header row and at least one data row.');
  }

  const splitCsvLine = (line: string): string[] => {
    const out: string[] = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"' && line[i - 1] !== '\\') {
        inQuotes = !inQuotes;
      } else if (ch === ',' && !inQuotes) {
        out.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    out.push(cur.trim());
    return out;
  };

  const headers = splitCsvLine(lines[0]).map((h) => h.replace(/^"|"$/g, ''));
  const rawRows = lines.slice(1, 2001).map((line) => {
    const vals = splitCsvLine(line);
    const obj: Record<string, string | number | null> = {};
    headers.forEach((h, idx) => {
      const raw = (vals[idx] ?? '').replace(/^"|"$/g, '');
      if (raw === '' || raw.toLowerCase() === 'null' || raw.toLowerCase() === 'na' || raw.toLowerCase() === 'nan') {
        obj[h] = null;
      } else {
        const num = Number(raw);
        obj[h] = Number.isFinite(num) ? num : raw;
      }
    });
    return obj;
  });

  const columnStats = headers.map((col) => {
    const vals = rawRows.map((r) => r[col]);
    const nonNull = vals.filter((v): v is string | number => v !== null);
    const missing = vals.length - nonNull.length;
    const unique = new Set(nonNull.map(String)).size;
    const numericVals = nonNull.filter((v): v is number => typeof v === 'number');
    const isNumeric = nonNull.length > 0 && numericVals.length >= nonNull.length * 0.8;

    if (isNumeric && numericVals.length > 0) {
      const sorted = [...numericVals].sort((a, b) => a - b);
      const mean = numericVals.reduce((a, b) => a + b, 0) / numericVals.length;
      const mid = Math.floor(sorted.length / 2);
      const median = sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
      const variance =
        numericVals.reduce((acc, v) => acc + (v - mean) ** 2, 0) / Math.max(1, numericVals.length);
      return {
        name: col,
        type: 'numeric' as const,
        missing,
        unique,
        mean: Number(mean.toFixed(4)),
        median: Number(median.toFixed(4)),
        std: Number(Math.sqrt(variance).toFixed(4)),
        min: sorted[0],
        max: sorted[sorted.length - 1],
      };
    }

    return {
      name: col,
      type: 'categorical' as const,
      missing,
      unique,
    };
  });

  const numericCols = columnStats.filter((c) => c.type === 'numeric').map((c) => c.name).slice(0, 10);
  const corrValues: number[][] = numericCols.map((c1) =>
    numericCols.map((c2) => {
      if (c1 === c2) return 1;
      const pairs = rawRows
        .map((r) => [r[c1], r[c2]])
        .filter((p): p is [number, number] => typeof p[0] === 'number' && typeof p[1] === 'number');
      if (pairs.length < 2) return 0;
      const mean1 = pairs.reduce((s, p) => s + p[0], 0) / pairs.length;
      const mean2 = pairs.reduce((s, p) => s + p[1], 0) / pairs.length;
      let num = 0;
      let d1 = 0;
      let d2 = 0;
      for (const [x, y] of pairs) {
        num += (x - mean1) * (y - mean2);
        d1 += (x - mean1) ** 2;
        d2 += (y - mean2) ** 2;
      }
      const denom = Math.sqrt(d1 * d2);
      return denom === 0 ? 0 : Number((num / denom).toFixed(3));
    })
  );

  return {
    headers,
    rows: rawRows,
    rowCount: rawRows.length,
    columnStats,
    correlationMatrix: { columns: numericCols, values: corrValues },
  };
}

export interface TrainMLInput {
  csvText: string;
  algorithm:
    | 'linear_regression'
    | 'logistic_regression'
    | 'knn'
    | 'naive_bayes'
    | 'decision_tree'
    | 'kmeans'
    | 'pca';
  features: string[];
  target?: string;
  testSize: number;
  kValue?: number;
  learningRate?: number;
  epochs?: number;
  imputeStrategy?: 'drop' | 'mean';
}

export interface TrainMLResult {
  algorithm: string;
  taskType: 'regression' | 'classification' | 'clustering' | 'dimensionality_reduction';
  trainSamples: number;
  testSamples: number;
  metrics: Record<string, number | string>;
  featureImportance: Array<{ feature: string; importance: number }>;
  confusionMatrix?: { labels: string[]; matrix: number[][] };
  rocCurve?: Array<{ fpr: number; tpr: number }>;
  predictionsSample: Array<{ actual: string | number; predicted: string | number }>;
  clusterSummary?: Array<{ cluster: number; count: number; centroid: Record<string, number> }>;
  pythonExportScript: string;
  serializedModel: Record<string, unknown>;
}

function standardize(matrix: number[][]): { norm: number[][]; means: number[]; stds: number[] } {
  const cols = matrix[0]?.length ?? 0;
  const means = new Array(cols).fill(0);
  const stds = new Array(cols).fill(1);
  for (let j = 0; j < cols; j++) {
    const col = matrix.map((r) => r[j]);
    const mean = col.reduce((a, b) => a + b, 0) / col.length;
    const std = Math.sqrt(col.reduce((s, v) => s + (v - mean) ** 2, 0) / Math.max(1, col.length)) || 1;
    means[j] = mean;
    stds[j] = std;
  }
  const norm = matrix.map((row) => row.map((v, j) => (v - means[j]) / stds[j]));
  return { norm, means, stds };
}

export function trainRealMLModel(input: TrainMLInput): TrainMLResult {
  const parsed = parseCsvText(input.csvText);
  if (input.features.length === 0) {
    throw new Error('Select at least one numeric feature column.');
  }

  // Clean & impute
  const featureMeans: Record<string, number> = {};
  for (const f of input.features) {
    const stat = parsed.columnStats.find((c) => c.name === f);
    featureMeans[f] = stat?.mean ?? 0;
  }

  const cleanRows = parsed.rows
    .map((r) => {
      const copy = { ...r };
      for (const f of input.features) {
        if (typeof copy[f] !== 'number') {
          if (input.imputeStrategy === 'mean') {
            copy[f] = featureMeans[f];
          } else {
            return null;
          }
        }
      }
      if (input.target && (copy[input.target] === null || copy[input.target] === undefined)) {
        return null;
      }
      return copy;
    })
    .filter((r): r is Record<string, string | number | null> => r !== null);

  if (cleanRows.length < 6) {
    throw new Error('At least 6 valid rows are required after cleaning to train and evaluate.');
  }

  // Deterministic seeded shuffle
  const shuffled = [...cleanRows];
  let seed = 42;
  for (let i = shuffled.length - 1; i > 0; i--) {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    const j = seed % (i + 1);
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  const splitIdx = Math.max(2, Math.min(shuffled.length - 2, Math.floor(shuffled.length * (1 - input.testSize))));
  const trainRows = shuffled.slice(0, splitIdx);
  const testRows = shuffled.slice(splitIdx);

  const XTrainRaw = trainRows.map((r) => input.features.map((f) => Number(r[f])));
  const XTestRaw = testRows.map((r) => input.features.map((f) => Number(r[f])));
  const { norm: XTrain, means, stds } = standardize(XTrainRaw);
  const XTest = XTestRaw.map((row) => row.map((v, j) => (v - means[j]) / stds[j]));

  const pythonScript = generatePythonScript(input);

  // Clustering: K-Means
  if (input.algorithm === 'kmeans') {
    const k = Math.max(2, Math.min(8, input.kValue ?? 3));
    let centroids = XTrain.slice(0, k).map((c) => [...c]);
    let assignments = new Array(XTrain.length).fill(0);

    for (let iter = 0; iter < 30; iter++) {
      assignments = XTrain.map((pt) => {
        let best = 0;
        let bestDist = Infinity;
        for (let c = 0; c < k; c++) {
          const dist = pt.reduce((s, v, j) => s + (v - centroids[c][j]) ** 2, 0);
          if (dist < bestDist) {
            bestDist = dist;
            best = c;
          }
        }
        return best;
      });
      for (let c = 0; c < k; c++) {
        const members = XTrain.filter((_, idx) => assignments[idx] === c);
        if (members.length > 0) {
          centroids[c] = input.features.map((_, j) => members.reduce((s, m) => s + m[j], 0) / members.length);
        }
      }
    }

    const inertia = XTrain.reduce(
      (sum, pt, idx) => sum + pt.reduce((s, v, j) => s + (v - centroids[assignments[idx]][j]) ** 2, 0),
      0
    );

    const clusterSummary = centroids.map((c, idx) => {
      const centroidObj: Record<string, number> = {};
      input.features.forEach((f, j) => {
        centroidObj[f] = Number((c[j] * stds[j] + means[j]).toFixed(3));
      });
      return {
        cluster: idx,
        count: assignments.filter((a) => a === idx).length,
        centroid: centroidObj,
      };
    });

    return {
      algorithm: 'K-Means Clustering',
      taskType: 'clustering',
      trainSamples: XTrain.length,
      testSamples: XTest.length,
      metrics: {
        clusters: k,
        inertia: Number(inertia.toFixed(4)),
        iterations: 30,
      },
      featureImportance: input.features.map((f, j) => ({
        feature: f,
        importance: Number(
          Math.sqrt(centroids.reduce((s, c) => s + c[j] ** 2, 0) / k).toFixed(3)
        ),
      })),
      clusterSummary,
      predictionsSample: trainRows.slice(0, 12).map((_, idx) => ({
        actual: `Sample #${idx + 1}`,
        predicted: `Cluster ${assignments[idx]}`,
      })),
      pythonExportScript: pythonScript,
      serializedModel: { algorithm: 'kmeans', k, means, stds, centroids },
    };
  }

  // Dimensionality Reduction: PCA (1st & 2nd principal variance ratios via power iteration)
  if (input.algorithm === 'pca') {
    const d = input.features.length;
    const cov: number[][] = Array.from({ length: d }, () => new Array(d).fill(0));
    for (const row of XTrain) {
      for (let i = 0; i < d; i++) {
        for (let j = 0; j < d; j++) {
          cov[i][j] += row[i] * row[j];
        }
      }
    }
    for (let i = 0; i < d; i++) {
      for (let j = 0; j < d; j++) {
        cov[i][j] /= Math.max(1, XTrain.length - 1);
      }
    }

    let v = new Array(d).fill(1 / Math.sqrt(d));
    for (let iter = 0; iter < 40; iter++) {
      const next = cov.map((row) => row.reduce((s, c, j) => s + c * v[j], 0));
      const norm = Math.sqrt(next.reduce((s, x) => s + x * x, 0)) || 1;
      v = next.map((x) => x / norm);
    }
    const pc1Var = v.reduce(
      (s, vi, i) => s + vi * cov[i].reduce((inner, c, j) => inner + c * v[j], 0),
      0
    );
    const totalVar = cov.reduce((s, row, i) => s + row[i], 0) || 1;
    const explainedRatio = Math.min(1, Math.max(0, pc1Var / totalVar));

    return {
      algorithm: 'Principal Component Analysis (PCA)',
      taskType: 'dimensionality_reduction',
      trainSamples: XTrain.length,
      testSamples: XTest.length,
      metrics: {
        pc1_explained_variance: Number((explainedRatio * 100).toFixed(2)),
        total_features: d,
        components: Math.min(2, d),
      },
      featureImportance: input.features.map((f, idx) => ({
        feature: f,
        importance: Number(Math.abs(v[idx]).toFixed(4)),
      })),
      predictionsSample: XTest.slice(0, 10).map((row, idx) => ({
        actual: `Row #${idx + 1}`,
        predicted: Number(row.reduce((s, val, j) => s + val * v[j], 0).toFixed(4)),
      })),
      pythonExportScript: pythonScript,
      serializedModel: { algorithm: 'pca', pc1Vector: v, means, stds },
    };
  }

  if (!input.target) {
    throw new Error('Select a target column for supervised training.');
  }

  // Supervised Regression
  if (input.algorithm === 'linear_regression') {
    const yTrain = trainRows.map((r) => Number(r[input.target!]));
    const yTest = testRows.map((r) => Number(r[input.target!]));
    if (yTrain.some(Number.isNaN) || yTest.some(Number.isNaN)) {
      throw new Error('Linear Regression requires a numeric target column.');
    }

    const d = input.features.length;
    const weights = new Array(d).fill(0);
    let bias = 0;
    const lr = input.learningRate ?? 0.05;
    const epochs = Math.min(500, input.epochs ?? 250);

    for (let ep = 0; ep < epochs; ep++) {
      const gradW = new Array(d).fill(0);
      let gradB = 0;
      for (let i = 0; i < XTrain.length; i++) {
        const pred = XTrain[i].reduce((s, x, j) => s + x * weights[j], bias);
        const err = pred - yTrain[i];
        gradB += err;
        for (let j = 0; j < d; j++) gradW[j] += err * XTrain[i][j];
      }
      bias -= (lr * gradB) / XTrain.length;
      for (let j = 0; j < d; j++) {
        weights[j] -= (lr * gradW[j]) / XTrain.length;
      }
    }

    const preds = XTest.map((x) => x.reduce((s, v, j) => s + v * weights[j], bias));
    const mse = preds.reduce((s, p, i) => s + (p - yTest[i]) ** 2, 0) / preds.length;
    const rmse = Math.sqrt(mse);
    const mae = preds.reduce((s, p, i) => s + Math.abs(p - yTest[i]), 0) / preds.length;
    const yMean = yTest.reduce((a, b) => a + b, 0) / yTest.length;
    const ssTot = yTest.reduce((s, y) => s + (y - yMean) ** 2, 0) || 1;
    const ssRes = preds.reduce((s, p, i) => s + (yTest[i] - p) ** 2, 0);
    const r2 = 1 - ssRes / ssTot;

    const absSum = weights.reduce((s, w) => s + Math.abs(w), 0) || 1;

    return {
      algorithm: 'Linear Regression (Gradient Descent)',
      taskType: 'regression',
      trainSamples: XTrain.length,
      testSamples: XTest.length,
      metrics: {
        r2_score: Number(r2.toFixed(4)),
        rmse: Number(rmse.toFixed(4)),
        mae: Number(mae.toFixed(4)),
        mse: Number(mse.toFixed(4)),
      },
      featureImportance: input.features.map((f, j) => ({
        feature: f,
        importance: Number((Math.abs(weights[j]) / absSum).toFixed(4)),
      })),
      predictionsSample: preds.slice(0, 12).map((p, i) => ({
        actual: Number(yTest[i].toFixed(3)),
        predicted: Number(p.toFixed(3)),
      })),
      pythonExportScript: pythonScript,
      serializedModel: { algorithm: 'linear_regression', weights, bias, means, stds },
    };
  }

  // Supervised Classification (Logistic Regression, KNN, Naive Bayes, Decision Tree)
  const rawLabels = Array.from(new Set(cleanRows.map((r) => String(r[input.target!]))));
  if (rawLabels.length < 2) {
    throw new Error('Classification target must contain at least 2 distinct classes.');
  }

  const yTrainIdx = trainRows.map((r) => rawLabels.indexOf(String(r[input.target!])));
  const yTestIdx = testRows.map((r) => rawLabels.indexOf(String(r[input.target!])));
  let yPredIdx: number[] = [];
  let probPositive: number[] = [];
  let importanceArr = input.features.map(() => 1 / input.features.length);
  let serializedParams: Record<string, unknown> = {};

  if (input.algorithm === 'knn') {
    const k = Math.max(1, Math.min(15, input.kValue ?? 5));
    yPredIdx = XTest.map((pt) => {
      const dists = XTrain.map((tr, i) => ({
        label: yTrainIdx[i],
        dist: Math.sqrt(pt.reduce((s, v, j) => s + (v - tr[j]) ** 2, 0)),
      })).sort((a, b) => a.dist - b.dist);
      const topK = dists.slice(0, k);
      const counts = new Array(rawLabels.length).fill(0);
      topK.forEach((n) => counts[n.label]++);
      probPositive.push(counts[1 % rawLabels.length] / k);
      return counts.indexOf(Math.max(...counts));
    });
    serializedParams = { k, trainSamples: XTrain.length };
  } else if (input.algorithm === 'naive_bayes') {
    // Gaussian Naive Bayes
    const classStats = rawLabels.map((_, cIdx) => {
      const members = XTrain.filter((_, i) => yTrainIdx[i] === cIdx);
      const prior = Math.max(1e-6, members.length / XTrain.length);
      const cMeans = input.features.map((_, j) =>
        members.length ? members.reduce((s, m) => s + m[j], 0) / members.length : 0
      );
      const cVars = input.features.map((_, j) =>
        members.length
          ? Math.max(1e-4, members.reduce((s, m) => s + (m[j] - cMeans[j]) ** 2, 0) / members.length)
          : 1
      );
      return { prior, cMeans, cVars };
    });

    yPredIdx = XTest.map((pt) => {
      const logProbs = classStats.map((st) => {
        let lp = Math.log(st.prior);
        for (let j = 0; j < pt.length; j++) {
          lp += -0.5 * Math.log(2 * Math.PI * st.cVars[j]) - ((pt[j] - st.cMeans[j]) ** 2) / (2 * st.cVars[j]);
        }
        return lp;
      });
      const maxLp = Math.max(...logProbs);
      const exps = logProbs.map((lp) => Math.exp(lp - maxLp));
      const sumExp = exps.reduce((a, b) => a + b, 0);
      probPositive.push(exps[1 % rawLabels.length] / sumExp);
      return logProbs.indexOf(maxLp);
    });
    serializedParams = { classStats };
  } else if (input.algorithm === 'decision_tree') {
    // Gini-based depth-2 decision tree
    const gini = (indices: number[]) => {
      if (indices.length === 0) return 0;
      const counts = new Array(rawLabels.length).fill(0);
      indices.forEach((i) => counts[yTrainIdx[i]]++);
      return 1 - counts.reduce((s, c) => s + (c / indices.length) ** 2, 0);
    };

    const majority = (indices: number[]) => {
      const counts = new Array(rawLabels.length).fill(0);
      indices.forEach((i) => counts[yTrainIdx[i]]++);
      return { label: counts.indexOf(Math.max(...counts)), prob1: counts[1 % rawLabels.length] / Math.max(1, indices.length) };
    };

    const findBestSplit = (indices: number[]) => {
      let bestGain = -1;
      let bestFeature = 0;
      let bestThresh = 0;
      const baseGini = gini(indices);
      for (let f = 0; f < input.features.length; f++) {
        const vals = Array.from(new Set(indices.map((i) => XTrain[i][f]))).sort((a, b) => a - b);
        for (let t = 0; t < vals.length - 1; t++) {
          const thresh = (vals[t] + vals[t + 1]) / 2;
          const left = indices.filter((i) => XTrain[i][f] <= thresh);
          const right = indices.filter((i) => XTrain[i][f] > thresh);
          const weighted = (left.length / indices.length) * gini(left) + (right.length / indices.length) * gini(right);
          const gain = baseGini - weighted;
          if (gain > bestGain) {
            bestGain = gain;
            bestFeature = f;
            bestThresh = thresh;
          }
        }
      }
      return { bestGain, bestFeature, bestThresh };
    };

    const allIdx = XTrain.map((_, i) => i);
    const root = findBestSplit(allIdx);
    const leftIdx = allIdx.filter((i) => XTrain[i][root.bestFeature] <= root.bestThresh);
    const rightIdx = allIdx.filter((i) => XTrain[i][root.bestFeature] > root.bestThresh);
    const leftSplit = leftIdx.length > 3 ? findBestSplit(leftIdx) : null;
    const rightSplit = rightIdx.length > 3 ? findBestSplit(rightIdx) : null;

    importanceArr = input.features.map((_, f) => {
      let score = f === root.bestFeature ? Math.max(0.1, root.bestGain) : 0.05;
      if (leftSplit && f === leftSplit.bestFeature) score += Math.max(0.05, leftSplit.bestGain * 0.5);
      if (rightSplit && f === rightSplit.bestFeature) score += Math.max(0.05, rightSplit.bestGain * 0.5);
      return score;
    });
    const impSum = importanceArr.reduce((a, b) => a + b, 0) || 1;
    importanceArr = importanceArr.map((v) => v / impSum);

    yPredIdx = XTest.map((pt) => {
      const goLeft = pt[root.bestFeature] <= root.bestThresh;
      if (goLeft) {
        if (leftSplit && leftSplit.bestGain > 0) {
          const sub =
            pt[leftSplit.bestFeature] <= leftSplit.bestThresh
              ? leftIdx.filter((i) => XTrain[i][leftSplit.bestFeature] <= leftSplit.bestThresh)
              : leftIdx.filter((i) => XTrain[i][leftSplit.bestFeature] > leftSplit.bestThresh);
          const res = majority(sub.length ? sub : leftIdx);
          probPositive.push(res.prob1);
          return res.label;
        }
        const res = majority(leftIdx);
        probPositive.push(res.prob1);
        return res.label;
      } else {
        if (rightSplit && rightSplit.bestGain > 0) {
          const sub =
            pt[rightSplit.bestFeature] <= rightSplit.bestThresh
              ? rightIdx.filter((i) => XTrain[i][rightSplit.bestFeature] <= rightSplit.bestThresh)
              : rightIdx.filter((i) => XTrain[i][rightSplit.bestFeature] > rightSplit.bestThresh);
          const res = majority(sub.length ? sub : rightIdx);
          probPositive.push(res.prob1);
          return res.label;
        }
        const res = majority(rightIdx);
        probPositive.push(res.prob1);
        return res.label;
      }
    });
    serializedParams = { root, leftSplit, rightSplit };
  } else {
    // Logistic Regression (One-vs-Rest for multiclass or binary sigmoid)
    const d = input.features.length;
    const lr = input.learningRate ?? 0.1;
    const epochs = Math.min(400, input.epochs ?? 200);
    const classWeights = rawLabels.map((_, cIdx) => {
      const w = new Array(d).fill(0);
      let b = 0;
      const yBin = yTrainIdx.map((y) => (y === cIdx ? 1 : 0));
      for (let ep = 0; ep < epochs; ep++) {
        const gW = new Array(d).fill(0);
        let gB = 0;
        for (let i = 0; i < XTrain.length; i++) {
          const z = XTrain[i].reduce((s, x, j) => s + x * w[j], b);
          const p = 1 / (1 + Math.exp(-Math.max(-20, Math.min(20, z))));
          const err = p - yBin[i];
          gB += err;
          for (let j = 0; j < d; j++) gW[j] += err * XTrain[i][j];
        }
        b -= (lr * gB) / XTrain.length;
        for (let j = 0; j < d; j++) w[j] -= (lr * gW[j]) / XTrain.length;
      }
      return { w, b };
    });

    yPredIdx = XTest.map((pt) => {
      const probs = classWeights.map(({ w, b }) => {
        const z = pt.reduce((s, x, j) => s + x * w[j], b);
        return 1 / (1 + Math.exp(-Math.max(-20, Math.min(20, z))));
      });
      probPositive.push(probs[1 % rawLabels.length]);
      return probs.indexOf(Math.max(...probs));
    });

    const wMag = input.features.map((_, j) =>
      classWeights.reduce((s, cw) => s + Math.abs(cw.w[j]), 0)
    );
    const sumW = wMag.reduce((a, b) => a + b, 0) || 1;
    importanceArr = wMag.map((v) => v / sumW);
    serializedParams = { classWeights };
  }

  // Confusion Matrix & Metrics
  const numClasses = rawLabels.length;
  const matrix: number[][] = Array.from({ length: numClasses }, () => new Array(numClasses).fill(0));
  let correct = 0;
  for (let i = 0; i < yTestIdx.length; i++) {
    matrix[yTestIdx[i]][yPredIdx[i]]++;
    if (yTestIdx[i] === yPredIdx[i]) correct++;
  }
  const accuracy = correct / yTestIdx.length;

  // Macro Precision / Recall / F1
  let sumPrec = 0;
  let sumRec = 0;
  for (let c = 0; c < numClasses; c++) {
    const tp = matrix[c][c];
    const fp = matrix.reduce((s, row, r) => (r !== c ? s + row[c] : s), 0);
    const fn = matrix[c].reduce((s, val, col) => (col !== c ? s + val : s), 0);
    sumPrec += tp + fp > 0 ? tp / (tp + fp) : 0;
    sumRec += tp + fn > 0 ? tp / (tp + fn) : 0;
  }
  const precision = sumPrec / numClasses;
  const recall = sumRec / numClasses;
  const f1 = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;

  // ROC Curve points (for class 1 vs rest)
  const rocCurve: Array<{ fpr: number; tpr: number }> = [];
  const thresholds = [1.0, 0.85, 0.7, 0.55, 0.5, 0.4, 0.25, 0.1, 0.0];
  const posIdx = 1 % numClasses;
  for (const th of thresholds) {
    let tp = 0;
    let fp = 0;
    let tn = 0;
    let fn = 0;
    for (let i = 0; i < yTestIdx.length; i++) {
      const actualPos = yTestIdx[i] === posIdx;
      const predPos = (probPositive[i] ?? 0) >= th;
      if (actualPos && predPos) tp++;
      else if (!actualPos && predPos) fp++;
      else if (!actualPos && !predPos) tn++;
      else fn++;
    }
    rocCurve.push({
      fpr: Number((fp + tn > 0 ? fp / (fp + tn) : 0).toFixed(3)),
      tpr: Number((tp + fn > 0 ? tp / (tp + fn) : 0).toFixed(3)),
    });
  }

  return {
    algorithm: input.algorithm.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
    taskType: 'classification',
    trainSamples: XTrain.length,
    testSamples: XTest.length,
    metrics: {
      accuracy: Number((accuracy * 100).toFixed(2)),
      precision: Number((precision * 100).toFixed(2)),
      recall: Number((recall * 100).toFixed(2)),
      f1_score: Number((f1 * 100).toFixed(2)),
    },
    featureImportance: input.features.map((f, j) => ({
      feature: f,
      importance: Number(importanceArr[j].toFixed(4)),
    })),
    confusionMatrix: { labels: rawLabels, matrix },
    rocCurve,
    predictionsSample: yPredIdx.slice(0, 12).map((p, i) => ({
      actual: rawLabels[yTestIdx[i]],
      predicted: rawLabels[p],
    })),
    pythonExportScript: pythonScript,
    serializedModel: { algorithm: input.algorithm, labels: rawLabels, means, stds, params: serializedParams },
  };
}

function generatePythonScript(input: TrainMLInput): string {
  const algoImports: Record<string, string> = {
    linear_regression: 'from sklearn.linear_model import LinearRegression\nmodel = LinearRegression()',
    logistic_regression: 'from sklearn.linear_model import LogisticRegression\nmodel = LogisticRegression(max_iter=500)',
    knn: `from sklearn.neighbors import KNeighborsClassifier\nmodel = KNeighborsClassifier(n_neighbors=${input.kValue ?? 5})`,
    naive_bayes: 'from sklearn.naive_bayes import GaussianNB\nmodel = GaussianNB()',
    decision_tree: 'from sklearn.tree import DecisionTreeClassifier\nmodel = DecisionTreeClassifier(max_depth=4, random_state=42)',
    kmeans: `from sklearn.cluster import KMeans\nmodel = KMeans(n_clusters=${input.kValue ?? 3}, random_state=42)`,
    pca: 'from sklearn.decomposition import PCA\nmodel = PCA(n_components=2)',
  };

  const featuresList = JSON.stringify(input.features);
  return `import pandas as pd
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler
import joblib

df = pd.read_csv("dataset.csv")
features = ${featuresList}
X = df[features].fillna(df[features].mean())
scaler = StandardScaler()
X_scaled = scaler.fit_transform(X)

${
  input.target
    ? `y = df["${input.target}"]
X_train, X_test, y_train, y_test = train_test_split(X_scaled, y, test_size=${input.testSize}, random_state=42)
${algoImports[input.algorithm]}
model.fit(X_train, y_train)
print("Score:", model.score(X_test, y_test))`
    : `${algoImports[input.algorithm]}
result = model.fit_predict(X_scaled) if hasattr(model, "fit_predict") else model.fit_transform(X_scaled)
print(result[:10])`
}

joblib.dump({"model": model, "scaler": scaler}, "katta_model.joblib")
`;
}
