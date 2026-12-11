import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { argon2idAsync } from '@noble/hashes/argon2.js';
import { db } from './db.ts';

const EPHEMERAL_SECRET = crypto.randomBytes(32).toString('hex');
function getSessionSecret(): string {
  return process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : EPHEMERAL_SECRET;
}

export const SESSION_COOKIE_NAME = 'katta_session';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: 'user' | 'admin';
  plan: 'free' | 'pro' | 'team';
}

export interface AuthRequest extends Request {
  authUser?: AuthUser;
}

/**
 * Hash a password using Argon2id (t=2, m=19456 KiB, p=1, 32-byte key) with 16-byte random salt.
 */
export async function hashPasswordArgon2id(password: string): Promise<string> {
  const salt = crypto.randomBytes(16);
  const hashBytes = await argon2idAsync(
    new TextEncoder().encode(password),
    salt,
    { t: 2, m: 19456, p: 1, dkLen: 32 }
  );
  return `argon2id$v=19$m=19456,t=2,p=1$${salt.toString('base64')}$${Buffer.from(hashBytes).toString('base64')}`;
}

export async function verifyPasswordArgon2id(password: string, storedHash: string): Promise<boolean> {
  const parts = storedHash.split('$');
  if (parts.length !== 5 || parts[0] !== 'argon2id') {
    return false;
  }
  const salt = Buffer.from(parts[3], 'base64');
  const expected = Buffer.from(parts[4], 'base64');
  const derived = await argon2idAsync(
    new TextEncoder().encode(password),
    salt,
    { t: 2, m: 19456, p: 1, dkLen: expected.length }
  );
  const derivedBuf = Buffer.from(derived);
  if (derivedBuf.length !== expected.length) return false;
  return crypto.timingSafeEqual(derivedBuf, expected);
}

export function hashToken(token: string): string {
  return crypto.createHmac('sha256', getSessionSecret()).update(token).digest('hex');
}

export function createSession(userId: string, ip: string, userAgent: string): { token: string; expiresAt: string } {
  const token = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashToken(token);
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  db.prepare(
    'INSERT INTO sessions (id, user_id, token_hash, expires_at, ip, user_agent, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
  ).run(crypto.randomUUID(), userId, tokenHash, expiresAt, ip, userAgent.slice(0, 250), new Date().toISOString());
  return { token, expiresAt };
}

export function setSessionCookie(res: Response, token: string): void {
  const isHttps = Boolean(process.env.APP_URL?.startsWith('https://'));
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${7 * 24 * 60 * 60}`,
    isHttps ? 'SameSite=None; Secure; Partitioned' : 'SameSite=Lax',
  ];
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function clearSessionCookie(res: Response): void {
  const isHttps = Boolean(process.env.APP_URL?.startsWith('https://'));
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
    isHttps ? 'SameSite=None; Secure; Partitioned' : 'SameSite=Lax',
  ];
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function extractToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return bearer;
  }
  const cookieHeader = req.headers.cookie;
  if (cookieHeader) {
    const cookies = cookieHeader.split(';');
    for (const c of cookies) {
      const [k, ...rest] = c.trim().split('=');
      if (k === SESSION_COOKIE_NAME) {
        return decodeURIComponent(rest.join('='));
      }
    }
  }
  return null;
}

export function resolveSessionUser(req: Request): AuthUser | null {
  const token = extractToken(req);
  if (!token) return null;
  const tokenHash = hashToken(token);
  const row = db
    .prepare(
      `SELECT u.id, u.email, u.name, u.role, u.plan, s.expires_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ?`
    )
    .get(tokenHash) as (AuthUser & { expires_at: string }) | undefined;

  if (!row) return null;
  if (new Date(row.expires_at).getTime() < Date.now()) {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
    return null;
  }
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    role: row.role,
    plan: row.plan,
  };
}

export function optionalAuth(req: AuthRequest, _res: Response, next: NextFunction): void {
  req.authUser = resolveSessionUser(req) ?? undefined;
  next();
}

export function requireAuth(req: AuthRequest, res: Response, next: NextFunction): void {
  const user = resolveSessionUser(req);
  if (!user) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  req.authUser = user;
  next();
}

export function requireAdmin(req: AuthRequest, res: Response, next: NextFunction): void {
  const user = resolveSessionUser(req);
  if (!user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  if (user.role !== 'admin') {
    res.status(403).json({ error: 'Administrator privileges required.' });
    return;
  }
  req.authUser = user;
  next();
}

export function verifyCsrfOrigin(req: Request, res: Response, next: NextFunction): void {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    next();
    return;
  }
  const origin = req.headers.origin;
  if (!origin) {
    next();
    return;
  }
  const host = (req.headers['x-forwarded-host'] as string) || req.headers.host || '';
  try {
    const parsedOrigin = new URL(origin);
    if (host && parsedOrigin.host !== host && !req.headers['x-requested-with']) {
      res.status(403).json({ error: 'Cross-origin request rejected.' });
      return;
    }
  } catch {
    res.status(403).json({ error: 'Invalid Origin header.' });
    return;
  }
  next();
}

/**
 * SSRF protection: validates outbound URLs before server-side fetch.
 */
export function validateSafeExternalUrl(rawUrl: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('Invalid URL format.');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only http:// and https:// URLs are permitted.');
  }

  const hostname = parsed.hostname.toLowerCase();
  const blockedHosts = ['localhost', '0.0.0.0', '127.0.0.1', '::1', '[::1]', 'metadata.google.internal'];
  if (blockedHosts.includes(hostname) || hostname.endsWith('.local') || hostname.endsWith('.internal')) {
    throw new Error('Requests to local or internal network hosts are blocked.');
  }

  // Block IPv4 private / link-local ranges
  const ipv4Match = hostname.match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)$/);
  if (ipv4Match) {
    const a = Number(ipv4Match[1]);
    const b = Number(ipv4Match[2]);
    if (
      a === 10 ||
      a === 127 ||
      a === 0 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168)
    ) {
      throw new Error('Requests to private or link-local IP addresses are blocked.');
    }
  }

  return parsed;
}
