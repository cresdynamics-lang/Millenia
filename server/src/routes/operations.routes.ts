import { Router } from 'express'
import { query } from '../db/pool.js'
import { authenticate, requireRoles } from '../middleware/auth.js'
import { asyncHandler } from '../middleware/errorHandler.js'
import { currentMarketingPeriod } from '../services/marketing-effort.service.js'

const router = Router()
router.use(authenticate)

router.get('/operations/dashboard', requireRoles('admin', 'director', 'hod'), asyncHandler(async (_req, res) => {
  const period = currentMarketingPeriod()

  const { rows: tasks } = await query(
    `SELECT COUNT(*) FILTER (WHERE status = 'done')::int AS done, COUNT(*)::int AS total FROM tasks WHERE deleted_at IS NULL`,
  )
  const { rows: crm } = await query(
    `SELECT COUNT(*)::int AS open_opps, COALESCE(SUM(value),0) AS pipeline_value FROM opportunities WHERE deleted_at IS NULL AND stage NOT IN ('won','lost')`,
  )
  const { rows: isp } = await query(
    `SELECT COUNT(*) FILTER (WHERE status = 'active')::int AS active, COUNT(*) FILTER (WHERE status = 'suspended')::int AS suspended FROM isp_clients WHERE deleted_at IS NULL`,
  )
  const { rows: networkStatus } = await query(`SELECT data FROM (SELECT 1) x`).catch(() => ({ rows: [{ red: 0, amber: 0 }] }))
  let redSites = 0
  let amberSites = 0
  try {
    const { rows: sites } = await query(`SELECT id FROM monitored_sites WHERE is_active = TRUE`)
    for (const s of sites) {
      const { rows: alerts } = await query(`SELECT 1 FROM network_alerts WHERE monitored_site_id = $1 AND resolved_at IS NULL LIMIT 1`, [s.id])
      if (alerts[0]) { redSites++; continue }
      const { rows: deg } = await query(`SELECT 1 FROM uptime_checks WHERE monitored_site_id = $1 AND status = 'degraded' ORDER BY check_timestamp DESC LIMIT 1`, [s.id])
      if (deg[0]) amberSites++
    }
  } catch { /* network module may not be migrated */ }

  const { rows: tickets } = await query(
    `SELECT COUNT(*) FILTER (WHERE status NOT IN ('resolved','closed'))::int AS open,
            COUNT(*) FILTER (WHERE sla_due_at < NOW() AND status NOT IN ('resolved','closed'))::int AS overdue
     FROM tickets WHERE deleted_at IS NULL`,
  )
  const { rows: finance } = await query(
    `SELECT COALESCE(SUM(total_amount),0) AS outstanding FROM invoices WHERE deleted_at IS NULL AND status IN ('sent','overdue','partial')`,
  )
  const { rows: bd } = await query(
    `SELECT COUNT(*) FILTER (WHERE status = 'active')::int AS active_partnerships, COALESCE(SUM(potential_revenue),0) AS pipeline_value FROM partners WHERE deleted_at IS NULL`,
  ).catch(() => ({ rows: [{ active_partnerships: 0, pipeline_value: 0 }] }))
  const { rows: marketing } = await query(
    `SELECT bu.name, bu.code, mea.effort_percent, mea.target_percent FROM marketing_effort_allocation mea
     JOIN business_units bu ON bu.id = mea.business_unit_id WHERE mea.period = $1`,
    [period],
  ).catch(() => ({ rows: [] }))
  const { rows: hr } = await query(
    `SELECT (SELECT COUNT(*)::int FROM employees WHERE employment_status = 'active' AND deleted_at IS NULL) AS headcount,
            (SELECT total_net FROM payroll_runs ORDER BY period DESC LIMIT 1) AS latest_payroll_cost,
            (SELECT COUNT(*)::int FROM leave_applications WHERE status = 'pending') AS pending_leave,
            (SELECT COUNT(*)::int FROM statutory_remittances WHERE status = 'pending' AND due_date < CURRENT_DATE) AS overdue_remittances`,
  ).catch(() => ({ rows: [{ headcount: 0, latest_payroll_cost: 0, pending_leave: 0, overdue_remittances: 0 }] }))

  res.json({
    projects: { taskCompletionPercent: tasks[0].total ? Math.round((tasks[0].done / tasks[0].total) * 100) : 0 },
    crm: { openOpportunities: crm[0].open_opps, pipelineValue: parseFloat(String(crm[0].pipeline_value)) },
    isp: { activeClients: isp[0].active, suspendedClients: isp[0].suspended },
    network: { redSites, amberSites },
    helpdesk: { openTickets: tickets[0].open, overdueTickets: tickets[0].overdue },
    finance: { outstandingInvoices: parseFloat(String(finance[0].outstanding)) },
    bd: { activePartnerships: bd[0]?.active_partnerships ?? 0, pipelineValue: parseFloat(String(bd[0]?.pipeline_value ?? 0)) },
    marketing: { period, allocation: marketing },
    hr: hr[0],
    scopeNote: 'Native HR replaces FaidiHR. Verify payroll with KRA calculator before live runs.',
  })
}))

export default router
