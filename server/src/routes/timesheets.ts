import { Router } from 'express';
import { DEFAULT_TENANT, insert, query, queryOne } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { requirePermission } from '../middleware/rbac.js';
import { isManagerOf } from '../lib/team.js';

const router = Router();

function weekStart(d = new Date()) {
  const x = new Date(d);
  const day = x.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  x.setDate(x.getDate() + diff);
  return x.toISOString().slice(0, 10);
}

function isElevated(role: string) {
  return role === 'admin' || role === 'hr';
}

async function canViewTimesheet(actorId: string, actorRole: string, ownerUserId: string): Promise<boolean> {
  if (actorId === ownerUserId) return true;
  if (isElevated(actorRole)) return true;
  if (actorRole === 'manager') return isManagerOf(actorId, ownerUserId);
  return false;
}

router.get('/', requireAuth, requirePermission('attendance', 'read'), async (req, res) => {
  const role = req.appUser!.role;
  let rows;
  if (isElevated(role)) {
    rows = await query('SELECT * FROM timesheets WHERE tenant_id = $1 ORDER BY week_start DESC', [DEFAULT_TENANT]);
  } else if (role === 'manager') {
    rows = await query(
      `SELECT t.* FROM timesheets t
       INNER JOIN employees e ON e.user_id = t.user_id AND e.tenant_id = t.tenant_id
       WHERE t.tenant_id = $1 AND e.manager_user_id = $2
       ORDER BY t.week_start DESC`,
      [DEFAULT_TENANT, req.user!.sub],
    );
  } else {
    rows = await query('SELECT * FROM timesheets WHERE tenant_id = $1 AND user_id = $2 ORDER BY week_start DESC', [
      DEFAULT_TENANT,
      req.user!.sub,
    ]);
  }
  res.json({ timesheets: rows });
});

router.get('/:id', requireAuth, requirePermission('attendance', 'read'), async (req, res) => {
  const sheet = await queryOne<{ user_id: string }>('SELECT * FROM timesheets WHERE id = $1 AND tenant_id = $2', [
    req.params.id,
    DEFAULT_TENANT,
  ]);
  if (!sheet) return res.status(404).json({ error: 'Not found' });
  const ok = await canViewTimesheet(req.user!.sub, req.appUser!.role, String(sheet.user_id));
  if (!ok) return res.status(403).json({ error: 'Forbidden' });
  const entries = await query('SELECT * FROM timesheet_entries WHERE timesheet_id = $1 ORDER BY work_date', [req.params.id]);
  res.json({ timesheet: sheet, entries });
});

router.post('/', requireAuth, requirePermission('attendance', 'create'), async (req, res) => {
  const ws = req.body.weekStart || weekStart();
  const existing = await queryOne<{ id: number }>(
    'SELECT id FROM timesheets WHERE tenant_id = $1 AND user_id = $2 AND week_start = $3',
    [DEFAULT_TENANT, req.user!.sub, ws],
  );
  if (existing) {
    return res.status(201).json({ id: existing.id });
  }
  const id = await insert(
    `INSERT INTO timesheets (tenant_id, user_id, week_start, status) VALUES ($1,$2,$3,'draft')`,
    [DEFAULT_TENANT, req.user!.sub, ws],
  );
  res.status(201).json({ id });
});

router.post('/:id/entries', requireAuth, requirePermission('attendance', 'create'), async (req, res) => {
  const sheet = await queryOne('SELECT * FROM timesheets WHERE id = $1', [req.params.id]);
  if (!sheet || sheet.user_id !== req.user!.sub) return res.status(404).json({ error: 'Not found' });
  if (['submitted', 'approved', 'locked'].includes(sheet.status as string)) {
    return res.status(400).json({ error: 'Timesheet is locked' });
  }

  const { workDate, hours, notes } = req.body || {};
  await query(
    `INSERT INTO timesheet_entries (tenant_id, timesheet_id, work_date, hours, notes)
     VALUES ($1,$2,$3,$4,$5)
     ON DUPLICATE KEY UPDATE hours = VALUES(hours), notes = VALUES(notes)`,
    [DEFAULT_TENANT, req.params.id, workDate, hours ?? 0, notes ?? null],
  );
  const [sumRow] = await query<{ total: number | string }>(
    'SELECT COALESCE(SUM(hours),0) AS total FROM timesheet_entries WHERE timesheet_id = $1',
    [req.params.id],
  );
  const total = Number(sumRow?.total ?? 0);
  await query('UPDATE timesheets SET total_hours = $1 WHERE id = $2', [total, req.params.id]);
  res.json({ ok: true, totalHours: total });
});

router.post('/:id/submit', requireAuth, requirePermission('attendance', 'create'), async (req, res) => {
  const sheet = await queryOne('SELECT * FROM timesheets WHERE id = $1', [req.params.id]);
  if (!sheet || sheet.user_id !== req.user!.sub) return res.status(404).json({ error: 'Not found' });
  await query(`UPDATE timesheets SET status = 'submitted', submitted_at = NOW() WHERE id = $1`, [req.params.id]);
  res.json({ ok: true });
});

router.post('/:id/approve', requireAuth, requirePermission('attendance', 'approve'), async (req, res) => {
  const sheet = await queryOne<{ user_id: string }>('SELECT * FROM timesheets WHERE id = $1 AND tenant_id = $2', [
    req.params.id,
    DEFAULT_TENANT,
  ]);
  if (!sheet) return res.status(404).json({ error: 'Not found' });
  const ok = await canViewTimesheet(req.user!.sub, req.appUser!.role, String(sheet.user_id));
  if (!ok) return res.status(403).json({ error: 'Forbidden' });
  const { approve, comment } = req.body || {};
  await query(
    `UPDATE timesheets SET status = $1, reviewed_by = $2, reviewed_at = NOW(), review_comment = $3 WHERE id = $4`,
    [approve ? 'approved' : 'rejected', req.user!.sub, comment ?? null, req.params.id],
  );
  res.json({ ok: true });
});

router.post('/:id/lock', requireAuth, requirePermission('attendance', 'approve'), async (req, res) => {
  const sheet = await queryOne<{ user_id: string }>('SELECT * FROM timesheets WHERE id = $1 AND tenant_id = $2', [
    req.params.id,
    DEFAULT_TENANT,
  ]);
  if (!sheet) return res.status(404).json({ error: 'Not found' });
  if (!isElevated(req.appUser!.role)) {
    const ok = await isManagerOf(req.user!.sub, String(sheet.user_id));
    if (!ok) return res.status(403).json({ error: 'Forbidden' });
  }
  await query(`UPDATE timesheets SET status = 'locked' WHERE id = $1`, [req.params.id]);
  res.json({ ok: true });
});

export default router;
