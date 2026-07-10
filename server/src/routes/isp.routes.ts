import { Router } from 'express'
import { query, withTransaction } from '../db/pool.js'
import { authenticate, requireRoles } from '../middleware/auth.js'
import { asyncHandler } from '../middleware/errorHandler.js'
import { writeAuditLog } from '../services/audit.service.js'
import { getExchangeRate, toKes } from '../services/currency.service.js'
import { nextDocumentNumber } from '../services/sequence.service.js'
import { config } from '../config.js'

const router = Router()
router.use(authenticate)

// ─── Clients ────────────────────────────────────────────────────────────────

router.post('/clients', asyncHandler(async (req, res) => {
  const { name, phone, email, address, customerId, servicePlanId, installationDate } = req.body
  const result = await withTransaction(async (client) => {
    const accountNumber = `EF-${Date.now().toString().slice(-8)}`
    const { rows: clientRows } = await client.query(
      `INSERT INTO isp_clients (name, phone, email, address, customer_id, account_number, installation_date, department_id, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
      [name, phone, email, address, customerId, accountNumber, installationDate, req.user!.departmentId, req.user!.id],
    )
    const ispClient = clientRows[0]
    const { rows: planRows } = await client.query(`SELECT * FROM service_plans WHERE id = $1`, [servicePlanId])
    const plan = planRows[0]
    const nextBilling = new Date()
    nextBilling.setMonth(nextBilling.getMonth() + 1)
    const { rows: subRows } = await client.query(
      `INSERT INTO subscriptions (isp_client_id, service_plan_id, start_date, next_billing_date, created_by)
       VALUES ($1,$2,$3,$4,$5) RETURNING *`,
      [ispClient.id, servicePlanId, installationDate ?? new Date().toISOString().slice(0, 10), nextBilling.toISOString().slice(0, 10), req.user!.id],
    )
    const periodEnd = new Date(nextBilling)
    periodEnd.setDate(periodEnd.getDate() - 1)
    await client.query(
      `INSERT INTO billing_statements (subscription_id, statement_period_start, statement_period_end, amount_due, currency, created_by)
       VALUES ($1, CURRENT_DATE, $2, $3, $4, $5)`,
      [subRows[0].id, periodEnd.toISOString().slice(0, 10), plan.price, plan.currency, req.user!.id],
    )
    await writeAuditLog(client, { tableName: 'isp_clients', recordId: ispClient.id, action: 'create', changedBy: req.user!.id, newValues: ispClient, ipAddress: req.ip })
    return { client: ispClient, subscription: subRows[0] }
  })
  res.status(201).json(result)
}))

router.get('/clients', asyncHandler(async (req, res) => {
  const { status } = req.query
  let sql = `SELECT ic.*, sp.name AS plan_name, sp.price, s.next_billing_date, s.status AS subscription_status
             FROM isp_clients ic
             LEFT JOIN subscriptions s ON s.isp_client_id = ic.id AND s.deleted_at IS NULL
             LEFT JOIN service_plans sp ON sp.id = s.service_plan_id
             WHERE ic.deleted_at IS NULL`
  const params: string[] = []
  if (status) { sql += ` AND ic.status = $1`; params.push(String(status)) }
  sql += ` ORDER BY ic.created_at DESC`
  const { rows } = await query(sql, params)
  res.json({ data: rows })
}))

router.get('/clients/:id', asyncHandler(async (req, res) => {
  const { rows } = await query(`SELECT * FROM isp_clients WHERE id = $1 AND deleted_at IS NULL`, [req.params.id])
  if (!rows[0]) { res.status(404).json({ error: 'Not found' }); return }
  const { rows: statements } = await query(
    `SELECT bs.* FROM billing_statements bs
     JOIN subscriptions s ON s.id = bs.subscription_id
     WHERE s.isp_client_id = $1 ORDER BY bs.created_at DESC`,
    [req.params.id],
  )
  res.json({ ...rows[0], billingHistory: statements })
}))

router.patch('/clients/:id/suspend', requireRoles('admin', 'director', 'hod'), asyncHandler(async (req, res) => {
  const { rows } = await query(
    `UPDATE isp_clients SET status = 'suspended', updated_at = NOW() WHERE id = $1 RETURNING *`,
    [req.params.id],
  )
  await query(`UPDATE subscriptions SET status = 'suspended', updated_at = NOW() WHERE isp_client_id = $1`, [req.params.id])
  res.json(rows[0])
}))

router.patch('/clients/:id/reactivate', requireRoles('admin', 'director', 'hod'), asyncHandler(async (req, res) => {
  const { rows } = await query(
    `UPDATE isp_clients SET status = 'active', updated_at = NOW() WHERE id = $1 RETURNING *`,
    [req.params.id],
  )
  await query(`UPDATE subscriptions SET status = 'active', updated_at = NOW() WHERE isp_client_id = $1`, [req.params.id])
  res.json(rows[0])
}))

// ─── Service Plans ──────────────────────────────────────────────────────────

router.get('/plans', asyncHandler(async (_req, res) => {
  const { rows } = await query(`SELECT * FROM service_plans WHERE deleted_at IS NULL ORDER BY price`)
  res.json({ data: rows })
}))

router.post('/plans', requireRoles('admin', 'director'), asyncHandler(async (req, res) => {
  const { name, bandwidthMbps, price, currency, billingCycle } = req.body
  const { rows } = await query(
    `INSERT INTO service_plans (name, bandwidth_mbps, price, currency, billing_cycle, created_by)
     VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
    [name, bandwidthMbps, price, currency ?? 'KES', billingCycle ?? 'monthly', req.user!.id],
  )
  res.status(201).json(rows[0])
}))

// ─── Billing Statements ───────────────────────────────────────────────────────

router.get('/billing-statements', asyncHandler(async (req, res) => {
  const { status } = req.query
  let sql = `SELECT bs.*, ic.name AS client_name, ic.account_number FROM billing_statements bs
             JOIN subscriptions s ON s.id = bs.subscription_id
             JOIN isp_clients ic ON ic.id = s.isp_client_id
             WHERE bs.deleted_at IS NULL`
  const params: string[] = []
  if (status) { sql += ` AND bs.status = $1`; params.push(String(status)) }
  const { rows } = await query(sql, params)
  res.json({ data: rows })
}))

// ─── M-Pesa ─────────────────────────────────────────────────────────────────

router.post('/mpesa/stk-push', asyncHandler(async (req, res) => {
  const { ispClientId, amount } = req.body
  const { rows } = await query(`SELECT phone FROM isp_clients WHERE id = $1`, [ispClientId])
  if (!rows[0]) { res.status(404).json({ error: 'Client not found' }); return }
  // Daraja integration placeholder — store pending transaction
  const { rows: txn } = await query(
    `INSERT INTO mpesa_transactions (isp_client_id, phone_number, amount, status, raw_callback_payload, created_by)
     VALUES ($1,$2,$3,'pending',$4,$5) RETURNING *`,
    [ispClientId, rows[0].phone, amount, JSON.stringify({ initiated: true, phone: rows[0].phone }), req.user!.id],
  )
  res.json({ message: 'STK push initiated', transaction: txn[0], note: 'Wire Daraja API credentials in production' })
}))

router.post('/mpesa/callback', asyncHandler(async (req, res) => {
  const payload = req.body
  const result = await withTransaction(async (client) => {
    const receipt = payload?.Body?.stkCallback?.CallbackMetadata?.Item?.find?.((i: { Name: string }) => i.Name === 'MpesaReceiptNumber')?.Value
      ?? payload?.mpesaReceiptNumber
    const phone = payload?.PhoneNumber ?? payload?.phone_number
    const amount = payload?.TransAmount ?? payload?.amount

    if (receipt) {
      const { rows: dup } = await client.query(`SELECT id FROM mpesa_transactions WHERE mpesa_receipt_number = $1`, [receipt])
      if (dup[0]) return { duplicate: true }
    }

    let ispClientId = payload?.isp_client_id
    if (!ispClientId && phone) {
      const { rows: clients } = await client.query(
        `SELECT id FROM isp_clients WHERE phone LIKE $1 AND deleted_at IS NULL LIMIT 1`,
        [`%${String(phone).slice(-9)}`],
      )
      ispClientId = clients[0]?.id
    }

    const { rows: txnRows } = await client.query(
      `INSERT INTO mpesa_transactions (isp_client_id, mpesa_receipt_number, phone_number, amount, status, raw_callback_payload)
       VALUES ($1,$2,$3,$4,'completed',$5) RETURNING *`,
      [ispClientId ?? null, receipt, phone, amount, JSON.stringify(payload)],
    )

    if (ispClientId && amount) {
      const rate = await getExchangeRate(client, 'KES')
      const { rows: buRows } = await client.query(`SELECT id, code FROM business_units WHERE code = 'EF' LIMIT 1`)
      const buId = buRows[0]?.id
      const { rows: clientRows } = await client.query(`SELECT customer_id FROM isp_clients WHERE id = $1`, [ispClientId])
      if (clientRows[0]?.customer_id && buId) {
        const invoiceNumber = await nextDocumentNumber(client, buId, 'invoice', 'EF-INV')
        const { rows: invRows } = await client.query(
          `INSERT INTO invoices (invoice_number, customer_id, business_unit_id, line_items, subtotal, tax_amount, total_amount, currency, amount_in_kes, status, due_date, amount_paid, exchange_rate_at_issue, created_by)
           VALUES ($1,$2,$3,'[]',$4,0,$4,'KES',$4,'paid',CURRENT_DATE,$4,1,NULL) RETURNING *`,
          [invoiceNumber, clientRows[0].customer_id, buId, amount, amount],
        )
        const { rows: payRows } = await client.query(
          `INSERT INTO payments (invoice_id, amount, currency, amount_in_kes, payment_method, reference_number, reconciled, reconciled_at, created_by)
           VALUES ($1,$2,'KES',$2,'mpesa',$3,TRUE,NOW(),NULL) RETURNING *`,
          [invRows[0].id, amount, receipt],
        )
        await client.query(`UPDATE mpesa_transactions SET payment_id = $1 WHERE id = $2`, [payRows[0].id, txnRows[0].id])
        await client.query(
          `UPDATE billing_statements SET status = 'paid', invoice_id = $1, updated_at = NOW()
           WHERE subscription_id IN (SELECT id FROM subscriptions WHERE isp_client_id = $2) AND status = 'pending'`,
          [invRows[0].id, ispClientId],
        )
        const { rows: subRows } = await client.query(`SELECT * FROM subscriptions WHERE isp_client_id = $1`, [ispClientId])
        if (subRows[0]) {
          const next = new Date(subRows[0].next_billing_date)
          next.setMonth(next.getMonth() + 1)
          await client.query(`UPDATE subscriptions SET next_billing_date = $1, status = 'active', updated_at = NOW() WHERE id = $2`, [next.toISOString().slice(0, 10), subRows[0].id])
        }
      }
    }
    return { duplicate: false, transaction: txnRows[0] }
  })
  res.json(result)
}))

router.get('/dashboard', asyncHandler(async (_req, res) => {
  const { rows: active } = await query(`SELECT COUNT(*)::int AS n FROM subscriptions WHERE status = 'active' AND deleted_at IS NULL`)
  const { rows: overdue } = await query(`SELECT COUNT(*)::int AS n FROM billing_statements WHERE status = 'overdue' AND deleted_at IS NULL`)
  const { rows: total } = await query(`SELECT COUNT(*)::int AS n FROM billing_statements WHERE deleted_at IS NULL`)
  const { rows: mrr } = await query(
    `SELECT COALESCE(SUM(sp.price),0) AS mrr FROM subscriptions s
     JOIN service_plans sp ON sp.id = s.service_plan_id WHERE s.status = 'active'`,
  )
  const { rows: autoPaid } = await query(
    `SELECT COUNT(*)::int AS n FROM mpesa_transactions WHERE status = 'completed'`,
  )
  const overduePct = total[0].n > 0 ? ((overdue[0].n / total[0].n) * 100).toFixed(1) : '0'
  res.json({
    activeSubscriptions: active[0].n,
    mrr: mrr[0].mrr,
    overduePercent: overduePct,
    automationRate: total[0].n > 0 ? ((autoPaid[0].n / total[0].n) * 100).toFixed(1) : '0',
  })
}))

export default router
