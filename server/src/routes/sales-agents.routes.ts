import { Router } from 'express'
import { query, withTransaction } from '../db/pool.js'
import { authenticate, requireRoles } from '../middleware/auth.js'
import { asyncHandler } from '../middleware/errorHandler.js'
import { writeAuditLog } from '../services/audit.service.js'

const router = Router()
router.use(authenticate)

function validateSplitConfig(config: Record<string, unknown>): string | null {
  if (config.splits) {
    const splits = config.splits as { percent: number }[]
    const total = splits.reduce((s, x) => s + Number(x.percent), 0)
    if (Math.abs(total - 100) > 0.01) return 'Split percentages must sum to 100'
  }
  return null
}

router.get('/agents', asyncHandler(async (req, res) => {
  const { business_unit, status } = req.query
  let sql = `SELECT a.*, u.name, u.email,
             (SELECT COUNT(*)::int FROM leads l WHERE l.assigned_agent_id = a.user_id AND l.deleted_at IS NULL) AS leads_assigned
             FROM agents a JOIN users u ON u.id = a.user_id WHERE a.deleted_at IS NULL`
  const params: string[] = []
  if (business_unit) { sql += ` AND a.business_unit_id = $${params.length + 1}`; params.push(String(business_unit)) }
  if (status) { sql += ` AND a.status = $${params.length + 1}`; params.push(String(status)) }
  sql += ` ORDER BY u.name`
  const { rows } = await query(sql, params)
  res.json({ data: rows })
}))

router.post('/agents', requireRoles('admin', 'director', 'hod'), asyncHandler(async (req, res) => {
  const { userId, businessUnitId, agentType, territory, status } = req.body
  const { rows } = await query(
    `INSERT INTO agents (user_id, business_unit_id, agent_type, territory, status, onboarded_at, created_by)
     VALUES ($1,$2,$3,$4,$5,CURRENT_TIMESTAMP,$6) RETURNING *`,
    [userId, businessUnitId, agentType ?? 'full_time', territory, status ?? 'active', req.user!.id],
  )
  res.status(201).json(rows[0])
}))

router.patch('/agents/:id', requireRoles('admin', 'director', 'hod'), asyncHandler(async (req, res) => {
  const { territory, status, agentType, isActive } = req.body
  const { rows } = await query(
    `UPDATE agents SET territory = COALESCE($1,territory), status = COALESCE($2,status),
     agent_type = COALESCE($3,agent_type), is_active = COALESCE($4,is_active), updated_at = NOW()
     WHERE id = $5 RETURNING *`,
    [territory, status, agentType, isActive, req.params.id],
  )
  res.json(rows[0])
}))

router.get('/commission-structures', asyncHandler(async (req, res) => {
  const { agent_id } = req.query
  let sql = `SELECT cs.*, u.name AS agent_name FROM commission_structures cs
             LEFT JOIN agents a ON a.id = cs.agent_id LEFT JOIN users u ON u.id = a.user_id
             WHERE cs.deleted_at IS NULL`
  const params: string[] = []
  if (agent_id) { sql += ` AND cs.agent_id = $${params.length + 1}`; params.push(String(agent_id)) }
  const { rows } = await query(sql, params)
  res.json({ data: rows })
}))

router.post('/commission-structures', requireRoles('admin', 'director', 'hod'), asyncHandler(async (req, res) => {
  const { agentId, productCategory, modelType, config, effectiveFrom, effectiveTo } = req.body
  const err = validateSplitConfig(config ?? {})
  if (err) { res.status(400).json({ error: err }); return }
  const { rows } = await query(
    `INSERT INTO commission_structures (agent_id, product_category, model_type, config, effective_from, effective_to, created_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
    [agentId, productCategory, modelType, JSON.stringify(config ?? {}), effectiveFrom ?? new Date().toISOString().slice(0, 10), effectiveTo, req.user!.id],
  )
  res.status(201).json(rows[0])
}))

router.get('/commissions', asyncHandler(async (req, res) => {
  const { agent_id, status, period } = req.query
  let sql = `SELECT c.*, u.name AS agent_name, o.stage AS opportunity_stage
             FROM commissions c
             JOIN agents a ON a.id = c.agent_id JOIN users u ON u.id = a.user_id
             JOIN opportunities o ON o.id = c.opportunity_id
             WHERE c.deleted_at IS NULL`
  const params: string[] = []
  if (agent_id) { sql += ` AND c.agent_id = $${params.length + 1}`; params.push(String(agent_id)) }
  if (status) { sql += ` AND c.status = $${params.length + 1}`; params.push(String(status)) }
  if (period) { sql += ` AND TO_CHAR(c.calculated_at, 'YYYY-MM') = $${params.length + 1}`; params.push(String(period)) }
  if (req.user!.role === 'staff') {
    const { rows: agentRows } = await query(`SELECT id FROM agents WHERE user_id = $1`, [req.user!.id])
    if (agentRows[0]) { sql += ` AND c.agent_id = $${params.length + 1}`; params.push(agentRows[0].id) }
  }
  sql += ` ORDER BY c.calculated_at DESC`
  const { rows } = await query(sql, params)
  res.json({ data: rows })
}))

router.post('/commissions/:id/dispute', asyncHandler(async (req, res) => {
  const { reason } = req.body
  if (!reason?.trim()) { res.status(400).json({ error: 'reason required' }); return }
  const result = await withTransaction(async (client) => {
    await client.query(`UPDATE commissions SET status = 'disputed', updated_at = NOW() WHERE id = $1`, [req.params.id])
    const { rows } = await client.query(
      `INSERT INTO commission_disputes (commission_id, raised_by, reason, created_by) VALUES ($1,$2,$3,$2) RETURNING *`,
      [req.params.id, req.user!.id, reason],
    )
    return rows[0]
  })
  res.status(201).json(result)
}))

router.patch('/commissions/:id/approve', requireRoles('admin', 'director', 'hod'), asyncHandler(async (req, res) => {
  const { rows } = await query(
    `UPDATE commissions SET status = 'approved', updated_at = NOW() WHERE id = $1 AND status IN ('calculated','disputed') RETURNING *`,
    [req.params.id],
  )
  res.json(rows[0] ?? { error: 'Not found' })
}))

router.get('/commission-payouts', asyncHandler(async (req, res) => {
  const { agent_id } = req.query
  let sql = `SELECT cp.*, u.name AS agent_name FROM commission_payouts cp
             JOIN agents a ON a.id = cp.agent_id JOIN users u ON u.id = a.user_id WHERE cp.deleted_at IS NULL`
  const params: string[] = []
  if (agent_id) { sql += ` AND cp.agent_id = $${params.length + 1}`; params.push(String(agent_id)) }
  const { rows } = await query(sql, params)
  res.json({ data: rows })
}))

router.post('/commission-payouts', requireRoles('admin', 'director'), asyncHandler(async (req, res) => {
  const { agentId, periodStart, periodEnd, commissionIds } = req.body
  const { rows: sumRows } = await query(
    `SELECT COALESCE(SUM(commission_amount),0) AS total, MAX(currency) AS currency FROM commissions
     WHERE id = ANY($1::uuid[]) AND status = 'approved'`,
    [commissionIds],
  )
  const { rows } = await query(
    `INSERT INTO commission_payouts (agent_id, period_start, period_end, total_amount, currency, commission_ids, created_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
    [agentId, periodStart, periodEnd, sumRows[0].total, sumRows[0].currency ?? 'KES', commissionIds, req.user!.id],
  )
  res.status(201).json(rows[0])
}))

router.patch('/commission-payouts/:id/process', requireRoles('admin', 'director'), asyncHandler(async (req, res) => {
  const result = await withTransaction(async (client) => {
    const { rows: payoutRows } = await client.query(`SELECT * FROM commission_payouts WHERE id = $1`, [req.params.id])
    const payout = payoutRows[0]
    if (!payout) throw Object.assign(new Error('Not found'), { status: 404 })
    await client.query(`UPDATE commission_payouts SET status = 'processed', updated_at = NOW() WHERE id = $1`, [req.params.id])
    await client.query(`UPDATE commissions SET status = 'paid', updated_at = NOW() WHERE id = ANY($1::uuid[])`, [payout.commission_ids])
    return payout
  })
  res.json(result)
}))

router.get('/lead-assignment-rules', asyncHandler(async (req, res) => {
  const { business_unit } = req.query
  let sql = `SELECT * FROM lead_assignment_rules WHERE deleted_at IS NULL`
  const params: string[] = []
  if (business_unit) { sql += ` AND business_unit_id = $${params.length + 1}`; params.push(String(business_unit)) }
  sql += ` ORDER BY priority_order`
  const { rows } = await query(sql, params)
  res.json({ data: rows })
}))

router.post('/lead-assignment-rules', requireRoles('admin', 'director', 'hod'), asyncHandler(async (req, res) => {
  const { businessUnitId, ruleType, config, priorityOrder, isActive } = req.body
  const { rows } = await query(
    `INSERT INTO lead_assignment_rules (business_unit_id, rule_type, config, priority_order, is_active, created_by)
     VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
    [businessUnitId, ruleType, JSON.stringify(config ?? {}), priorityOrder ?? 0, isActive ?? true, req.user!.id],
  )
  res.status(201).json(rows[0])
}))

router.patch('/lead-assignment-rules/:id', requireRoles('admin', 'director', 'hod'), asyncHandler(async (req, res) => {
  const { config, priorityOrder, isActive } = req.body
  const { rows } = await query(
    `UPDATE lead_assignment_rules SET config = COALESCE($1,config), priority_order = COALESCE($2,priority_order),
     is_active = COALESCE($3,is_active), updated_at = NOW() WHERE id = $4 RETURNING *`,
    [config ? JSON.stringify(config) : null, priorityOrder, isActive, req.params.id],
  )
  res.json(rows[0])
}))

router.get('/sales-agents/dashboard/agent', asyncHandler(async (req, res) => {
  const { rows: agentRows } = await query(`SELECT a.*, u.name FROM agents a JOIN users u ON u.id = a.user_id WHERE a.user_id = $1`, [req.user!.id])
  const agent = agentRows[0]
  if (!agent) { res.json({ agent: null, targets: [], recentCommissions: [] }); return }
  const period = `2026-Q${Math.ceil((new Date().getMonth() + 1) / 3)}`
  const { rows: targets } = await query(`SELECT * FROM agent_targets WHERE agent_id = $1 AND period = $2`, [agent.id, period])
  const { rows: commissions } = await query(
    `SELECT * FROM commissions WHERE agent_id = $1 ORDER BY calculated_at DESC LIMIT 10`,
    [agent.id],
  )
  const { rows: leads } = await query(
    `SELECT COUNT(*)::int AS count FROM leads WHERE assigned_agent_id = $1 AND status NOT IN ('unqualified')`,
    [req.user!.id],
  )
  res.json({ agent, targets, recentCommissions: commissions, activeLeads: leads[0]?.count ?? 0, period })
}))

router.get('/sales-agents/dashboard/manager', requireRoles('admin', 'director', 'hod'), asyncHandler(async (req, res) => {
  const { business_unit } = req.query
  let sql = `SELECT a.id, u.name, u.email,
             COALESCE(SUM(c.commission_amount) FILTER (WHERE c.status IN ('calculated','approved','paid')), 0) AS total_commission,
             COALESCE(SUM(c.base_amount) FILTER (WHERE c.status IN ('calculated','approved','paid')), 0) AS total_sales,
             COUNT(DISTINCT l.id)::int AS active_leads
             FROM agents a JOIN users u ON u.id = a.user_id
             LEFT JOIN commissions c ON c.agent_id = a.id AND c.deleted_at IS NULL
             LEFT JOIN leads l ON l.assigned_agent_id = a.user_id AND l.status NOT IN ('unqualified')
             WHERE a.deleted_at IS NULL AND a.is_active = TRUE`
  const params: string[] = []
  if (business_unit) { sql += ` AND a.business_unit_id = $${params.length + 1}`; params.push(String(business_unit)) }
  sql += ` GROUP BY a.id, u.name, u.email ORDER BY total_commission DESC`
  const { rows } = await query(sql, params)
  res.json({ data: rows })
}))

router.get('/agent-targets', asyncHandler(async (req, res) => {
  const { agent_id } = req.query
  let sql = `SELECT * FROM agent_targets WHERE deleted_at IS NULL`
  const params: string[] = []
  if (agent_id) { sql += ` AND agent_id = $${params.length + 1}`; params.push(String(agent_id)) }
  const { rows } = await query(sql, params)
  res.json({ data: rows })
}))

export default router
