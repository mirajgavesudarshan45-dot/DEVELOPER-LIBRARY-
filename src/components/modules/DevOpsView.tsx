import { useState } from 'react';
import { Check, Copy, Folder, FileText, GitBranch, Search, Terminal } from 'lucide-react';

type DevOpsTab = 'generators' | 'linux' | 'github' | 'checklist';

export function DevOpsView() {
  const [tab, setTab] = useState<DevOpsTab>('generators');
  const [stack, setStack] = useState<'node' | 'python' | 'go'>('node');
  const [appPort, setAppPort] = useState(3000);
  const [domainName, setDomainName] = useState('api.developerskatta.dev');
  const [copiedKey, setCopiedKey] = useState('');

  // Linux Terminal Learning Lab state
  const [cwd, setCwd] = useState('/home/katta/workspace');
  const [cmdInput, setCmdInput] = useState('');
  const [fsFiles, setFsFiles] = useState<Record<string, string>>({
    '/home/katta/workspace/Dockerfile': 'FROM node:22-alpine\nUSER node\nEXPOSE 3000',
    '/home/katta/workspace/README.md': 'Devlopers Library Linux Sandbox',
    '/home/katta/workspace/deploy.sh': '#!/bin/bash\necho "Ready to ship"',
  });
  const [terminalLines, setTerminalLines] = useState<string[]>([
    'Devlopers Library Virtual Linux Shell (sandboxed simulation)',
    'Type "help" for available commands (ls, pwd, cat, touch, grep, uname, whoami, clear).',
  ]);

  // GitHub Repository Explorer state
  const [repoSlug, setRepoSlug] = useState('expressjs/express');
  const [repoData, setRepoData] = useState<{
    meta: { full_name: string; description: string; stargazers_count: number; forks_count: number; language: string; default_branch: string; html_url: string };
    contents: Array<{ name: string; type: string; size: number }>;
  } | null>(null);
  const [repoError, setRepoError] = useState('');
  const [repoLoading, setRepoLoading] = useState(false);

  const [checklist, setChecklist] = useState<Record<string, boolean>>({
    secretsServerOnly: true,
    nonRootDocker: true,
    rateLimiting: true,
    healthProbe: false,
    automatedBackups: false,
    tlsEnabled: true,
  });

  const copyText = (key: string, value: string) => {
    navigator.clipboard.writeText(value);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(''), 2000);
  };

  const dockerfile =
    stack === 'node'
      ? `FROM node:22-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
RUN npm run build

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /app ./
USER node
EXPOSE ${appPort}
CMD ["npm", "start"]`
      : stack === 'python'
      ? `FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
RUN useradd -m appuser && chown -R appuser /app
USER appuser
EXPOSE ${appPort}
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "${appPort}"]`
      : `FROM golang:1.23-alpine AS builder
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN CGO_ENABLED=0 go build -o /out/server .

FROM alpine:3.20
RUN adduser -D appuser
USER appuser
COPY --from=builder /out/server /server
EXPOSE ${appPort}
ENTRYPOINT ["/server"]`;

  const k8sYaml = `apiVersion: apps/v1
kind: Deployment
metadata:
  name: katta-${stack}-service
spec:
  replicas: 2
  selector:
    matchLabels:
      app: katta-${stack}
  template:
    metadata:
      labels:
        app: katta-${stack}
    spec:
      containers:
        - name: app
          image: ghcr.io/org/katta-${stack}:latest
          ports:
            - containerPort: ${appPort}
          resources:
            limits:
              cpu: "500m"
              memory: "512Mi"
---
apiVersion: v1
kind: Service
metadata:
  name: katta-${stack}-svc
spec:
  selector:
    app: katta-${stack}
  ports:
    - port: 80
      targetPort: ${appPort}`;

  const ghActionsYaml = `name: CI Build & Test
on:
  push:
    branches: [main]
  pull_request:
    branches: [main]
jobs:
  verify:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
      - run: npm ci
      - run: npm run lint
      - run: npm test
      - run: npm run build`;

  const nginxConf = `server {
    listen 443 ssl http2;
    server_name ${domainName};

    add_header X-Content-Type-Options nosniff;
    add_header Referrer-Policy strict-origin-when-cross-origin;

    location / {
        proxy_pass http://127.0.0.1:${appPort};
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}`;

  const runVirtualLinuxCmd = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return;
    const parts = trimmed.split(/\s+/);
    const cmd = parts[0];
    const arg = parts[1];
    const out: string[] = [`$ ${trimmed}`];

    if (cmd === 'clear') {
      setTerminalLines([]);
      return;
    } else if (cmd === 'help') {
      out.push('Available: ls, pwd, cat <file>, touch <file>, grep <term> <file>, whoami, uname, clear');
    } else if (cmd === 'pwd') {
      out.push(cwd);
    } else if (cmd === 'whoami') {
      out.push('katta-engineer');
    } else if (cmd === 'uname') {
      out.push('Linux katta-sandbox 6.8.0 x86_64 GNU/Linux');
    } else if (cmd === 'ls') {
      const entries = Object.keys(fsFiles)
        .filter((k) => k.startsWith(cwd + '/'))
        .map((k) => k.slice(cwd.length + 1));
      out.push(entries.join('  ') || '(empty)');
    } else if (cmd === 'cat' && arg) {
      const target = `${cwd}/${arg}`;
      out.push(fsFiles[target] ?? `cat: ${arg}: No such file`);
    } else if (cmd === 'touch' && arg) {
      const target = `${cwd}/${arg}`;
      setFsFiles((prev) => ({ ...prev, [target]: prev[target] ?? '' }));
      out.push(`Created ${arg}`);
    } else if (cmd === 'grep' && arg && parts[2]) {
      const content = fsFiles[`${cwd}/${parts[2]}`];
      if (!content) out.push(`grep: ${parts[2]}: No such file`);
      else {
        const matches = content.split('\n').filter((l) => l.includes(arg));
        out.push(matches.join('\n') || '(no matches)');
      }
    } else {
      out.push(`${cmd}: command not supported in learning shell. Type "help".`);
    }

    setTerminalLines((prev) => [...prev, ...out]);
    setCmdInput('');
  };

  const handleFetchGithub = async () => {
    setRepoLoading(true);
    setRepoError('');
    try {
      const res = await fetch(`/api/devops/github-repo?repo=${encodeURIComponent(repoSlug)}`);
      const data = await res.json();
      if (!res.ok) {
        setRepoError(data.error || 'Repository lookup failed');
        setRepoData(null);
      } else {
        setRepoData(data);
      }
    } catch (err) {
      setRepoError(err instanceof Error ? err.message : 'Network error');
    } finally {
      setRepoLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827]">
        <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#0B0F19] overflow-x-auto">
          {(
            [
              { id: 'generators', label: 'Docker, K8s, CI/CD & Nginx' },
              { id: 'linux', label: 'Linux Learning Shell' },
              { id: 'github', label: 'GitHub Repo Explorer' },
              { id: 'checklist', label: 'Deployment Checklist' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
                tab === t.id ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm' : 'text-slate-500'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'generators' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-4 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] text-xs">
            <label className="flex items-center gap-2">
              <span className="text-slate-400">Runtime:</span>
              <select
                value={stack}
                onChange={(e) => setStack(e.target.value as typeof stack)}
                className="px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19]"
              >
                <option value="node">Node.js 22</option>
                <option value="python">Python FastAPI</option>
                <option value="go">Go Binary</option>
              </select>
            </label>
            <label className="flex items-center gap-2">
              <span className="text-slate-400">Port:</span>
              <input
                type="number"
                value={appPort}
                onChange={(e) => setAppPort(Number(e.target.value) || 3000)}
                className="w-24 px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19] font-mono"
              />
            </label>
            <label className="flex items-center gap-2">
              <span className="text-slate-400">Nginx Domain:</span>
              <input
                type="text"
                value={domainName}
                onChange={(e) => setDomainName(e.target.value)}
                className="w-52 px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19] font-mono"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {[
              { key: 'dockerfile', title: 'Multi-Stage Dockerfile', content: dockerfile },
              { key: 'k8s', title: 'Kubernetes Deployment & Service', content: k8sYaml },
              { key: 'gha', title: 'GitHub Actions CI/CD', content: ghActionsYaml },
              { key: 'nginx', title: 'Nginx Reverse Proxy', content: nginxConf },
            ].map((block) => (
              <div key={block.key} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
                <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D1320]">
                  <span className="text-xs font-semibold">{block.title}</span>
                  <button
                    type="button"
                    onClick={() => copyText(block.key, block.content)}
                    className="inline-flex items-center gap-1 text-xs text-violet-400 hover:text-violet-300"
                  >
                    {copiedKey === block.key ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedKey === block.key ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <pre className="p-4 bg-slate-950 text-slate-200 font-mono text-xs overflow-x-auto max-h-64">
                  {block.content}
                </pre>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'linux' && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-950 p-4 font-mono text-xs space-y-3">
          <div className="flex items-center gap-2 text-slate-400">
            <Terminal className="w-4 h-4 text-emerald-400" />
            <span>Interactive Linux Terminal Learning Lab ({cwd})</span>
          </div>
          <div className="h-72 overflow-y-auto space-y-1 text-slate-200">
            {terminalLines.map((line, i) => (
              <div key={i} className={line.startsWith('$') ? 'text-violet-300' : 'text-slate-300'}>
                {line}
              </div>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runVirtualLinuxCmd(cmdInput);
            }}
            className="flex items-center gap-2 pt-2 border-t border-slate-800"
          >
            <span className="text-emerald-400">$</span>
            <input
              type="text"
              value={cmdInput}
              onChange={(e) => setCmdInput(e.target.value)}
              placeholder="Try: ls, cat Dockerfile, touch notes.txt, grep node Dockerfile"
              className="flex-1 bg-transparent text-slate-100 focus:outline-none"
            />
          </form>
        </div>
      )}

      {tab === 'github' && (
        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] space-y-4">
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <GitBranch className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={repoSlug}
                onChange={(e) => setRepoSlug(e.target.value)}
                placeholder="owner/repo (e.g. vercel/next.js)"
                className="w-full pl-9 pr-3 py-2 text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19]"
              />
            </div>
            <button
              type="button"
              onClick={handleFetchGithub}
              disabled={repoLoading}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-violet-600 hover:bg-violet-500 text-white"
            >
              <Search className="w-4 h-4" />
              {repoLoading ? 'Fetching...' : 'Inspect Public Repo'}
            </button>
          </div>

          {repoError && <div className="text-xs text-rose-400">{repoError}</div>}

          {repoData && (
            <div className="space-y-4 pt-2">
              <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
                <div>
                  <h3 className="text-base font-semibold">{repoData.meta.full_name}</h3>
                  <p className="text-xs text-slate-400 mt-0.5">{repoData.meta.description}</p>
                </div>
                <div className="text-xs font-mono tabular-nums text-slate-400">
                  {repoData.meta.language} · {repoData.meta.stargazers_count.toLocaleString()} stars · {repoData.meta.forks_count.toLocaleString()} forks
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {repoData.contents.map((item) => (
                  <div
                    key={item.name}
                    className="flex items-center justify-between px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 text-xs font-mono"
                  >
                    <span className="flex items-center gap-2 truncate">
                      {item.type === 'dir' ? <Folder className="w-3.5 h-3.5 text-blue-400" /> : <FileText className="w-3.5 h-3.5 text-slate-400" />}
                      {item.name}
                    </span>
                    <span className="text-slate-500">{item.type === 'dir' ? 'dir' : `${item.size}B`}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'checklist' && (
        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] space-y-3">
          <h3 className="text-sm font-semibold">Production Readiness Checklist</h3>
          {[
            { key: 'secretsServerOnly', label: 'All API keys & credentials restricted to server-side environment variables' },
            { key: 'nonRootDocker', label: 'Containers run as non-root USER with read-only root filesystem where possible' },
            { key: 'rateLimiting', label: 'API rate limiting and CSRF origin checks active on state mutations' },
            { key: 'healthProbe', label: 'Readiness & liveness health endpoints (/api/health) configured' },
            { key: 'automatedBackups', label: 'Automated database snapshots and migration rollback tested' },
            { key: 'tlsEnabled', label: 'HTTPS/TLS enforced with strict security headers (Helmet)' },
          ].map((item) => (
            <label
              key={item.key}
              className="flex items-center gap-3 p-3 rounded-lg border border-slate-200 dark:border-slate-800 cursor-pointer hover:bg-slate-800/30"
            >
              <input
                type="checkbox"
                checked={Boolean(checklist[item.key])}
                onChange={() => setChecklist({ ...checklist, [item.key]: !checklist[item.key] })}
                className="w-4 h-4 accent-violet-600"
              />
              <span className="text-sm">{item.label}</span>
            </label>
          ))}
        </div>
      )}
    </div>
  );
}
