import { Router } from 'express'
import { query, withTransaction } from '../db/pool.js'
import { authenticate, requireRoles } from '../middleware/auth.js'
import { asyncHandler } from '../middleware/errorHandler.js'
import { buildRbacScope, departmentScope } from '../types/index.js'
import { writeAuditLog } from '../services/audit.service.js'
import { nextTicketNumber } from '../services/sequence.service.js'
import { createNotification } from '../services/escalation.service.js'

const router = Router()
router.use(authenticate)

async function computeSlaDue(priority: string, businessUnitId?: string): Promise<Date> {
  const { rows } = await query(
    `SELECT response_time_hours FROM sla_policies
     WHERE priority = $1 AND (business_unit_id = $2 OR business_unit_id IS NULL)
     ORDER BY business_unit_id NULLS LAST LIMIT 1`,
    [priority, businessUnitId ?? null],
  )
  const hours = rows[0]?.response_time_hours ?? 24
  return new Date(Date.now() + hours * 60 * 60 * 1000)
}

router.post('/tickets', asyncHandler(async (req, res) => {
  const { subject, description, category, priority, raisedByCustomerId, assignedTo, businessUnitId } = req.body
  const result = await withTransaction(async (client) => {
    const ticketNumber = await nextTicketNumber(client)
    const slaDue = await computeSlaDue(priority ?? 'medium', businessUnitId)
    const { rows } = await client.query(
      `INSERT INTO tickets (ticket_number, subject, description, category, priority, raised_by_customer_id, raised_by_user_id, assigned_to, business_unit_id, department_id, sla_due_at, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING *`,
      [ticketNumber, subject, description, category ?? 'general', priority ?? 'medium', raisedByCustomerId, req.user!.id, assignedTo, businessUnitId, req.user!.departmentId, slaDue, req.user!.id],
    )
    if (assignedTo) {
      await createNotification(client, { userId: assignedTo, type: 'ticket_assigned', message: `Assigned: ${ticketNumber}`, relatedTable: 'tickets', relatedId: rows[0].id, createdBy: req.user!.id })
    }
    await writeAuditLog(client, { tableName: 'tickets', recordId: rows[0].id, action: 'create', changedBy: req.user!.id, newValues: rows[0], ipAddress: req.ip })
    return rows[0]
  })
  res.status(201).json(result)
}))

router.get('/tickets', asyncHandler(async (req, res) => {
  const scope = buildRbacScope(req.user!)
  const { clause, params } = departmentScope(scope, 't')
  const { status, priority, overdue } = req.query
  let sql = `SELECT t.*, c.name AS customer_name, u.name AS assigned_to_name FROM tickets t
             LEFT JOIN customers c ON c.id = t.raised_by_customer_id
             LEFT JOIN users u ON u.id = t.assigned_to
             WHERE t.deleted_at IS NULL AND ${clause}`
  const queryParams = [...params]
  if (status) { sql += ` AND t.status = $${queryParams.length + 1}`; queryParams.push(String(status)) }
  if (priority) { sql += ` AND t.priority = $${queryParams.length + 1}`; queryParams.push(String(priority)) }
  if (overdue === 'true') { sql += ` AND t.sla_due_at < NOW() AND t.status NOT IN ('resolved','closed')` }
  if (req.query.assigned_to === 'me') { sql += ` AND t.assigned_to = $${queryParams.length + 1}`; queryParams.push(scope.userId) }
  sql += ` ORDER BY t.sla_due_at ASC NULLS LAST LIMIT 200`
  const { rows } = await query(sql, queryParams)
  res.json({ data: rows })
}))

router.get('/tickets/:id', asyncHandler(async (req, res) => {
  const { rows } = await query(`SELECT * FROM tickets WHERE id = $1 AND deleted_at IS NULL`, [req.params.id])
  if (!rows[0]) { res.status(404).json({ error: 'Not found' }); return }
  const { rows: comments } = await query(
    `SELECT tc.*, u.name AS author_name FROM ticket_comments tc
     JOIN users u ON u.id = tc.commented_by WHERE tc.ticket_id = $1 ORDER BY tc.created_at`,
    [req.params.id],
  )
  res.json({ ...rows[0], comments })
}))

router.patch('/tickets/:id', asyncHandler(async (req, res) => {
  const { status, priority, assignedTo } = req.body
  const result = await withTransaction(async (client) => {
    const { rows: old } = await client.query(`SELECT * FROM tickets WHERE id = $1`, [req.params.id])
    let slaDue = old[0]?.sla_due_at
    if (priority && priority !== old[0]?.priority) {
      slaDue = await computeSlaDue(priority, old[0]?.business_unit_id)
    }
    const { rows } = await client.query(
      `UPDATE tickets SET status = COALESCE($1, status), priority = COALESCE($2, priority),
       assigned_to = COALESCE($3, assigned_to), sla_due_at = COALESCE($4, sla_due_at),
       resolved_at = CASE WHEN $1 IN ('resolved','closed') THEN NOW() ELSE resolved_at END,
       updated_at = NOW() WHERE id = $5 RETURNING *`,
      [status, priority, assignedTo, slaDue, req.params.id],
    )
    await writeAuditLog(client, { tableName: 'tickets', recordId: req.params.id as string, action: 'update', changedBy: req.user!.id, oldValues: old[0], newValues: rows[0], ipAddress: req.ip })
    return rows[0]
  })
  res.json(result)
}))

router.post('/tickets/:id/comments', asyncHandler(async (req, res) => {
  const { comment, isInternalNote } = req.body
  const { rows } = await query(
    `INSERT INTO ticket_comments (ticket_id, comment, is_internal_note, commented_by, created_by)
     VALUES ($1,$2,$3,$4,$5) RETURNING *`,
    [req.params.id, comment, isInternalNote ?? false, req.user!.id, req.user!.id],
  )
  res.status(201).json(rows[0])
}))

router.get('/kb/articles', asyncHandler(async (req, res) => {
  const { search, category } = req.query
  let sql = `SELECT id, title, category, tags, is_published, view_count, created_at, updated_at FROM knowledge_base_articles WHERE deleted_at IS NULL AND is_published = TRUE`
  const params: string[] = []
  if (category) { sql += ` AND category = $${params.length + 1}`; params.push(String(category)) }
  if (search) { sql += ` AND (title ILIKE $${params.length + 1} OR content ILIKE $${params.length + 1})`; params.push(`%${search}%`) }
  const { rows } = await query(sql, params)
  res.json({ data: rows })
}))

router.post('/kb/articles', requireRoles('admin', 'director', 'hod', 'staff'), asyncHandler(async (req, res) => {
  const { title, content, category, tags, isPublished } = req.body
  const { rows } = await query(
    `INSERT INTO knowledge_base_articles (title, content, category, tags, is_published, created_by)
     VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
    [title, content, category, tags ?? [], isPublished ?? false, req.user!.id],
  )
  res.status(201).json(rows[0])
}))

router.get('/helpdesk/dashboard', asyncHandler(async (_req, res) => {
  const { rows: open } = await query(`SELECT COUNT(*)::int AS n FROM tickets WHERE status IN ('open','in_progress') AND deleted_at IS NULL`)
  const { rows: sla } = await query(
    `SELECT COUNT(*)::int AS breached FROM tickets WHERE sla_due_at < NOW() AND status NOT IN ('resolved','closed') AND deleted_at IS NULL`,
  )
  const { rows: total } = await query(`SELECT COUNT(*)::int AS n FROM tickets WHERE deleted_at IS NULL`)
  const compliance = total[0].n > 0 ? (((total[0].n - sla[0].breached) / total[0].n) * 100).toFixed(1) : '100'
  res.json({ openTickets: open[0].n, slaCompliancePercent: compliance, slaBreaches: sla[0].breached })
}))

router.get('/helpdesk/sla-breaches', asyncHandler(async (_req, res) => {
  const { rows } = await query(
    `SELECT * FROM tickets WHERE sla_due_at < NOW() AND status NOT IN ('resolved','closed') AND deleted_at IS NULL ORDER BY sla_due_at`,
  )
  res.json({ data: rows })
}))

export default router
