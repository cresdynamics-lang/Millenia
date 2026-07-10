import { Router } from 'express'
import { query, withTransaction } from '../db/pool.js'
import { authenticate, requireRoles } from '../middleware/auth.js'
import { asyncHandler } from '../middleware/errorHandler.js'
import { recalculateEffortAllocation, currentMarketingPeriod } from '../services/marketing-effort.service.js'

const router = Router()
router.use(authenticate)

router.post('/marketing/campaigns', requireRoles('admin', 'director', 'hod'), asyncHandler(async (req, res) => {
  const { name, businessUnitId, channel, status, startDate, endDate, budgetAmount, budgetCurrency } = req.body
  const { rows } = await query(
    `INSERT INTO campaigns (name, business_unit_id, channel, status, start_date, end_date, budget_amount, budget_currency, created_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
    [name, businessUnitId, channel, status ?? 'planned', startDate, endDate, budgetAmount, budgetCurrency ?? 'KES', req.user!.id],
  )
  res.status(201).json(rows[0])
}))

router.get('/marketing/campaigns', asyncHandler(async (req, res) => {
  const { business_unit, channel, status } = req.query
  let sql = `SELECT c.*, bu.name AS business_unit_name FROM campaigns c JOIN business_units bu ON bu.id = c.business_unit_id WHERE c.deleted_at IS NULL`
  const params: string[] = []
  if (business_unit) { sql += ` AND c.business_unit_id = $${params.length + 1}`; params.push(String(business_unit)) }
  if (channel) { sql += ` AND c.channel = $${params.length + 1}`; params.push(String(channel)) }
  if (status) { sql += ` AND c.status = $${params.length + 1}`; params.push(String(status)) }
  sql += ` ORDER BY c.created_at DESC`
  const { rows } = await query(sql, params)
  res.json({ data: rows })
}))

router.get('/marketing/campaigns/:id', asyncHandler(async (req, res) => {
  const { rows } = await query(`SELECT * FROM campaigns WHERE id = $1 AND deleted_at IS NULL`, [req.params.id])
  if (!rows[0]) { res.status(404).json({ error: 'Not found' }); return }
  const { rows: performance } = await query(
    `SELECT * FROM campaign_performance WHERE campaign_id = $1 AND deleted_at IS NULL ORDER BY metric_date`,
    [req.params.id],
  )
  const { rows: leads } = await query(
    `SELECT l.* FROM leads l WHERE l.source_campaign_id = $1 AND l.deleted_at IS NULL`,
    [req.params.id],
  )
  res.json({ ...rows[0], performance, attributedLeads: leads })
}))

router.post('/marketing/content-calendar', asyncHandler(async (req, res) => {
  const { campaignId, businessUnitId, title, contentType, scheduledDate, status, assignedTo } = req.body
  const { rows } = await query(
    `INSERT INTO content_calendar_items (campaign_id, business_unit_id, title, content_type, scheduled_date, status, assigned_to, created_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
    [campaignId, businessUnitId, title, contentType, scheduledDate, status ?? 'idea', assignedTo, req.user!.id],
  )
  res.status(201).json(rows[0])
}))

router.get('/marketing/content-calendar', asyncHandler(async (req, res) => {
  const { business_unit, from, to, status } = req.query
  let sql = `SELECT ci.*, bu.name AS business_unit_name, u.name AS assignee_name
             FROM content_calendar_items ci
             JOIN business_units bu ON bu.id = ci.business_unit_id
             LEFT JOIN users u ON u.id = ci.assigned_to
             WHERE ci.deleted_at IS NULL`
  const params: string[] = []
  if (business_unit) { sql += ` AND ci.business_unit_id = $${params.length + 1}`; params.push(String(business_unit)) }
  if (from) { sql += ` AND ci.scheduled_date >= $${params.length + 1}`; params.push(String(from)) }
  if (to) { sql += ` AND ci.scheduled_date <= $${params.length + 1}`; params.push(String(to)) }
  if (status) { sql += ` AND ci.status = $${params.length + 1}`; params.push(String(status)) }
  sql += ` ORDER BY ci.scheduled_date`
  const { rows } = await query(sql, params)
  res.json({ data: rows })
}))

router.patch('/marketing/content-calendar/:id', asyncHandler(async (req, res) => {
  const { status, title, scheduledDate, assignedTo } = req.body
  const { rows } = await query(
    `UPDATE content_calendar_items SET status = COALESCE($1,status), title = COALESCE($2,title),
     scheduled_date = COALESCE($3,scheduled_date), assigned_to = COALESCE($4,assigned_to), updated_at = NOW()
     WHERE id = $5 RETURNING *`,
    [status, title, scheduledDate, assignedTo, req.params.id],
  )
  if (rows[0]?.status === 'published') {
    await recalculateEffortAllocation(currentMarketingPeriod())
  }
  res.json(rows[0])
}))

router.post('/marketing/campaigns/:id/performance', asyncHandler(async (req, res) => {
  const { metricDate, impressions, clicks, leadsGenerated, spend, currency } = req.body
  const { rows } = await query(
    `INSERT INTO campaign_performance (campaign_id, metric_date, impressions, clicks, leads_generated, spend, currency, created_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
     ON CONFLICT (campaign_id, metric_date) DO UPDATE SET impressions = EXCLUDED.impressions, clicks = EXCLUDED.clicks,
     leads_generated = EXCLUDED.leads_generated, spend = EXCLUDED.spend, updated_at = NOW()
     RETURNING *`,
    [req.params.id, metricDate, impressions ?? 0, clicks ?? 0, leadsGenerated ?? 0, spend ?? 0, currency ?? 'KES', req.user!.id],
  )
  res.status(201).json(rows[0])
}))

router.get('/marketing/attribution', asyncHandler(async (req, res) => {
  const { campaign_id } = req.query
  let sql = `SELECT c.id, c.name, COUNT(l.id)::int AS lead_count, COALESCE(SUM(o.value),0) AS pipeline_value
             FROM campaigns c
             LEFT JOIN leads l ON l.source_campaign_id = c.id AND l.deleted_at IS NULL
             LEFT JOIN opportunities o ON o.lead_id = l.id AND o.deleted_at IS NULL
             WHERE c.deleted_at IS NULL`
  const params: string[] = []
  if (campaign_id) { sql += ` AND c.id = $${params.length + 1}`; params.push(String(campaign_id)) }
  sql += ` GROUP BY c.id, c.name ORDER BY lead_count DESC`
  const { rows } = await query(sql, params)
  res.json({ data: rows })
}))

router.post('/marketing/brand-assets', asyncHandler(async (req, res) => {
  const { name, fileUrl, category, businessUnitId } = req.body
  const { rows } = await query(
    `INSERT INTO brand_assets (name, file_url, category, business_unit_id, uploaded_by, created_by)
     VALUES ($1,$2,$3,$4,$5,$5) RETURNING *`,
    [name, fileUrl, category, businessUnitId, req.user!.id],
  )
  res.status(201).json(rows[0])
}))

router.get('/marketing/brand-assets', asyncHandler(async (req, res) => {
  const { business_unit, category, q } = req.query
  let sql = `SELECT ba.*, bu.name AS business_unit_name FROM brand_assets ba LEFT JOIN business_units bu ON bu.id = ba.business_unit_id WHERE ba.deleted_at IS NULL`
  const params: string[] = []
  if (business_unit) { sql += ` AND ba.business_unit_id = $${params.length + 1}`; params.push(String(business_unit)) }
  if (category) { sql += ` AND ba.category = $${params.length + 1}`; params.push(String(category)) }
  if (q) { sql += ` AND ba.name ILIKE $${params.length + 1}`; params.push(`%${q}%`) }
  const { rows } = await query(sql, params)
  res.json({ data: rows })
}))

router.get('/marketing/effort-distribution', asyncHandler(async (req, res) => {
  const period = String(req.query.period ?? currentMarketingPeriod())
  await recalculateEffortAllocation(period)
  const { rows } = await query(
    `SELECT mea.*, bu.name AS business_unit_name, bu.code AS business_unit_code
     FROM marketing_effort_allocation mea JOIN business_units bu ON bu.id = mea.business_unit_id
     WHERE mea.period = $1 AND mea.deleted_at IS NULL ORDER BY bu.name`,
    [period],
  )
  const enriched = rows.map((r) => ({
    ...r,
    gap: Math.round((parseFloat(String(r.target_percent)) - parseFloat(String(r.effort_percent))) * 100) / 100,
  }))
  res.json({ period, data: enriched, calculationMethod: 'content_volume_proxy' })
}))

router.put('/marketing/effort-distribution/targets', requireRoles('admin', 'director'), asyncHandler(async (req, res) => {
  const { period, targets } = req.body as { period: string; targets: { businessUnitId: string; targetPercent: number }[] }
  for (const t of targets) {
    await query(
      `INSERT INTO marketing_effort_allocation (business_unit_id, period, effort_percent, target_percent, created_by)
       VALUES ($1,$2,0,$3,$4)
       ON CONFLICT (business_unit_id, period) DO UPDATE SET target_percent = EXCLUDED.target_percent, updated_at = NOW()`,
      [t.businessUnitId, period, t.targetPercent, req.user!.id],
    )
  }
  res.json({ ok: true })
}))

router.get('/marketing/dashboard', asyncHandler(async (_req, res) => {
  const period = currentMarketingPeriod()
  const { rows: spendByBu } = await query(
    `SELECT c.business_unit_id, bu.name, COALESCE(SUM(c.actual_spend),0) AS spend, COALESCE(SUM(cp.leads_generated),0)::int AS leads
     FROM campaigns c JOIN business_units bu ON bu.id = c.business_unit_id
     LEFT JOIN campaign_performance cp ON cp.campaign_id = c.id
     WHERE c.deleted_at IS NULL GROUP BY c.business_unit_id, bu.name`,
  )
  const { rows: effort } = await query(
    `SELECT mea.*, bu.name FROM marketing_effort_allocation mea JOIN business_units bu ON bu.id = mea.business_unit_id WHERE mea.period = $1`,
    [period],
  )
  res.json({ spendByBu, effortAllocation: effort, period })
}))

export default router
