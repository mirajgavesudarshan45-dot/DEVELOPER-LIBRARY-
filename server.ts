import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import dotenv from 'dotenv';
import express from 'express';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { createServer as createViteServer } from 'vite';

import { db, logAudit } from './server/db.ts';
import {
  clearSessionCookie,
  createSession,
  extractToken,
  hashPasswordArgon2id,
  hashToken,
  optionalAuth,
  requireAdmin,
  requireAuth,
  setSessionCookie,
  validateSafeExternalUrl,
  verifyCsrfOrigin,
  verifyPasswordArgon2id,
  type AuthRequest,
} from './server/security.ts';
import { executeInSandbox, getCompilerCapabilities } from './server/sandbox.ts';
import { parseCsvText, trainRealMLModel, type TrainMLInput } from './server/mlEngine.ts';
import { countTokensServer, generateEmbeddingServer, runAiTask } from './server/ai.ts';

dotenv.config();

const PORT = 3000;
const WORKSPACE_DB_PATH = path.resolve(process.cwd(), '.data', 'workspace_playground.db');

function ensureWorkspacePlaygroundDb(): DatabaseSync {
  const wsDb = new DatabaseSync(WORKSPACE_DB_PATH);
  wsDb.exec(`
    CREATE TABLE IF NOT EXISTS customers (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      tier TEXT NOT NULL,
      country TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY,
      sku TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      price_cents INTEGER NOT NULL,
      stock INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY,
      customer_id INTEGER NOT NULL REFERENCES customers(id),
      product_id INTEGER NOT NULL REFERENCES products(id),
      quantity INTEGER NOT NULL,
      total_cents INTEGER NOT NULL,
      status TEXT NOT NULL,
      ordered_at TEXT NOT NULL
    );
  `);

  const count = wsDb.prepare('SELECT COUNT(*) as c FROM customers').get() as { c: number };
  if (count.c === 0) {
    wsDb.exec(`
      INSERT INTO customers (id, name, email, tier, country, created_at) VALUES
        (1, 'Aarav Kulkarni', 'aarav@example.dev', 'pro', 'India', '2026-09-12'),
        (2, 'Maya Lin', 'maya@example.dev', 'team', 'Singapore', '2026-10-03'),
        (3, 'Jonas Weber', 'jonas@example.dev', 'free', 'Germany', '2026-10-19'),
        (4, 'Elena Rostova', 'elena@example.dev', 'pro', 'Estonia', '2026-11-04');
      INSERT INTO products (id, sku, title, category, price_cents, stock) VALUES
        (1, 'DK-COMP-01', 'Dedicated Sandbox Runner', 'Compute', 2900, 120),
        (2, 'DK-ML-02', 'Distributed Training Node', 'AI/ML', 7900, 45),
        (3, 'DK-DB-03', 'Managed Postgres Cluster', 'Database', 4900, 80);
      INSERT INTO orders (id, customer_id, product_id, quantity, total_cents, status, ordered_at) VALUES
        (1, 1, 1, 2, 5800, 'completed', '2026-11-10'),
        (2, 2, 2, 1, 7900, 'completed', '2026-11-18'),
        (3, 3, 3, 1, 4900, 'pending', '2026-12-01'),
        (4, 4, 1, 3, 8700, 'completed', '2026-12-05');
    `);
  }
  return wsDb;
}

const playgroundDb = ensureWorkspacePlaygroundDb();

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
      frameguard: false,
    })
  );
  app.use(express.json({ limit: '5mb' }));
  app.use(verifyCsrfOrigin);

  const authLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many authentication attempts. Please wait a minute.' },
  });

  const execLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 45,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Execution rate limit reached. Please slow down.' },
  });

  // --- Health & Capabilities ---
  app.get('/api/health', (_req, res) => {
    const flags = db.prepare('SELECT key, enabled, description FROM feature_flags').all();
    res.json({
      status: 'ok',
      timestamp: new Date().toISOString(),
      compilers: getCompilerCapabilities(),
      aiConfigured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'),
      judge0Configured: Boolean(process.env.JUDGE0_API_URL),
      gpuAvailable: false,
      computeMode: 'CPU Sandbox',
      featureFlags: flags,
    });
  });

  // --- Authentication & Argon2id ---
  app.get('/api/auth/status', optionalAuth, (req: AuthRequest, res) => {
    const adminRow = db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'admin'").get() as { c: number };
    const passcodeConfigured = Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.length > 0);
    res.json({
      user: req.authUser ?? null,
      hasAdmin: adminRow.c > 0,
      adminPasscodeConfigured: passcodeConfigured,
    });
  });

  app.post('/api/auth/register', authLimiter, async (req, res) => {
    try {
      const { email, password, name } = req.body as { email?: string; password?: string; name?: string };
      if (!email || !password || !name) {
        res.status(400).json({ error: 'Name, email, and password are required.' });
        return;
      }
      const cleanEmail = email.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        res.status(400).json({ error: 'Please provide a valid email address.' });
        return;
      }
      if (password.length < 8) {
        res.status(400).json({ error: 'Password must be at least 8 characters long.' });
        return;
      }

      const regFlag = db.prepare("SELECT enabled FROM feature_flags WHERE key = 'public_registration'").get() as { enabled: number } | undefined;
      if (regFlag && regFlag.enabled === 0) {
        res.status(403).json({ error: 'Public registration is currently disabled by administrator.' });
        return;
      }

      const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(cleanEmail);
      if (existing) {
        res.status(409).json({ error: 'An account with this email already exists.' });
        return;
      }

      const passwordHash = await hashPasswordArgon2id(password);
      const userId = crypto.randomUUID();
      const now = new Date().toISOString();
      const adminCount = (db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'admin'").get() as { c: number }).c;
      const role = adminCount === 0 ? 'admin' : 'user';

      db.prepare(
        'INSERT INTO users (id, email, name, password_hash, role, plan, created_at, updated_at, last_login_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
      ).run(userId, cleanEmail, name.trim().slice(0, 80), passwordHash, role, 'free', now, now, now);

      db.prepare(
        'INSERT INTO user_preferences (user_id, favorites_json, recent_tools_json, dashboard_widgets_json, theme) VALUES (?, ?, ?, ?, ?)'
      ).run(userId, '["compiler","ml-lab","api-toolkit","ai-toolkit"]', '[]', '{}', 'dark');

      const { token } = createSession(userId, req.ip ?? '', req.headers['user-agent'] ?? '');
      setSessionCookie(res, token);
      logAudit(userId, 'USER_REGISTERED', cleanEmail, { role }, req.ip ?? '');

      res.status(201).json({
        user: { id: userId, email: cleanEmail, name: name.trim(), role, plan: 'free' },
        token,
      });
    } catch (err) {
      console.error('Registration error:', err);
      res.status(500).json({ error: 'Failed to create account.' });
    }
  });

  app.post('/api/auth/login', authLimiter, async (req, res) => {
    try {
      const { email, password } = req.body as { email?: string; password?: string };
      if (!email || !password) {
        res.status(400).json({ error: 'Email and password are required.' });
        return;
      }
      const cleanEmail = email.trim().toLowerCase();
      const userRow = db
        .prepare('SELECT id, email, name, password_hash, role, plan FROM users WHERE email = ?')
        .get(cleanEmail) as
        | { id: string; email: string; name: string; password_hash: string; role: 'user' | 'admin'; plan: 'free' | 'pro' | 'team' }
        | undefined;

      if (!userRow || !(await verifyPasswordArgon2id(password, userRow.password_hash))) {
        logAudit(null, 'LOGIN_FAILED', cleanEmail, {}, req.ip ?? '');
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }

      db.prepare('UPDATE users SET last_login_at = ? WHERE id = ?').run(new Date().toISOString(), userRow.id);
      const { token } = createSession(userRow.id, req.ip ?? '', req.headers['user-agent'] ?? '');
      setSessionCookie(res, token);
      logAudit(userRow.id, 'USER_LOGIN', cleanEmail, {}, req.ip ?? '');

      res.json({
        user: {
          id: userRow.id,
          email: userRow.email,
          name: userRow.name,
          role: userRow.role,
          plan: userRow.plan,
        },
        token,
      });
    } catch (err) {
      console.error('Login error:', err);
      res.status(500).json({ error: 'Authentication failed.' });
    }
  });

  app.post('/api/auth/logout', (req, res) => {
    const token = extractToken(req);
    if (token) {
      db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashToken(token));
    }
    clearSessionCookie(res);
    res.json({ ok: true });
  });

  app.post('/api/auth/claim-admin', authLimiter, requireAuth, async (req: AuthRequest, res) => {
    const { passcode } = req.body as { passcode?: string };
    const envPasscode = process.env.ADMIN_PASSCODE;
    const adminCount = (db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'admin'").get() as { c: number }).c;

    if (envPasscode && envPasscode.length > 0) {
      if (!passcode || passcode !== envPasscode) {
        res.status(403).json({ error: 'Invalid administrator passcode.' });
        return;
      }
    } else if (adminCount > 0) {
      res.status(403).json({ error: 'An administrator already exists for this workspace.' });
      return;
    }

    db.prepare("UPDATE users SET role = 'admin', updated_at = ? WHERE id = ?").run(
      new Date().toISOString(),
      req.authUser!.id
    );
    logAudit(req.authUser!.id, 'ADMIN_CLAIMED', req.authUser!.email, {}, req.ip ?? '');
    res.json({ user: { ...req.authUser!, role: 'admin' } });
  });

  app.post('/api/auth/change-password', requireAuth, async (req: AuthRequest, res) => {
    const { currentPassword, newPassword } = req.body as { currentPassword?: string; newPassword?: string };
    if (!currentPassword || !newPassword || newPassword.length < 8) {
      res.status(400).json({ error: 'Provide your current password and a new password of at least 8 characters.' });
      return;
    }
    const row = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(req.authUser!.id) as { password_hash: string };
    if (!(await verifyPasswordArgon2id(currentPassword, row.password_hash))) {
      res.status(401).json({ error: 'Current password is incorrect.' });
      return;
    }
    const newHash = await hashPasswordArgon2id(newPassword);
    db.prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?').run(
      newHash,
      new Date().toISOString(),
      req.authUser!.id
    );
    logAudit(req.authUser!.id, 'PASSWORD_CHANGED', req.authUser!.email, {}, req.ip ?? '');
    res.json({ ok: true });
  });

  app.get('/api/account/export', requireAuth, (req: AuthRequest, res) => {
    const userId = req.authUser!.id;
    const user = db.prepare('SELECT id, email, name, role, plan, created_at, last_login_at FROM users WHERE id = ?').get(userId);
    const projects = db.prepare('SELECT * FROM projects WHERE user_id = ?').all(userId);
    const executions = db.prepare('SELECT * FROM compiler_executions WHERE user_id = ? ORDER BY created_at DESC LIMIT 50').all(userId);
    const experiments = db.prepare('SELECT * FROM ml_experiments WHERE user_id = ? ORDER BY created_at DESC LIMIT 50').all(userId);
    const progress = db.prepare('SELECT * FROM learning_progress WHERE user_id = ?').all(userId);
    logAudit(userId, 'ACCOUNT_DATA_EXPORTED', req.authUser!.email, {}, req.ip ?? '');
    res.json({ exportedAt: new Date().toISOString(), user, projects, executions, experiments, progress });
  });

  app.delete('/api/account', requireAuth, (req: AuthRequest, res) => {
    const userId = req.authUser!.id;
    logAudit(userId, 'ACCOUNT_DELETED', req.authUser!.email, {}, req.ip ?? '');
    db.prepare('DELETE FROM users WHERE id = ?').run(userId);
    clearSessionCookie(res);
    res.json({ ok: true });
  });

  // --- Preferences ---
  app.get('/api/preferences', requireAuth, (req: AuthRequest, res) => {
    const row = db
      .prepare('SELECT favorites_json, recent_tools_json, dashboard_widgets_json, theme FROM user_preferences WHERE user_id = ?')
      .get(req.authUser!.id) as
      | { favorites_json: string; recent_tools_json: string; dashboard_widgets_json: string; theme: string }
      | undefined;

    if (!row) {
      res.json({ favorites: [], recentTools: [], dashboardWidgets: {}, theme: 'dark' });
      return;
    }
    res.json({
      favorites: JSON.parse(row.favorites_json),
      recentTools: JSON.parse(row.recent_tools_json),
      dashboardWidgets: JSON.parse(row.dashboard_widgets_json),
      theme: row.theme,
    });
  });

  app.put('/api/preferences', requireAuth, (req: AuthRequest, res) => {
    const { favorites, recentTools, dashboardWidgets, theme } = req.body as {
      favorites?: string[];
      recentTools?: string[];
      dashboardWidgets?: Record<string, boolean>;
      theme?: string;
    };
    db.prepare(
      `INSERT INTO user_preferences (user_id, favorites_json, recent_tools_json, dashboard_widgets_json, theme)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET
         favorites_json = excluded.favorites_json,
         recent_tools_json = excluded.recent_tools_json,
         dashboard_widgets_json = excluded.dashboard_widgets_json,
         theme = excluded.theme`
    ).run(
      req.authUser!.id,
      JSON.stringify(favorites ?? []),
      JSON.stringify(recentTools ?? []),
      JSON.stringify(dashboardWidgets ?? {}),
      theme === 'light' ? 'light' : 'dark'
    );
    res.json({ ok: true });
  });

  // --- Module A: Universal Code Compiler ---
  app.post('/api/compile', execLimiter, optionalAuth, async (req: AuthRequest, res) => {
    try {
      const { language, code, stdin } = req.body as { language?: string; code?: string; stdin?: string };
      if (!language || typeof code !== 'string') {
        res.status(400).json({ error: 'Language and code are required.' });
        return;
      }

      const flag = db.prepare("SELECT enabled FROM feature_flags WHERE key = 'local_sandbox_compiler'").get() as { enabled: number } | undefined;
      if (flag && flag.enabled === 0) {
        res.status(503).json({ error: 'Code execution is temporarily paused by administrator.' });
        return;
      }

      const result = await executeInSandbox({ language, code, stdin });
      const execId = crypto.randomUUID();
      db.prepare(
        `INSERT INTO compiler_executions (id, user_id, language, code, stdin, stdout, stderr, exit_code, runtime_ms, memory_kb, provider, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        execId,
        req.authUser?.id ?? null,
        language,
        code.slice(0, 10000),
        (stdin ?? '').slice(0, 2000),
        result.stdout.slice(0, 10000),
        result.stderr.slice(0, 10000),
        result.exitCode,
        result.runtimeMs,
        result.memoryKb,
        result.provider,
        new Date().toISOString()
      );

      res.json({ id: execId, ...result });
    } catch (err) {
      console.error('Compile error:', err);
      res.status(500).json({ error: err instanceof Error ? err.message : 'Execution failed' });
    }
  });

  app.get('/api/compile/history', optionalAuth, (req: AuthRequest, res) => {
    const rows = req.authUser
      ? db
          .prepare('SELECT * FROM compiler_executions WHERE user_id = ? ORDER BY created_at DESC LIMIT 25')
          .all(req.authUser.id)
      : db
          .prepare('SELECT * FROM compiler_executions WHERE user_id IS NULL ORDER BY created_at DESC LIMIT 15')
          .all();
    res.json({ history: rows });
  });

  // --- Module B & I: Machine Learning & Data Science ---
  app.post('/api/ml/parse-csv', (req, res) => {
    try {
      const { csvText } = req.body as { csvText?: string };
      if (!csvText || typeof csvText !== 'string') {
        res.status(400).json({ error: 'csvText is required.' });
        return;
      }
      const parsed = parseCsvText(csvText);
      res.json(parsed);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to parse CSV.' });
    }
  });

  app.post('/api/ml/train', optionalAuth, (req: AuthRequest, res) => {
    try {
      const input = req.body as TrainMLInput & { experimentName?: string; datasetName?: string };
      const result = trainRealMLModel(input);
      const expId = crypto.randomUUID();
      db.prepare(
        `INSERT INTO ml_experiments (id, user_id, name, dataset_name, algorithm, params_json, metrics_json, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        expId,
        req.authUser?.id ?? null,
        input.experimentName || `${result.algorithm} Run`,
        input.datasetName || 'Uploaded Dataset',
        input.algorithm,
        JSON.stringify({ features: input.features, target: input.target, testSize: input.testSize, kValue: input.kValue }),
        JSON.stringify(result.metrics),
        new Date().toISOString()
      );
      res.json({ experimentId: expId, ...result });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'ML training failed.' });
    }
  });

  app.get('/api/ml/experiments', optionalAuth, (req: AuthRequest, res) => {
    const rows = req.authUser
      ? db.prepare('SELECT * FROM ml_experiments WHERE user_id = ? ORDER BY created_at DESC LIMIT 30').all(req.authUser.id)
      : db.prepare('SELECT * FROM ml_experiments WHERE user_id IS NULL ORDER BY created_at DESC LIMIT 15').all();
    res.json({ experiments: rows });
  });

  // --- Module E: API Development Toolkit (SSRF-safe HTTP Proxy & Collections) ---
  app.post('/api/proxy-request', execLimiter, optionalAuth, async (req: AuthRequest, res) => {
    try {
      const { method, url, headers, body } = req.body as {
        method?: string;
        url?: string;
        headers?: Record<string, string>;
        body?: string;
      };
      if (!url) {
        res.status(400).json({ error: 'Target URL is required.' });
        return;
      }

      const flag = db.prepare("SELECT enabled FROM feature_flags WHERE key = 'api_proxy_runner'").get() as { enabled: number } | undefined;
      if (flag && flag.enabled === 0) {
        res.status(503).json({ error: 'API proxy runner is disabled by administrator.' });
        return;
      }

      const safeUrl = validateSafeExternalUrl(url);
      const allowedMethods = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'];
      const upperMethod = (method || 'GET').toUpperCase();
      if (!allowedMethods.includes(upperMethod)) {
        res.status(400).json({ error: 'Unsupported HTTP method.' });
        return;
      }

      const start = Date.now();
      const cleanHeaders: Record<string, string> = {};
      if (headers && typeof headers === 'object') {
        for (const [k, v] of Object.entries(headers)) {
          if (k && typeof v === 'string' && !['host', 'cookie', 'connection'].includes(k.toLowerCase())) {
            cleanHeaders[k] = v;
          }
        }
      }

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10000);
      try {
        const response = await fetch(safeUrl.toString(), {
          method: upperMethod,
          headers: cleanHeaders,
          body: ['GET', 'HEAD'].includes(upperMethod) ? undefined : body,
          signal: controller.signal,
        });
        const durationMs = Date.now() - start;
        const responseText = await response.text();
        const respHeaders: Record<string, string> = {};
        response.headers.forEach((v, k) => {
          respHeaders[k] = v;
        });

        db.prepare(
          `INSERT INTO api_history (id, user_id, method, url, status, duration_ms, request_json, response_preview, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
        ).run(
          crypto.randomUUID(),
          req.authUser?.id ?? null,
          upperMethod,
          safeUrl.toString().slice(0, 500),
          response.status,
          durationMs,
          JSON.stringify({ method: upperMethod, url: safeUrl.toString() }),
          responseText.slice(0, 1000),
          new Date().toISOString()
        );

        res.json({
          status: response.status,
          statusText: response.statusText,
          durationMs,
          headers: respHeaders,
          body: responseText.slice(0, 250000),
          sizeBytes: Buffer.byteLength(responseText, 'utf8'),
        });
      } finally {
        clearTimeout(timeout);
      }
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Outbound API request failed.' });
    }
  });

  app.get('/api/api-history', optionalAuth, (req: AuthRequest, res) => {
    const rows = req.authUser
      ? db.prepare('SELECT * FROM api_history WHERE user_id = ? ORDER BY created_at DESC LIMIT 25').all(req.authUser.id)
      : db.prepare('SELECT * FROM api_history WHERE user_id IS NULL ORDER BY created_at DESC LIMIT 15').all();
    res.json({ history: rows });
  });

  app.get('/api/api-collections', requireAuth, (req: AuthRequest, res) => {
    const rows = db.prepare('SELECT * FROM api_collections WHERE user_id = ? ORDER BY updated_at DESC').all(req.authUser!.id);
    res.json({ collections: rows });
  });

  app.post('/api/api-collections', requireAuth, (req: AuthRequest, res) => {
    const { id, name, items, envVars } = req.body as {
      id?: string;
      name?: string;
      items?: unknown[];
      envVars?: Record<string, string>;
    };
    if (!name) {
      res.status(400).json({ error: 'Collection name is required.' });
      return;
    }
    const colId = id || crypto.randomUUID();
    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO api_collections (id, user_id, name, items_json, env_vars_json, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET name = excluded.name, items_json = excluded.items_json, env_vars_json = excluded.env_vars_json, updated_at = excluded.updated_at`
    ).run(colId, req.authUser!.id, name, JSON.stringify(items ?? []), JSON.stringify(envVars ?? {}), now);
    res.json({ id: colId, ok: true });
  });

  // --- Module F: Database Toolkit (Isolated SQLite Workspace Sandbox) ---
  app.get('/api/db-tools/schema', (_req, res) => {
    const tables = playgroundDb
      .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name")
      .all() as Array<{ name: string }>;

    const schema = tables.map((t) => {
      const cols = playgroundDb.prepare(`PRAGMA table_info("${t.name.replace(/"/g, '')}")`).all() as Array<{
        cid: number;
        name: string;
        type: string;
        notnull: number;
        pk: number;
      }>;
      const fks = playgroundDb.prepare(`PRAGMA foreign_key_list("${t.name.replace(/"/g, '')}")`).all() as Array<{
        from: string;
        table: string;
        to: string;
      }>;
      const rowCount = (playgroundDb.prepare(`SELECT COUNT(*) as c FROM "${t.name.replace(/"/g, '')}"`).get() as { c: number }).c;
      return { name: t.name, columns: cols, foreignKeys: fks, rowCount };
    });

    res.json({ engine: 'SQLite 3 (Workspace Sandbox)', schema });
  });

  app.post('/api/db-tools/query', execLimiter, (req, res) => {
    try {
      const { sql } = req.body as { sql?: string };
      if (!sql || typeof sql !== 'string' || !sql.trim()) {
        res.status(400).json({ error: 'SQL query is required.' });
        return;
      }
      const trimmed = sql.trim();
      const upper = trimmed.toUpperCase();
      if (upper.includes('ATTACH ') || upper.includes('LOAD_EXTENSION')) {
        res.status(403).json({ error: 'ATTACH and LOAD_EXTENSION are disabled in workspace sandbox.' });
        return;
      }
      const start = Date.now();
      if (upper.startsWith('SELECT') || upper.startsWith('PRAGMA') || upper.startsWith('WITH') || upper.startsWith('EXPLAIN')) {
        const rows = playgroundDb.prepare(trimmed).all() as Array<Record<string, unknown>>;
        const columns = rows.length > 0 ? Object.keys(rows[0]) : [];
        res.json({
          columns,
          rows: rows.slice(0, 500),
          rowCount: rows.length,
          durationMs: Date.now() - start,
        });
      } else {
        const info = playgroundDb.prepare(trimmed).run();
        res.json({
          columns: ['status', 'changes', 'lastInsertRowid'],
          rows: [{ status: 'OK', changes: info.changes, lastInsertRowid: String(info.lastInsertRowid) }],
          rowCount: 1,
          durationMs: Date.now() - start,
        });
      }
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'SQL query failed.' });
    }
  });

  // --- Module G: DevOps GitHub Explorer (Real Public GitHub REST API) ---
  app.get('/api/devops/github-repo', execLimiter, async (req, res) => {
    try {
      const repo = String(req.query.repo || '').trim();
      if (!/^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/.test(repo)) {
        res.status(400).json({ error: 'Enter a valid repository slug like owner/repo (e.g., vercel/next.js).' });
        return;
      }
      const [metaRes, contentsRes] = await Promise.all([
        fetch(`https://api.github.com/repos/${repo}`, {
          headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'Developers-Katta' },
        }),
        fetch(`https://api.github.com/repos/${repo}/contents`, {
          headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'Developers-Katta' },
        }),
      ]);
      if (!metaRes.ok) {
        res.status(metaRes.status).json({ error: `GitHub returned ${metaRes.status}: Repository not found or rate limited.` });
        return;
      }
      const meta = await metaRes.json();
      const contents = contentsRes.ok ? await contentsRes.json() : [];
      res.json({ meta, contents: Array.isArray(contents) ? contents.slice(0, 40) : [] });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'GitHub lookup failed.' });
    }
  });

  // --- Module H: AI Developer Toolkit (Server-Side Gemini API) ---
  app.post('/api/ai/generate', execLimiter, async (req, res) => {
    try {
      const flag = db.prepare("SELECT enabled FROM feature_flags WHERE key = 'gemini_ai_toolkit'").get() as { enabled: number } | undefined;
      if (flag && flag.enabled === 0) {
        res.status(503).json({ error: 'AI Toolkit is temporarily disabled by administrator.' });
        return;
      }
      const { task, input, context, systemInstruction } = req.body as {
        task?: 'assistant' | 'explain' | 'bugs' | 'refactor' | 'docs' | 'sql' | 'regex' | 'prompt' | 'compare';
        input?: string;
        context?: string;
        systemInstruction?: string;
      };
      if (!task || !input) {
        res.status(400).json({ error: 'Task and input prompt are required.' });
        return;
      }
      const result = await runAiTask({ task, input, context, systemInstruction });
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Gemini AI request failed.' });
    }
  });

  app.post('/api/ai/count-tokens', execLimiter, async (req, res) => {
    try {
      const { text } = req.body as { text?: string };
      if (typeof text !== 'string') {
        res.status(400).json({ error: 'text string is required.' });
        return;
      }
      const result = await countTokensServer(text);
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Token count failed.' });
    }
  });

  app.post('/api/ai/embed', execLimiter, async (req, res) => {
    try {
      const { text } = req.body as { text?: string };
      if (!text || typeof text !== 'string') {
        res.status(400).json({ error: 'text is required.' });
        return;
      }
      const result = await generateEmbeddingServer(text);
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Embedding request failed.' });
    }
  });

  // --- Module: Learning Progress ---
  app.get('/api/learning/progress', requireAuth, (req: AuthRequest, res) => {
    const rows = db.prepare('SELECT * FROM learning_progress WHERE user_id = ?').all(req.authUser!.id);
    res.json({ progress: rows });
  });

  app.post('/api/learning/progress', requireAuth, (req: AuthRequest, res) => {
    const { roadmapId, completedModules, quizScores } = req.body as {
      roadmapId?: string;
      completedModules?: string[];
      quizScores?: Record<string, number>;
    };
    if (!roadmapId) {
      res.status(400).json({ error: 'roadmapId is required.' });
      return;
    }
    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO learning_progress (id, user_id, roadmap_id, completed_modules_json, quiz_scores_json, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(user_id, roadmap_id) DO UPDATE SET
         completed_modules_json = excluded.completed_modules_json,
         quiz_scores_json = excluded.quiz_scores_json,
         updated_at = excluded.updated_at`
    ).run(
      crypto.randomUUID(),
      req.authUser!.id,
      roadmapId,
      JSON.stringify(completedModules ?? []),
      JSON.stringify(quizScores ?? {}),
      now
    );
    res.json({ ok: true });
  });

  // --- Module: Projects & Versions ---
  app.get('/api/projects', requireAuth, (req: AuthRequest, res) => {
    const rows = db
      .prepare('SELECT * FROM projects WHERE user_id = ? ORDER BY updated_at DESC')
      .all(req.authUser!.id) as Array<Record<string, unknown>>;
    res.json({
      projects: rows.map((r) => ({
        ...r,
        files: JSON.parse(String(r.files_json)),
      })),
    });
  });

  app.post('/api/projects', requireAuth, (req: AuthRequest, res) => {
    const { name, description, type, files, docsMarkdown, githubRepo, progress } = req.body as {
      name?: string;
      description?: string;
      type?: string;
      files?: Record<string, string>;
      docsMarkdown?: string;
      githubRepo?: string;
      progress?: number;
    };
    if (!name) {
      res.status(400).json({ error: 'Project name is required.' });
      return;
    }
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const filesJson = JSON.stringify(files ?? { 'README.md': `# ${name}\n\nCreated in Devlopers Library.`, 'main.py': 'print("Hello from Devlopers Library!")\n' });
    db.prepare(
      `INSERT INTO projects (id, user_id, name, description, type, files_json, docs_markdown, github_repo, progress, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      req.authUser!.id,
      name.slice(0, 120),
      description ?? '',
      type ?? 'fullstack',
      filesJson,
      docsMarkdown ?? `# ${name}\n\nArchitecture & developer notes.`,
      githubRepo ?? '',
      Math.max(0, Math.min(100, Number(progress ?? 10))),
      now,
      now
    );
    logAudit(req.authUser!.id, 'PROJECT_CREATED', name, { id }, req.ip ?? '');
    res.status(201).json({ id, ok: true });
  });

  app.put('/api/projects/:id', requireAuth, (req: AuthRequest, res) => {
    const projectId = req.params.id;
    const existing = db.prepare('SELECT id, user_id FROM projects WHERE id = ?').get(projectId) as
      | { id: string; user_id: string }
      | undefined;
    if (!existing || existing.user_id !== req.authUser!.id) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
    const { name, description, files, docsMarkdown, githubRepo, progress, snapshotLabel } = req.body as {
      name?: string;
      description?: string;
      files?: Record<string, string>;
      docsMarkdown?: string;
      githubRepo?: string;
      progress?: number;
      snapshotLabel?: string;
    };
    const now = new Date().toISOString();
    db.prepare(
      `UPDATE projects SET
         name = COALESCE(?, name),
         description = COALESCE(?, description),
         files_json = COALESCE(?, files_json),
         docs_markdown = COALESCE(?, docs_markdown),
         github_repo = COALESCE(?, github_repo),
         progress = COALESCE(?, progress),
         updated_at = ?
       WHERE id = ? AND user_id = ?`
    ).run(
      name ?? null,
      description ?? null,
      files ? JSON.stringify(files) : null,
      docsMarkdown ?? null,
      githubRepo ?? null,
      typeof progress === 'number' ? Math.max(0, Math.min(100, progress)) : null,
      now,
      projectId,
      req.authUser!.id
    );

    if (snapshotLabel && files) {
      db.prepare('INSERT INTO project_versions (id, project_id, label, files_json, created_at) VALUES (?, ?, ?, ?, ?)').run(
        crypto.randomUUID(),
        projectId,
        snapshotLabel,
        JSON.stringify(files),
        now
      );
    }
    res.json({ ok: true });
  });

  app.get('/api/projects/:id/versions', requireAuth, (req: AuthRequest, res) => {
    const existing = db.prepare('SELECT id, user_id FROM projects WHERE id = ?').get(req.params.id) as
      | { id: string; user_id: string }
      | undefined;
    if (!existing || existing.user_id !== req.authUser!.id) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
    const versions = db
      .prepare('SELECT id, label, files_json, created_at FROM project_versions WHERE project_id = ? ORDER BY created_at DESC LIMIT 20')
      .all(req.params.id);
    res.json({ versions });
  });

  app.delete('/api/projects/:id', requireAuth, (req: AuthRequest, res) => {
    const info = db.prepare('DELETE FROM projects WHERE id = ? AND user_id = ?').run(req.params.id, req.authUser!.id);
    if (info.changes === 0) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
    res.json({ ok: true });
  });

  // --- Admin Panel (RBAC Protected) ---
  app.get('/api/admin/overview', requireAdmin, (_req, res) => {
    const page = Math.max(1, Number((_req.query.page as string) || 1));
    const pageSize = 20;
    const offset = (page - 1) * pageSize;

    const users = db
      .prepare('SELECT id, email, name, role, plan, created_at, last_login_at FROM users ORDER BY created_at DESC LIMIT ? OFFSET ?')
      .all(pageSize, offset);
    const totalUsers = (db.prepare('SELECT COUNT(*) as c FROM users').get() as { c: number }).c;
    const totalExecutions = (db.prepare('SELECT COUNT(*) as c FROM compiler_executions').get() as { c: number }).c;
    const failedExecutions = (db.prepare('SELECT COUNT(*) as c FROM compiler_executions WHERE exit_code != 0').get() as { c: number }).c;
    const totalProjects = (db.prepare('SELECT COUNT(*) as c FROM projects').get() as { c: number }).c;
    const totalExperiments = (db.prepare('SELECT COUNT(*) as c FROM ml_experiments').get() as { c: number }).c;
    const totalApiCalls = (db.prepare('SELECT COUNT(*) as c FROM api_history').get() as { c: number }).c;

    const recentExecutions = db
      .prepare('SELECT id, language, exit_code, runtime_ms, provider, created_at FROM compiler_executions ORDER BY created_at DESC LIMIT 20')
      .all();
    const auditLogs = db.prepare('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 30').all();
    const featureFlags = db.prepare('SELECT * FROM feature_flags').all();

    res.json({
      stats: {
        totalUsers,
        totalExecutions,
        failedExecutions,
        totalProjects,
        totalExperiments,
        totalApiCalls,
      },
      users,
      recentExecutions,
      auditLogs,
      featureFlags,
      systemHealth: {
        uptimeSeconds: Math.round(process.uptime()),
        memoryMb: Math.round(process.memoryUsage().rss / (1024 * 1024)),
        nodeVersion: process.version,
      },
    });
  });

  app.patch('/api/admin/users/:id', requireAdmin, (req: AuthRequest, res) => {
    const { role, plan } = req.body as { role?: 'user' | 'admin'; plan?: 'free' | 'pro' | 'team' };
    if (role && !['user', 'admin'].includes(role)) {
      res.status(400).json({ error: 'Invalid role.' });
      return;
    }
    if (plan && !['free', 'pro', 'team'].includes(plan)) {
      res.status(400).json({ error: 'Invalid plan.' });
      return;
    }
    db.prepare('UPDATE users SET role = COALESCE(?, role), plan = COALESCE(?, plan), updated_at = ? WHERE id = ?').run(
      role ?? null,
      plan ?? null,
      new Date().toISOString(),
      req.params.id
    );
    logAudit(req.authUser!.id, 'ADMIN_UPDATED_USER', req.params.id, { role, plan }, req.ip ?? '');
    res.json({ ok: true });
  });

  app.patch('/api/admin/feature-flags/:key', requireAdmin, (req: AuthRequest, res) => {
    const { enabled } = req.body as { enabled?: boolean };
    db.prepare('UPDATE feature_flags SET enabled = ?, updated_at = ? WHERE key = ?').run(
      enabled ? 1 : 0,
      new Date().toISOString(),
      req.params.key
    );
    logAudit(req.authUser!.id, 'FEATURE_FLAG_UPDATED', req.params.key, { enabled }, req.ip ?? '');
    res.json({ ok: true });
  });

  // --- Vite Dev / Production Static Serving ---
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Devlopers Library server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
