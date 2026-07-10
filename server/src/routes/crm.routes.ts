import { Router } from 'express'
import { query, withTransaction } from '../db/pool.js'
import { authenticate, requireRoles } from '../middleware/auth.js'
import { asyncHandler } from '../middleware/errorHandler.js'
import { buildRbacScope, departmentScope } from '../types/index.js'
import { writeAuditLog } from '../services/audit.service.js'
import { nextDocumentNumber, suggestProbability } from '../services/sequence.service.js'
import { calculateCommission } from '../services/commission.service.js'
import { assignLeadByRules } from '../services/lead-assignment.service.js'
import { emitEvent } from '../socket.js'

const router = Router()
router.use(authenticate)

// ─── Leads ──────────────────────────────────────────────────────────────────

router.post('/leads', asyncHandler(async (req, res) => {
  const { name, phone, email, company, source, businessUnitId, assignedAgentId, score, notes, sourceCampaignId } = req.body
  const result = await withTransaction(async (client) => {
    const { rows } = await client.query(
      `INSERT INTO leads (name, phone, email, company, source, business_unit_id, department_id, assigned_agent_id, score, notes, source_campaign_id, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING *`,
      [name, phone, email, company, source ?? 'other', businessUnitId, req.user!.departmentId, assignedAgentId ?? req.user!.id, score ?? 0, notes, source === 'campaign' ? sourceCampaignId : null, req.user!.id],
    )
    await writeAuditLog(client, { tableName: 'leads', recordId: rows[0].id, action: 'create', changedBy: req.user!.id, newValues: rows[0], ipAddress: req.ip })
    if (!assignedAgentId) {
      await assignLeadByRules(client, rows[0].id, businessUnitId)
      const { rows: updated } = await client.query(`SELECT * FROM leads WHERE id = $1`, [rows[0].id])
      return updated[0]
    }
    return rows[0]
  })
  res.status(201).json(result)
}))

router.get('/leads', asyncHandler(async (req, res) => {
  const scope = buildRbacScope(req.user!)
  const { clause, params } = departmentScope(scope, 'l')
  const { status, source, business_unit } = req.query
  let sql = `SELECT l.*, u.name AS assigned_agent_name FROM leads l
             LEFT JOIN users u ON u.id = l.assigned_agent_id
             WHERE l.deleted_at IS NULL AND ${clause}`
  const queryParams = [...params]
  if (status) { sql += ` AND l.status = $${queryParams.length + 1}`; queryParams.push(String(status)) }
  if (source) { sql += ` AND l.source = $${queryParams.length + 1}`; queryParams.push(String(source)) }
  if (business_unit) { sql += ` AND l.business_unit_id = $${queryParams.length + 1}`; queryParams.push(String(business_unit)) }
  if (scope.role === 'staff') { sql += ` AND l.assigned_agent_id = $${queryParams.length + 1}`; queryParams.push(scope.userId) }
  sql += ` ORDER BY l.created_at DESC LIMIT 200`
  const { rows } = await query(sql, queryParams)
  res.json({ data: rows })
}))

router.get('/leads/:id', asyncHandler(async (req, res) => {
  const { rows } = await query(`SELECT * FROM leads WHERE id = $1 AND deleted_at IS NULL`, [req.params.id])
  if (!rows[0]) { res.status(404).json({ error: 'Lead not found' }); return }
  res.json(rows[0])
}))

router.patch('/leads/:id', asyncHandler(async (req, res) => {
  const { status, assignedAgentId, score, notes } = req.body
  const result = await withTransaction(async (client) => {
    const { rows: old } = await client.query(`SELECT * FROM leads WHERE id = $1`, [req.params.id])
    const { rows } = await client.query(
      `UPDATE leads SET status = COALESCE($1, status), assigned_agent_id = COALESCE($2, assigned_agent_id),
       score = COALESCE($3, score), notes = COALESCE($4, notes), updated_at = NOW()
       WHERE id = $5 RETURNING *`,
      [status, assignedAgentId, score, notes, req.params.id],
    )
    await writeAuditLog(client, { tableName: 'leads', recordId: req.params.id as string, action: 'update', changedBy: req.user!.id, oldValues: old[0], newValues: rows[0], ipAddress: req.ip })
    return rows[0]
  })
  res.json(result)
}))

router.post('/leads/:id/convert', asyncHandler(async (req, res) => {
  const { value, currency, expectedCloseDate } = req.body
  const result = await withTransaction(async (client) => {
    const { rows: leadRows } = await client.query(`SELECT * FROM leads WHERE id = $1`, [req.params.id])
    const lead = leadRows[0]
    if (!lead) throw Object.assign(new Error('Lead not found'), { status: 404 })
    if (lead.status !== 'qualified') throw Object.assign(new Error('Only qualified leads can be converted'), { status: 400 })
    const { rows: oppRows } = await client.query(
      `INSERT INTO opportunities (lead_id, stage, value, currency, probability, expected_close_date, assigned_agent_id, business_unit_id, department_id, created_by)
       VALUES ($1,'prospecting',$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
      [lead.id, value ?? 0, currency ?? 'KES', suggestProbability('prospecting'), expectedCloseDate, lead.assigned_agent_id, lead.business_unit_id, lead.department_id, req.user!.id],
    )
    await client.query(`UPDATE leads SET status = 'qualified', updated_at = NOW() WHERE id = $1`, [lead.id])
    await writeAuditLog(client, { tableName: 'opportunities', recordId: oppRows[0].id, action: 'create', changedBy: req.user!.id, newValues: oppRows[0], ipAddress: req.ip })
    return oppRows[0]
  })
  res.status(201).json(result)
}))

// ─── Opportunities ──────────────────────────────────────────────────────────

router.get('/opportunities', asyncHandler(async (req, res) => {
  const scope = buildRbacScope(req.user!)
  const { clause, params } = departmentScope(scope, 'o')
  const { rows } = await query(
    `SELECT o.*, l.name AS lead_name, l.company FROM opportunities o
     LEFT JOIN leads l ON l.id = o.lead_id
     WHERE o.deleted_at IS NULL AND ${clause} ORDER BY o.created_at DESC`,
    params,
  )
  res.json({ data: rows })
}))

router.get('/opportunities/pipeline', asyncHandler(async (req, res) => {
  const { rows } = await query(
    `SELECT stage, business_unit_id, COUNT(*)::int AS count, SUM(value) AS total_value, currency
     FROM opportunities WHERE deleted_at IS NULL
     GROUP BY stage, business_unit_id, currency`,
  )
  res.json({ data: rows })
}))

router.patch('/opportunities/:id', asyncHandler(async (req, res) => {
  const { stage, value, probability, expectedCloseDate, lostReason } = req.body
  const result = await withTransaction(async (client) => {
    const { rows: old } = await client.query(`SELECT * FROM opportunities WHERE id = $1`, [req.params.id])
    const suggestedProb = stage ? suggestProbability(stage) : undefined
    const { rows } = await client.query(
      `UPDATE opportunities SET
         stage = COALESCE($1, stage),
         value = COALESCE($2, value),
         probability = COALESCE($3, probability, $4),
         expected_close_date = COALESCE($5, expected_close_date),
         lost_reason = COALESCE($6, lost_reason),
         actual_close_date = CASE WHEN $1 = 'won' OR $1 = 'lost' THEN CURRENT_DATE ELSE actual_close_date END,
         updated_at = NOW()
       WHERE id = $7 RETURNING *`,
      [stage, value, probability, suggestedProb, expectedCloseDate, lostReason, req.params.id],
    )
    const opp = rows[0]
    if (stage === 'won') {
      const { rows: existing } = await client.query(`SELECT id FROM customers WHERE created_from_opportunity_id = $1`, [opp.id])
      if (!existing[0]) {
        const { rows: leadRows } = await client.query(`SELECT * FROM leads WHERE id = $1`, [opp.lead_id])
        const lead = leadRows[0]
        await client.query(
          `INSERT INTO customers (name, type, phone, email, business_unit_id, department_id, billing_currency_preference, created_from_opportunity_id, created_by)
           VALUES ($1,'business',$2,$3,$4,$5,$6,$7,$8)`,
          [lead?.company ?? lead?.name ?? 'Customer', lead?.phone, lead?.email, opp.business_unit_id, opp.department_id, opp.currency, opp.id, req.user!.id],
        )
      }
    }
    await writeAuditLog(client, { tableName: 'opportunities', recordId: opp.id, action: 'update', changedBy: req.user!.id, oldValues: old[0], newValues: opp, ipAddress: req.ip })
    if (stage === 'won') {
      const { commissions, agentUserId } = await calculateCommission(client, opp.id)
      if (agentUserId && commissions.length) {
        emitEvent(`agent:${agentUserId}`, 'commission_calculated', commissions[0])
      }
      return { ...opp, commissions }
    }
    return opp
  })
  res.json(result)
}))

// ─── Quotes ─────────────────────────────────────────────────────────────────

router.post('/quotes', asyncHandler(async (req, res) => {
  const { opportunityId, lineItems, totalAmount, currency, validUntil, businessUnitId } = req.body
  const result = await withTransaction(async (client) => {
    const { rows: buRows } = await client.query(`SELECT code FROM business_units WHERE id = $1`, [businessUnitId])
    const quoteNumber = await nextDocumentNumber(client, businessUnitId, 'quote', `${buRows[0].code}-Q`)
    const { rows } = await client.query(
      `INSERT INTO quotes (opportunity_id, quote_number, line_items, total_amount, currency, valid_until, business_unit_id, department_id, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
      [opportunityId, quoteNumber, JSON.stringify(lineItems), totalAmount, currency ?? 'KES', validUntil, businessUnitId, req.user!.departmentId, req.user!.id],
    )
    await writeAuditLog(client, { tableName: 'quotes', recordId: rows[0].id, action: 'create', changedBy: req.user!.id, newValues: rows[0], ipAddress: req.ip })
    return rows[0]
  })
  res.status(201).json(result)
}))

router.post('/quotes/:id/send', asyncHandler(async (req, res) => {
  const { rows } = await query(
    `UPDATE quotes SET status = 'sent', sent_at = NOW(), pdf_url = $1, updated_at = NOW() WHERE id = $2 RETURNING *`,
    [`/api/quotes/${req.params.id}/pdf`, req.params.id],
  )
  res.json(rows[0])
}))

// ─── Customers ────────────────────────────────────────────────────────────────

router.get('/customers', asyncHandler(async (req, res) => {
  const scope = buildRbacScope(req.user!)
  const { clause, params } = departmentScope(scope, 'c')
  const { rows } = await query(`SELECT * FROM customers c WHERE c.deleted_at IS NULL AND ${clause} ORDER BY c.name`, params)
  res.json({ data: rows })
}))

router.get('/customers/:id', asyncHandler(async (req, res) => {
  const { rows } = await query(`SELECT * FROM customers WHERE id = $1 AND deleted_at IS NULL`, [req.params.id])
  if (!rows[0]) { res.status(404).json({ error: 'Not found' }); return }
  const { rows: interactions } = await query(
    `SELECT ci.*, u.name AS logged_by_name FROM customer_interactions ci
     JOIN users u ON u.id = ci.logged_by WHERE ci.customer_id = $1 ORDER BY ci.interaction_date DESC`,
    [req.params.id],
  )
  res.json({ ...rows[0], interactions })
}))

router.post('/customers/:id/interactions', asyncHandler(async (req, res) => {
  const { type, notes, interactionDate } = req.body
  const { rows } = await query(
    `INSERT INTO customer_interactions (customer_id, type, notes, logged_by, interaction_date, created_by)
     VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
    [req.params.id, type, notes, req.user!.id, interactionDate ?? new Date(), req.user!.id],
  )
  res.status(201).json(rows[0])
}))

// ─── CRM Dashboard ────────────────────────────────────────────────────────────

router.get('/crm/dashboard', requireRoles('admin', 'director', 'hod'), asyncHandler(async (_req, res) => {
  const { rows: pipeline } = await query(
    `SELECT COALESCE(SUM(value),0) AS total_pipeline FROM opportunities WHERE deleted_at IS NULL AND stage NOT IN ('won','lost')`,
  )
  const { rows: won } = await query(
    `SELECT COUNT(*)::int AS won_count, COALESCE(SUM(value),0) AS won_value FROM opportunities WHERE stage = 'won' AND deleted_at IS NULL`,
  )
  const { rows: leads } = await query(`SELECT COUNT(*)::int AS total FROM leads WHERE deleted_at IS NULL`)
  const conversionRate = leads[0].total > 0 ? ((won[0].won_count / leads[0].total) * 100).toFixed(1) : '0'
  res.json({
    totalPipeline: pipeline[0].total_pipeline,
    conversionRate,
    dealsClosingThisMonth: won[0].won_count,
    avgDealSize: won[0].won_count > 0 ? won[0].won_value / won[0].won_count : 0,
  })
}))

export default router
