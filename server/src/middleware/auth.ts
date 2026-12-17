import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import type { Role } from '../lib/permissions.js';
import type { PermissionSet } from '../lib/permissions.js';
import { getFullUser } from '../lib/users.js';

export const COOKIE = 'hrflow_token';

function jwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (secret && secret.trim()) return secret;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET must be set in production');
  }
  return 'dev-secret-change-me';
}

export interface AuthUser {
  sub: string;
  role: Role;
  email: string;
  name?: string;
  permissions?: PermissionSet;
  isSuperAdmin?: boolean;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser | null;
      appUser?: Awaited<ReturnType<typeof getFullUser>>;
    }
  }
}

export function signToken(payload: { id: string; role: Role; email: string }, rememberMe = false) {
  return jwt.sign(
    { sub: payload.id, role: payload.role, email: payload.email },
    jwtSecret(),
    { expiresIn: rememberMe ? '30d' : '12h' },
  );
}

export function authMiddleware(req: Request, res: Response, next: NextFunction) {
  const token = req.cookies?.[COOKIE];
  if (!token) {
    req.user = null;
    return next();
  }
  try {
    const decoded = jwt.verify(token, jwtSecret()) as AuthUser;
    req.user = { sub: decoded.sub, role: decoded.role, email: decoded.email };
    next();
  } catch {
    res.clearCookie(COOKIE);
    req.user = null;
    next();
  }
}

export async function attachUser(req: Request, res: Response, next: NextFunction) {
  if (!req.user?.sub) return next();
  try {
    const full = await getFullUser(req.user.sub);
    if (!full || !full.active) {
      clearAuthCookie(res);
      req.user = null;
      req.appUser = undefined;
      return next();
    }
    // Prefer live DB role / permissions over stale JWT claims
    req.appUser = full;
    req.user.role = full.role;
    req.user.email = full.email;
    req.user.name = full.name;
    req.user.permissions = full.permissions;
    req.user.isSuperAdmin = full.isSuperAdmin;
    next();
  } catch (err) {
    next(err);
  }
}

/** Paths allowed while must_change_password is set. */
const MUST_CHANGE_ALLOW = new Set([
  '/api/auth/me',
  '/api/auth/logout',
  '/api/auth/change-password',
  '/api/health',
]);

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (!req.user?.sub) return res.status(401).json({ error: 'Unauthorized' });
  if (!req.appUser || !req.appUser.active) {
    clearAuthCookie(res);
    return res.status(401).json({ error: 'Unauthorized' });
  }
  if (req.appUser.mustChangePassword) {
    const pathOnly = (req.originalUrl || req.url || '').split('?')[0];
    if (!MUST_CHANGE_ALLOW.has(pathOnly)) {
      return res.status(403).json({ error: 'Password change required', mustChangePassword: true });
    }
  }
  next();
}

export function setAuthCookie(res: Response, token: string, rememberMe = false) {
  const maxAge = rememberMe ? 30 * 24 * 60 * 60 * 1000 : 12 * 60 * 60 * 1000;
  res.cookie(COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge,
  });
}

export function clearAuthCookie(res: Response) {
  res.clearCookie(COOKIE, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
  });
}
