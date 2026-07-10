import { Router } from 'express'
import { query } from '../db/pool.js'
import { authenticate, requireRoles } from '../middleware/auth.js'
import { asyncHandler } from '../middleware/errorHandler.js'
import { runUptimePolling, computeUptimePercent, isSiteInMaintenance } from '../services/network-monitor.service.js'

const router = Router()
router.use(authenticate)

router.post('/network/sites', requireRoles('admin', 'director', 'hod'), asyncHandler(async (req, res) => {
  const { name, siteType, ispClientId, ipAddress, locationDescription, isActive } = req.body
  const { rows } = await query(
    `INSERT INTO monitored_sites (name, site_type, isp_client_id, ip_address, location_description, is_active, created_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
    [name, siteType, ispClientId, ipAddress, locationDescription, isActive ?? true, req.user!.id],
  )
  res.status(201).json(rows[0])
}))

router.get('/network/sites', asyncHandler(async (req, res) => {
  const { type, active } = req.query
  let sql = `SELECT ms.*, ic.name AS client_name FROM monitored_sites ms
             LEFT JOIN isp_clients ic ON ic.id = ms.isp_client_id WHERE ms.deleted_at IS NULL`
  const params: string[] = []
  if (type) { sql += ` AND ms.site_type = $${params.length + 1}`; params.push(String(type)) }
  if (active === 'true') { sql += ` AND ms.is_active = TRUE` }
  const { rows } = await query(sql, params)
  res.json({ data: rows })
}))

router.get('/network/status', asyncHandler(async (_req, res) => {
  const { rows: sites } = await query(`SELECT id, name, site_type, is_active FROM monitored_sites WHERE deleted_at IS NULL AND is_active = TRUE`)
  const statusFeed = []
  for (const site of sites) {
    const inMaint = await isSiteInMaintenance(site.id)
    const { rows: latest } = await query(
      `SELECT status, latency_ms, check_timestamp FROM uptime_checks WHERE monitored_site_id = $1 ORDER BY check_timestamp DESC LIMIT 1`,
      [site.id],
    )
    const { rows: openAlerts } = await query(
      `SELECT COUNT(*)::int AS count FROM network_alerts WHERE monitored_site_id = $1 AND resolved_at IS NULL`,
      [site.id],
    )
    let rag: 'green' | 'amber' | 'red' | 'maintenance' = 'green'
    if (inMaint) rag = 'maintenance'
    else if (latest[0]?.status === 'down' || openAlerts[0].count > 0) rag = 'red'
    else if (latest[0]?.status === 'degraded') rag = 'amber'
    statusFeed.push({ ...site, rag, latestCheck: latest[0] ?? null, openAlerts: openAlerts[0].count, underMaintenance: inMaint })
  }
  res.json({ data: statusFeed })
}))

router.post('/network/checks', asyncHandler(async (req, res) => {
  if (req.user!.role !== 'admin' && process.env.NODE_ENV === 'production') {
    res.status(403).json({ error: 'Internal endpoint' })
    return
  }
  const count = await runUptimePolling()
  res.json({ checked: count })
}))

router.get('/network/alerts', asyncHandler(async (req, res) => {
  const { severity, resolved } = req.query
  let sql = `SELECT na.*, ms.name AS site_name, t.ticket_number
             FROM network_alerts na JOIN monitored_sites ms ON ms.id = na.monitored_site_id
             LEFT JOIN tickets t ON t.id = na.auto_created_ticket_id WHERE na.deleted_at IS NULL`
  const params: string[] = []
  if (severity) { sql += ` AND na.severity = $${params.length + 1}`; params.push(String(severity)) }
  if (resolved === 'false') { sql += ` AND na.resolved_at IS NULL` }
  if (resolved === 'true') { sql += ` AND na.resolved_at IS NOT NULL` }
  sql += ` ORDER BY na.triggered_at DESC`
  const { rows } = await query(sql, params)
  res.json({ data: rows })
}))

router.patch('/network/alerts/:id/resolve', asyncHandler(async (req, res) => {
  const { rows } = await query(
    `UPDATE network_alerts SET resolved_at = NOW(), updated_at = NOW() WHERE id = $1 RETURNING *`,
    [req.params.id],
  )
  res.json(rows[0])
}))

router.post('/network/maintenance-windows', requireRoles('admin', 'director', 'hod'), asyncHandler(async (req, res) => {
  const { monitoredSiteId, startTime, endTime, reason, suppressAlerts } = req.body
  const { rows } = await query(
    `INSERT INTO maintenance_windows (monitored_site_id, start_time, end_time, reason, suppress_alerts, created_by)
     VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
    [monitoredSiteId, startTime, endTime, reason, suppressAlerts ?? true, req.user!.id],
  )
  res.status(201).json(rows[0])
}))

router.get('/network/maintenance-windows', asyncHandler(async (req, res) => {
  const { from, to } = req.query
  let sql = `SELECT mw.*, ms.name AS site_name FROM maintenance_windows mw
             LEFT JOIN monitored_sites ms ON ms.id = mw.monitored_site_id WHERE mw.deleted_at IS NULL`
  const params: string[] = []
  if (from) { sql += ` AND mw.end_time >= $${params.length + 1}`; params.push(String(from)) }
  if (to) { sql += ` AND mw.start_time <= $${params.length + 1}`; params.push(String(to)) }
  sql += ` ORDER BY mw.start_time`
  const { rows } = await query(sql, params)
  res.json({ data: rows })
}))

router.get('/network/uptime-report', asyncHandler(async (req, res) => {
  const { site_id, from, to } = req.query
  if (!site_id || !from || !to) {
    res.status(400).json({ error: 'site_id, from, and to required' })
    return
  }
  const report = await computeUptimePercent(String(site_id), String(from), String(to))
  const { rows: site } = await query(`SELECT name FROM monitored_sites WHERE id = $1`, [site_id])
  res.json({ siteName: site[0]?.name, from, to, ...report, exportNote: 'Use browser print-to-PDF for SLA export' })
}))

router.get('/network/sites/:id', asyncHandler(async (req, res) => {
  const siteId = String(req.params.id)
  const { rows } = await query(`SELECT * FROM monitored_sites WHERE id = $1`, [siteId])
  if (!rows[0]) { res.status(404).json({ error: 'Not found' }); return }
  const { rows: checks } = await query(
    `SELECT * FROM uptime_checks WHERE monitored_site_id = $1 ORDER BY check_timestamp DESC LIMIT 50`,
    [siteId],
  )
  const { rows: alerts } = await query(
    `SELECT * FROM network_alerts WHERE monitored_site_id = $1 ORDER BY triggered_at DESC LIMIT 20`,
    [siteId],
  )
  const inMaint = await isSiteInMaintenance(siteId)
  res.json({ ...rows[0], recentChecks: checks, alerts, underMaintenance: inMaint })
}))

export default router
