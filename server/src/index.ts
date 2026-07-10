import express from 'express'
import cors from 'cors'
import http from 'http'
import cron from 'node-cron'
import { config } from './config.js'
import { errorHandler } from './middleware/errorHandler.js'
import { initSocket, emitEvent } from './socket.js'
import authRoutes from './routes/auth.routes.js'
import financeRoutes from './routes/finance.routes.js'
import crmRoutes from './routes/crm.routes.js'
import ispRoutes from './routes/isp.routes.js'
import helpdeskRoutes from './routes/helpdesk.routes.js'
import portalRoutes from './routes/portal.routes.js'
import supplyChainRoutes from './routes/supply-chain.routes.js'
import projectsRoutes from './routes/projects.routes.js'
import salesAgentsRoutes from './routes/sales-agents.routes.js'
import bdRoutes from './routes/bd.routes.js'
import marketingRoutes from './routes/marketing.routes.js'
import networkRoutes from './routes/network.routes.js'
import hrRoutes from './routes/hr.routes.js'
import operationsRoutes from './routes/operations.routes.js'
import { escalateOverdueTickets, markOverdueInvoices, escalateOverdueTasks } from './services/escalation.service.js'
import { expireOverdueRequisitions } from './services/supply-chain.service.js'
import { runUptimePolling } from './services/network-monitor.service.js'
import { query, withTransaction } from './db/pool.js'

const app = express()
const server = http.createServer(app)
initSocket(server)

app.use(cors({ origin: config.corsOrigin }))
app.use(express.json())
app.use(express.urlencoded({ extended: true }))

app.get('/health', (_req, res) => res.json({ status: 'ok', service: 'millenia-bos-api' }))

app.use('/api/auth', authRoutes)
app.use('/api/finance', financeRoutes)
app.use('/api', crmRoutes)
app.use('/api/isp', ispRoutes)
app.use('/api', helpdeskRoutes)
app.use('/api/portal', portalRoutes)
app.use('/api', supplyChainRoutes)
app.use('/api', projectsRoutes)
app.use('/api', salesAgentsRoutes)
app.use('/api', bdRoutes)
app.use('/api', marketingRoutes)
app.use('/api', networkRoutes)
app.use('/api', hrRoutes)
app.use('/api', operationsRoutes)

app.use(errorHandler)

export { emitEvent }

// ─── Scheduled Jobs ───────────────────────────────────────────────────────────

cron.schedule('0 0 * * *', async () => {
  console.log('[cron] Marking overdue invoices...')
  const count = await markOverdueInvoices()
  console.log(`[cron] ${count} invoices marked overdue`)
})

cron.schedule('0 * * * *', async () => {
  console.log('[cron] SLA escalation check...')
  const count = await escalateOverdueTickets()
  if (count > 0) console.log(`[cron] ${count} SLA escalations sent`)

  const expired = await expireOverdueRequisitions()
  if (expired > 0) console.log(`[cron] ${expired} requisitions expired (no escalation)`)

  const taskEsc = await escalateOverdueTasks()
  if (taskEsc > 0) console.log(`[cron] ${taskEsc} overdue task escalations sent`)
})

// Network monitoring — poll every 5 minutes
cron.schedule('*/5 * * * *', async () => {
  try {
    const count = await runUptimePolling()
    if (count > 0) console.log(`[cron] Network uptime checks: ${count} sites`)
  } catch (err) {
    console.error('[cron] Network polling failed:', err)
  }
})

// ISP auto-renewal — daily at 6am
cron.schedule('0 6 * * *', async () => {
  console.log('[cron] ISP auto-renewal...')
  const { rows: subs } = await query(
    `SELECT s.*, ic.phone, ic.customer_id, sp.price, sp.currency
     FROM subscriptions s
     JOIN isp_clients ic ON ic.id = s.isp_client_id
     JOIN service_plans sp ON sp.id = s.service_plan_id
     WHERE s.auto_renew = TRUE AND s.status = 'active' AND s.next_billing_date <= CURRENT_DATE AND s.deleted_at IS NULL`,
  )
  for (const sub of subs) {
    try {
      await withTransaction(async (client) => {
        const periodStart = sub.next_billing_date
        const periodEnd = new Date(periodStart)
        periodEnd.setMonth(periodEnd.getMonth() + 1)
        await client.query(
          `INSERT INTO billing_statements (subscription_id, statement_period_start, statement_period_end, amount_due, currency, status)
           VALUES ($1, $2, $3, $4, $5, 'pending')`,
          [sub.id, periodStart, periodEnd.toISOString().slice(0, 10), sub.price, sub.currency],
        )
        await client.query(
          `INSERT INTO mpesa_transactions (isp_client_id, phone_number, amount, status, raw_callback_payload)
           VALUES ($1, $2, $3, 'pending', $4)`,
          [sub.isp_client_id, sub.phone, sub.price, JSON.stringify({ autoRenew: true, subscriptionId: sub.id })],
        )
        emitEvent('payments:isp', 'stk_push_initiated', { clientId: sub.isp_client_id, amount: sub.price })
      })
    } catch (err) {
      console.error(`[cron] Auto-renew failed for subscription ${sub.id}:`, err)
    }
  }
})

// Grace period → suspended
cron.schedule('0 7 * * *', async () => {
  const graceDays = config.gracePeriodDays
  const suspendDays = config.suspendAfterGraceDays
  await query(
    `UPDATE subscriptions SET status = 'grace_period', updated_at = NOW()
     WHERE status = 'active' AND next_billing_date < CURRENT_DATE - INTERVAL '${graceDays} days' AND deleted_at IS NULL`,
  )
  await query(
    `UPDATE subscriptions SET status = 'suspended', updated_at = NOW()
     WHERE status = 'grace_period' AND next_billing_date < CURRENT_DATE - INTERVAL '${graceDays + suspendDays} days' AND deleted_at IS NULL`,
  )
  await query(
    `UPDATE isp_clients ic SET status = 'suspended', updated_at = NOW()
     FROM subscriptions s WHERE s.isp_client_id = ic.id AND s.status = 'suspended'`,
  )
})

server.listen(config.port, () => {
  console.log(`Millenia BOS API running on http://localhost:${config.port}`)
})
