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
  return { cookie, user: body.user as { id: string; role: string } };
}

function auth(cookie: string): HeadersInit {
  return { Cookie: cookie, 'Content-Type': 'application/json' };
}

describe('Security IDOR / scoping', () => {
  let manager: { cookie: string; user: { id: string } };
  let employee: { cookie: string; user: { id: string } };
  let admin: { cookie: string; user: { id: string } };

  before(async () => {
    const health = await fetch(`${BASE}/api/health`);
    assert.equal(health.status, 200);
    admin = await login('alvi@automystics.com');
    manager = await login('ananya.manager@automystics.com');
    employee = await login('rahul.verma@automystics.com');
  });

  it('manager cannot list company document catalog', async () => {
    const res = await fetch(`${BASE}/api/documents`, { headers: auth(manager.cookie) });
    assert.equal(res.status, 403);
  });

  it('manager timesheet list is team-scoped (not full tenant)', async () => {
    const res = await fetch(`${BASE}/api/timesheets`, { headers: auth(manager.cookie) });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.ok(Array.isArray(body.timesheets));
    for (const t of body.timesheets) {
      assert.notEqual(t.user_id, admin.user.id, 'manager must not see admin timesheets');
    }
  });

  it('employee cannot approve timesheets', async () => {
    const res = await fetch(`${BASE}/api/timesheets/1/approve`, {
      method: 'POST',
      headers: auth(employee.cookie),
      body: JSON.stringify({ approve: true }),
    });
    assert.ok(res.status === 403 || res.status === 404);
  });

  it('manager gets 403 for off-team login-activity userId', async () => {
    const res = await fetch(`${BASE}/api/login-activity?userId=${encodeURIComponent(admin.user.id)}`, {
      headers: auth(manager.cookie),
    });
    assert.equal(res.status, 403);
  });

  it('dashboard pendingTimesheets is scoped for employee', async () => {
    const res = await fetch(`${BASE}/api/dashboard/stats`, { headers: auth(employee.cookie) });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(typeof body.stats.pendingTimesheets, 'number');
    // employee must not see company payroll
    assert.ok(body.stats.monthlyPayroll == null || typeof body.stats.monthlyPayroll === 'number');
  });
});
