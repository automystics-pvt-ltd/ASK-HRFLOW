import { describe, it, before } from 'node:test';
import assert from 'node:assert/strict';

const BASE = process.env.API_BASE || 'http://127.0.0.1:3001';

async function login(email: string, password = 'demo123') {
  const res = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const setCookie = res.headers.getSetCookie?.() ?? [];
  const cookie =
    setCookie.map((c) => c.split(';')[0]).join('; ') || (res.headers.get('set-cookie') || '').split(';')[0];
  const body = await res.json();
  assert.equal(res.status, 200, `login failed for ${email}: ${JSON.stringify(body)}`);
  return { cookie, user: body.user as { id: string; role: string; isSuperAdmin?: boolean } };
}

function auth(cookie: string): HeadersInit {
  return { Cookie: cookie, 'Content-Type': 'application/json' };
}

describe('Super Admin authority', () => {
  let admin: { cookie: string; user: { id: string; isSuperAdmin?: boolean } };

  before(async () => {
    const health = await fetch(`${BASE}/api/health`);
    assert.equal(health.status, 200);
    admin = await login('alvi@automystics.com');
  });

  it('platform owner is elevated Super Admin with full access modules', async () => {
    assert.equal(admin.user.isSuperAdmin, true);
    const access = admin.user as { permissions?: Record<string, string[]> };
    // permissions may be on user from login
    const me = await fetch(`${BASE}/api/auth/me`, { headers: auth(admin.cookie) });
    assert.equal(me.status, 200);
    const body = await me.json();
    assert.equal(body.user.isSuperAdmin, true);
    assert.equal(body.user.role, 'admin');
    const perms = body.user.permissions || {};
    for (const mod of ['access', 'audit', 'login-activity', 'employees', 'payroll']) {
      assert.ok((perms[mod] || []).includes('read'), `missing read on ${mod}`);
    }
  });

  it('super admin can list all users without team assignment', async () => {
    const res = await fetch(`${BASE}/api/access/users`, { headers: auth(admin.cookie) });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.ok(Array.isArray(body.users));
    assert.ok(body.users.length >= 1);
    assert.ok(body.users.some((u: { isSuperAdmin?: boolean }) => u.isSuperAdmin));
  });
});
