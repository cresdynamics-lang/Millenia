import { Router } from 'express'
import { query, withTransaction } from '../db/pool.js'
import { authenticate, requireBdAccess } from '../middleware/auth.js'
import { asyncHandler } from '../middleware/errorHandler.js'
import { writeAuditLog } from '../services/audit.service.js'

const router = Router()
router.use(authenticate, requireBdAccess)

router.post('/bd/partners', asyncHandler(async (req, res) => {
  const { name, type, contactPerson, phone, email, businessUnitId, status, potentialRevenue, potentialRevenueCurrency, investmentRequired, investmentCurrency, ownerId } = req.body
  const owner = ownerId ?? req.user!.id
  const { rows } = await query(
    `INSERT INTO partners (name, type, contact_person, phone, email, business_unit_id, status, potential_revenue, potential_revenue_currency,
     investment_required, investment_currency, owner_id, created_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING *`,
    [name, type, contactPerson, phone, email, businessUnitId, status ?? 'identification', potentialRevenue, potentialRevenueCurrency ?? 'KES', investmentRequired, investmentCurrency ?? 'KES', owner, req.user!.id],
  )
  res.status(201).json(rows[0])
}))

router.get('/bd/partners', asyncHandler(async (req, res) => {
  const { status, type, business_unit } = req.query
  let sql = `SELECT p.*, u.name AS owner_name, bu.name AS business_unit_name,
             EXTRACT(DAY FROM NOW() - p.status_changed_at)::int AS days_in_stage
             FROM partners p
             JOIN users u ON u.id = p.owner_id
             JOIN business_units bu ON bu.id = p.business_unit_id
             WHERE p.deleted_at IS NULL`
  const params: string[] = []
  if (status) { sql += ` AND p.status = $${params.length + 1}`; params.push(String(status)) }
  if (type) { sql += ` AND p.type = $${params.length + 1}`; params.push(String(type)) }
  if (business_unit) { sql += ` AND p.business_unit_id = $${params.length + 1}`; params.push(String(business_unit)) }
  if (req.user!.role !== 'admin' && req.user!.role !== 'director' && req.user!.bdAccess) {
    sql += ` AND p.owner_id = $${params.length + 1}`
    params.push(req.user!.id)
  }
  sql += ` ORDER BY p.updated_at DESC`
  const { rows } = await query(sql, params)
  res.json({ data: rows })
}))

router.get('/bd/partners/:id', asyncHandler(async (req, res) => {
  const { rows } = await query(
    `SELECT p.*, u.name AS owner_name FROM partners p JOIN users u ON u.id = p.owner_id WHERE p.id = $1 AND p.deleted_at IS NULL`,
    [req.params.id],
  )
  if (!rows[0]) { res.status(404).json({ error: 'Not found' }); return }
  const pid = req.params.id
  const [{ rows: documents }, { rows: equity }, { rows: jv }, { rows: comms }, { rows: renewals }] = await Promise.all([
    query(`SELECT pd.*, u.name AS uploaded_by_name FROM partnership_documents pd JOIN users u ON u.id = pd.uploaded_by WHERE pd.partner_id = $1 AND pd.deleted_at IS NULL ORDER BY pd.document_type, pd.version DESC`, [pid]),
    query(`SELECT * FROM equity_structures WHERE partner_id = $1 AND deleted_at IS NULL ORDER BY updated_at DESC`, [pid]),
    query(`SELECT * FROM jv_tracking WHERE partner_id = $1 AND deleted_at IS NULL`, [pid]),
    query(`SELECT pc.*, u.name AS logged_by_name FROM partner_communications pc JOIN users u ON u.id = pc.logged_by WHERE pc.partner_id = $1 AND deleted_at IS NULL ORDER BY pc.communication_date DESC`, [pid]),
    query(`SELECT * FROM partnership_renewals WHERE partner_id = $1 AND deleted_at IS NULL`, [pid]),
  ])
  res.json({ ...rows[0], documents, equityStructures: equity, jvTracking: jv, communications: comms, renewals })
}))

router.patch('/bd/partners/:id', asyncHandler(async (req, res) => {
  const { name, type, contactPerson, phone, email, status, potentialRevenue, investmentRequired, ownerId } = req.body
  const { rows: old } = await query(`SELECT status FROM partners WHERE id = $1`, [req.params.id])
  const statusChanged = status && status !== old[0]?.status
  const { rows } = await query(
    `UPDATE partners SET name = COALESCE($1,name), type = COALESCE($2,type), contact_person = COALESCE($3,contact_person),
     phone = COALESCE($4,phone), email = COALESCE($5,email), status = COALESCE($6,status),
     potential_revenue = COALESCE($7,potential_revenue), investment_required = COALESCE($8,investment_required),
     owner_id = COALESCE($9,owner_id), status_changed_at = CASE WHEN $10 THEN NOW() ELSE status_changed_at END, updated_at = NOW()
     WHERE id = $11 RETURNING *`,
    [name, type, contactPerson, phone, email, status, potentialRevenue, investmentRequired, ownerId, statusChanged, req.params.id],
  )
  res.json(rows[0])
}))

router.post('/bd/partners/:id/documents', asyncHandler(async (req, res) => {
  const { documentType, fileUrl } = req.body
  const result = await withTransaction(async (client) => {
    const { rows: verRows } = await client.query(
      `SELECT COALESCE(MAX(version), 0)::int AS max_v FROM partnership_documents
       WHERE partner_id = $1 AND document_type = $2 AND deleted_at IS NULL`,
      [req.params.id, documentType],
    )
    const version = (verRows[0]?.max_v ?? 0) + 1
    const { rows } = await client.query(
      `INSERT INTO partnership_documents (partner_id, document_type, file_url, version, uploaded_by, created_by)
       VALUES ($1,$2,$3,$4,$5,$5) RETURNING *`,
      [req.params.id, documentType, fileUrl, version, req.user!.id],
    )
    await writeAuditLog(client, { tableName: 'partnership_documents', recordId: rows[0].id, action: 'create', changedBy: req.user!.id, newValues: rows[0], ipAddress: req.ip })
    return rows[0]
  })
  res.status(201).json(result)
}))

router.patch('/bd/documents/:id/approve', asyncHandler(async (req, res) => {
  const { rows } = await query(
    `UPDATE partnership_documents SET approval_status = 'approved', updated_at = NOW() WHERE id = $1 RETURNING *`,
    [req.params.id],
  )
  res.json(rows[0])
}))

router.post('/bd/equity-structures', asyncHandler(async (req, res) => {
  const { partnerId, partnerEquityPercent, milleniaEquityPercent, investmentAmount, currency, governanceBoardSeats, notes } = req.body
  const { rows: existing } = await query(`SELECT id FROM equity_structures WHERE partner_id = $1 AND deleted_at IS NULL LIMIT 1`, [partnerId])
  if (existing[0]) {
    const { rows } = await query(
      `UPDATE equity_structures SET partner_equity_percent = $1, millenia_equity_percent = $2, investment_amount = $3,
       currency = $4, governance_board_seats = $5, notes = $6, updated_at = NOW() WHERE id = $7 RETURNING *`,
      [partnerEquityPercent, milleniaEquityPercent, investmentAmount, currency ?? 'KES', JSON.stringify(governanceBoardSeats ?? []), notes, existing[0].id],
    )
    res.json(rows[0])
    return
  }
  const { rows } = await query(
    `INSERT INTO equity_structures (partner_id, partner_equity_percent, millenia_equity_percent, investment_amount, currency, governance_board_seats, notes, created_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
    [partnerId, partnerEquityPercent, milleniaEquityPercent, investmentAmount, currency ?? 'KES', JSON.stringify(governanceBoardSeats ?? []), notes, req.user!.id],
  )
  res.status(201).json(rows[0])
}))

router.post('/bd/jv-tracking', asyncHandler(async (req, res) => {
  const { partnerId, initiativeType, status, targetDate, notes } = req.body
  const { rows } = await query(
    `INSERT INTO jv_tracking (partner_id, initiative_type, status, target_date, notes, created_by)
     VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
    [partnerId, initiativeType, status ?? 'pending', targetDate, notes, req.user!.id],
  )
  res.status(201).json(rows[0])
}))

router.post('/bd/partners/:id/communications', asyncHandler(async (req, res) => {
  const { type, summary, communicationDate } = req.body
  const { rows } = await query(
    `INSERT INTO partner_communications (partner_id, type, summary, logged_by, communication_date, created_by)
     VALUES ($1,$2,$3,$4,$5,$4) RETURNING *`,
    [req.params.id, type, summary, req.user!.id, communicationDate ?? new Date().toISOString().slice(0, 10)],
  )
  res.status(201).json(rows[0])
}))

router.get('/bd/renewals-upcoming', asyncHandler(async (_req, res) => {
  const { rows } = await query(
    `SELECT pr.*, p.name AS partner_name FROM partnership_renewals pr
     JOIN partners p ON p.id = pr.partner_id
     WHERE pr.deleted_at IS NULL AND pr.agreement_expiry_date <= CURRENT_DATE + INTERVAL '90 days'
       AND pr.renewal_status IN ('upcoming', 'notified')
     ORDER BY pr.agreement_expiry_date`,
  )
  res.json({ data: rows })
}))

router.get('/bd/dashboard', asyncHandler(async (_req, res) => {
  const { rows: byStage } = await query(
    `SELECT status, COUNT(*)::int AS count, COALESCE(SUM(potential_revenue),0) AS pipeline_value
     FROM partners WHERE deleted_at IS NULL GROUP BY status`,
  )
  const { rows: active } = await query(`SELECT COUNT(*)::int AS count FROM partners WHERE status = 'active' AND deleted_at IS NULL`)
  const { rows: renewals } = await query(
    `SELECT COUNT(*)::int AS count FROM partnership_renewals
     WHERE agreement_expiry_date <= CURRENT_DATE + INTERVAL '90 days' AND renewal_status IN ('upcoming','notified')`,
  )
  res.json({
    activePartnerships: active[0].count,
    totalPipelineValue: byStage.reduce((s, r) => s + parseFloat(String(r.pipeline_value)), 0),
    byStage,
    renewalsWithin90Days: renewals[0].count,
  })
}))

export default router
