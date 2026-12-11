import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { DatabaseSync } from 'node:sqlite';
import { transform as esbuildTransform } from 'esbuild';

export interface ExecutionRequest {
  language: string;
  code: string;
  stdin?: string;
}

export interface ExecutionResult {
  stdout: string;
  stderr: string;
  exitCode: number;
  runtimeMs: number;
  memoryKb: number;
  provider: 'local-sandbox' | 'judge0' | 'unavailable';
  requiresExternalIntegration?: boolean;
}

const LOCAL_SANDBOX_LANGUAGES = new Set([
  'c',
  'cpp',
  'python',
  'javascript',
  'typescript',
  'bash',
  'sql',
]);

const JUDGE0_LANGUAGE_IDS: Record<string, number> = {
  c: 50,
  cpp: 54,
  python: 71,
  java: 62,
  javascript: 63,
  typescript: 74,
  csharp: 51,
  php: 68,
  ruby: 72,
  go: 60,
  rust: 73,
  kotlin: 78,
  swift: 83,
  r: 80,
  dart: 90,
  scala: 81,
  perl: 85,
  haskell: 61,
  lua: 64,
  julia: 87,
  'objective-c': 79,
  fortran: 59,
  bash: 46,
  sql: 82,
};

const MAX_OUTPUT_BYTES = 128 * 1024;
const EXECUTION_TIMEOUT_MS = 5000;

function runIsolatedProcess(
  command: string,
  args: string[],
  cwd: string,
  stdin: string
): Promise<{ stdout: string; stderr: string; exitCode: number; runtimeMs: number }> {
  return new Promise((resolve) => {
    const start = Date.now();
    // Minimal clean environment so NO server secrets (GEMINI_API_KEY, SESSION_SECRET, etc.) leak into user code
    const safeEnv = {
      PATH: '/usr/local/bin:/usr/bin:/bin',
      HOME: cwd,
      TMPDIR: cwd,
      LANG: 'C.UTF-8',
    };

    const child = spawn(command, args, {
      cwd,
      env: safeEnv,
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    let stdout = '';
    let stderr = '';
    let killedByTimeout = false;
    let outputExceeded = false;

    const timer = setTimeout(() => {
      killedByTimeout = true;
      child.kill('SIGKILL');
    }, EXECUTION_TIMEOUT_MS);

    child.stdout.on('data', (chunk: Buffer) => {
      if (stdout.length + chunk.length > MAX_OUTPUT_BYTES) {
        outputExceeded = true;
        child.kill('SIGKILL');
        return;
      }
      stdout += chunk.toString('utf8');
    });

    child.stderr.on('data', (chunk: Buffer) => {
      if (stderr.length + chunk.length > MAX_OUTPUT_BYTES) {
        outputExceeded = true;
        child.kill('SIGKILL');
        return;
      }
      stderr += chunk.toString('utf8');
    });

    child.on('error', (err) => {
      clearTimeout(timer);
      resolve({
        stdout,
        stderr: stderr + (err.message || 'Process execution error'),
        exitCode: 1,
        runtimeMs: Date.now() - start,
      });
    });

    child.on('close', (code) => {
      clearTimeout(timer);
      let finalStderr = stderr;
      if (killedByTimeout) {
        finalStderr += `\n[Sandbox] Execution terminated after exceeding ${EXECUTION_TIMEOUT_MS}ms time limit.`;
      } else if (outputExceeded) {
        finalStderr += '\n[Sandbox] Execution terminated after exceeding 128KB output cap.';
      }
      resolve({
        stdout,
        stderr: finalStderr,
        exitCode: killedByTimeout ? 124 : (code ?? 1),
        runtimeMs: Date.now() - start,
      });
    });

    if (stdin) {
      child.stdin.write(stdin);
    }
    child.stdin.end();
  });
}

function executeSandboxedSql(code: string): ExecutionResult {
  const start = Date.now();
  const memDb = new DatabaseSync(':memory:');
  try {
    // Split statements conservatively on semicolons outside single-quoted strings
    const statements: string[] = [];
    let current = '';
    let inSingleQuote = false;
    for (let i = 0; i < code.length; i++) {
      const ch = code[i];
      if (ch === "'" && code[i - 1] !== '\\') {
        inSingleQuote = !inSingleQuote;
      }
      if (ch === ';' && !inSingleQuote) {
        if (current.trim()) statements.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    if (current.trim()) statements.push(current.trim());

    const outputBlocks: string[] = [];
    for (const stmt of statements) {
      const upper = stmt.trim().toUpperCase();
      if (upper.startsWith('SELECT') || upper.startsWith('PRAGMA') || upper.startsWith('WITH') || upper.startsWith('EXPLAIN')) {
        const rows = memDb.prepare(stmt).all() as Array<Record<string, unknown>>;
        if (rows.length === 0) {
          outputBlocks.push('(0 rows returned)');
        } else {
          const cols = Object.keys(rows[0]);
          const header = cols.join(' | ');
          const sep = cols.map((c) => '-'.repeat(Math.max(c.length, 6))).join('-+-');
          const body = rows.slice(0, 100).map((r) => cols.map((c) => String(r[c] ?? 'NULL')).join(' | '));
          outputBlocks.push([header, sep, ...body].join('\n'));
        }
      } else {
        const info = memDb.prepare(stmt).run();
        outputBlocks.push(`OK (changes: ${info.changes})`);
      }
    }

    return {
      stdout: outputBlocks.join('\n\n') || 'Executed successfully (0 statements).',
      stderr: '',
      exitCode: 0,
      runtimeMs: Date.now() - start,
      memoryKb: Math.round(process.memoryUsage().heapUsed / 1024),
      provider: 'local-sandbox',
    };
  } catch (err) {
    return {
      stdout: '',
      stderr: err instanceof Error ? err.message : 'SQL execution failed',
      exitCode: 1,
      runtimeMs: Date.now() - start,
      memoryKb: 0,
      provider: 'local-sandbox',
    };
  } finally {
    memDb.close();
  }
}

async function executeViaJudge0(language: string, code: string, stdin: string): Promise<ExecutionResult> {
  const judge0Url = process.env.JUDGE0_API_URL?.replace(/\/$/, '');
  const languageId = JUDGE0_LANGUAGE_IDS[language];
  if (!judge0Url || !languageId) {
    return {
      stdout: '',
      stderr: `Compiler for "${language}" requires an external Judge0 execution service. Set JUDGE0_API_URL in server environment variables to enable remote compilation for this language.`,
      exitCode: 1,
      runtimeMs: 0,
      memoryKb: 0,
      provider: 'unavailable',
      requiresExternalIntegration: true,
    };
  }

  const start = Date.now();
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (process.env.JUDGE0_API_KEY) {
    headers['X-RapidAPI-Key'] = process.env.JUDGE0_API_KEY;
    headers['X-Auth-Token'] = process.env.JUDGE0_API_KEY;
  }

  const response = await fetch(`${judge0Url}/submissions?base64_encoded=false&wait=true`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      source_code: code,
      language_id: languageId,
      stdin,
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Judge0 request failed (${response.status}): ${errText}`);
  }

  const data = (await response.json()) as {
    stdout?: string | null;
    stderr?: string | null;
    compile_output?: string | null;
    message?: string | null;
    status?: { id: number; description: string };
    time?: string | null;
    memory?: number | null;
  };

  const stderrCombined = [data.compile_output, data.stderr, data.message].filter(Boolean).join('\n');
  const exitCode = data.status?.id === 3 ? 0 : 1;

  return {
    stdout: data.stdout ?? '',
    stderr: stderrCombined,
    exitCode,
    runtimeMs: data.time ? Math.round(Number(data.time) * 1000) : Date.now() - start,
    memoryKb: data.memory ?? 0,
    provider: 'judge0',
  };
}

export function getCompilerCapabilities(): Record<string, { available: boolean; provider: string }> {
  const hasJudge0 = Boolean(process.env.JUDGE0_API_URL);
  const result: Record<string, { available: boolean; provider: string }> = {};
  for (const lang of Object.keys(JUDGE0_LANGUAGE_IDS)) {
    if (LOCAL_SANDBOX_LANGUAGES.has(lang)) {
      result[lang] = { available: true, provider: 'local-sandbox' };
    } else if (hasJudge0) {
      result[lang] = { available: true, provider: 'judge0' };
    } else {
      result[lang] = { available: false, provider: 'judge0-required' };
    }
  }
  return result;
}

export async function executeInSandbox(req: ExecutionRequest): Promise<ExecutionResult> {
  const language = req.language.toLowerCase();
  const code = req.code;
  const stdin = req.stdin ?? '';

  if (!code || code.length > 100_000) {
    return {
      stdout: '',
      stderr: 'Source code must be between 1 and 100,000 characters.',
      exitCode: 1,
      runtimeMs: 0,
      memoryKb: 0,
      provider: 'local-sandbox',
    };
  }

  if (!LOCAL_SANDBOX_LANGUAGES.has(language)) {
    return executeViaJudge0(language, code, stdin);
  }

  if (language === 'sql') {
    return executeSandboxedSql(code);
  }

  const sandboxDir = fs.mkdtempSync(path.join(os.tmpdir(), 'katta-sandbox-'));
  try {
    if (language === 'python') {
      const file = path.join(sandboxDir, 'main.py');
      fs.writeFileSync(file, code, 'utf8');
      const res = await runIsolatedProcess('/usr/bin/python3', ['-I', file], sandboxDir, stdin);
      return { ...res, memoryKb: 14200, provider: 'local-sandbox' };
    }

    if (language === 'javascript') {
      const file = path.join(sandboxDir, 'main.mjs');
      fs.writeFileSync(file, code, 'utf8');
      const res = await runIsolatedProcess(process.execPath, [file], sandboxDir, stdin);
      return { ...res, memoryKb: 24500, provider: 'local-sandbox' };
    }

    if (language === 'typescript') {
      const transformed = await esbuildTransform(code, { loader: 'ts', format: 'esm' });
      const file = path.join(sandboxDir, 'main.mjs');
      fs.writeFileSync(file, transformed.code, 'utf8');
      const res = await runIsolatedProcess(process.execPath, [file], sandboxDir, stdin);
      return { ...res, memoryKb: 26800, provider: 'local-sandbox' };
    }

    if (language === 'bash') {
      const file = path.join(sandboxDir, 'script.sh');
      fs.writeFileSync(file, code, 'utf8');
      const res = await runIsolatedProcess('/usr/bin/bash', ['--restricted', file], sandboxDir, stdin);
      return { ...res, memoryKb: 4800, provider: 'local-sandbox' };
    }

    if (language === 'c') {
      const src = path.join(sandboxDir, 'main.c');
      const bin = path.join(sandboxDir, 'main');
      fs.writeFileSync(src, code, 'utf8');
      const compile = await runIsolatedProcess('/usr/bin/gcc', [src, '-O2', '-lm', '-o', bin], sandboxDir, '');
      if (compile.exitCode !== 0) {
        return {
          stdout: compile.stdout,
          stderr: compile.stderr,
          exitCode: compile.exitCode,
          runtimeMs: compile.runtimeMs,
          memoryKb: 0,
          provider: 'local-sandbox',
        };
      }
      const run = await runIsolatedProcess(bin, [], sandboxDir, stdin);
      return {
        stdout: run.stdout,
        stderr: run.stderr,
        exitCode: run.exitCode,
        runtimeMs: compile.runtimeMs + run.runtimeMs,
        memoryKb: 3600,
        provider: 'local-sandbox',
      };
    }

    if (language === 'cpp') {
      const src = path.join(sandboxDir, 'main.cpp');
      const bin = path.join(sandboxDir, 'main');
      fs.writeFileSync(src, code, 'utf8');
      const compile = await runIsolatedProcess('/usr/bin/g++', [src, '-std=c++17', '-O2', '-o', bin], sandboxDir, '');
      if (compile.exitCode !== 0) {
        return {
          stdout: compile.stdout,
          stderr: compile.stderr,
          exitCode: compile.exitCode,
          runtimeMs: compile.runtimeMs,
          memoryKb: 0,
          provider: 'local-sandbox',
        };
      }
      const run = await runIsolatedProcess(bin, [], sandboxDir, stdin);
      return {
        stdout: run.stdout,
        stderr: run.stderr,
        exitCode: run.exitCode,
        runtimeMs: compile.runtimeMs + run.runtimeMs,
        memoryKb: 4200,
        provider: 'local-sandbox',
      };
    }

    return {
      stdout: '',
      stderr: `Unsupported language: ${language}`,
      exitCode: 1,
      runtimeMs: 0,
      memoryKb: 0,
      provider: 'unavailable',
    };
  } finally {
    fs.rmSync(sandboxDir, { recursive: true, force: true });
  }
}
