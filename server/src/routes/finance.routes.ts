import { Router } from 'express'
import { query, withTransaction } from '../db/pool.js'
import { authenticate, requireRoles } from '../middleware/auth.js'
import { asyncHandler } from '../middleware/errorHandler.js'
import { buildRbacScope, departmentScope } from '../types/index.js'
import { writeAuditLog } from '../services/audit.service.js'
import { getExchangeRate, toKes } from '../services/currency.service.js'
import { nextDocumentNumber, nextJournalNumber } from '../services/sequence.service.js'

const router = Router()
router.use(authenticate)

router.get('/exchange-rates', asyncHandler(async (_req, res) => {
  const { rows } = await query(
    `SELECT DISTINCT ON (currency_code) currency_code, rate_to_kes, source, effective_date
     FROM exchange_rates WHERE deleted_at IS NULL
     ORDER BY currency_code, effective_date DESC`,
  )
  res.json({ data: rows })
}))

router.post('/exchange-rates', requireRoles('admin', 'director'), asyncHandler(async (req, res) => {
  const { currencyCode, rateToKes, source = 'manual', effectiveDate } = req.body
  const { rows } = await query(
    `INSERT INTO exchange_rates (currency_code, rate_to_kes, source, effective_date, created_by)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (currency_code, effective_date) DO UPDATE SET rate_to_kes = $2, updated_at = NOW()
     RETURNING *`,
    [currencyCode, rateToKes, source, effectiveDate ?? new Date().toISOString().slice(0, 10), req.user!.id],
  )
  res.status(201).json(rows[0])
}))

// ─── Chart of Accounts ──────────────────────────────────────────────────────

router.get('/accounts', asyncHandler(async (_req, res) => {
  const { rows } = await query(
    `SELECT * FROM chart_of_accounts WHERE deleted_at IS NULL ORDER BY account_code`,
  )
  res.json({ data: rows })
}))

// ─── Journal Entries ──────────────────────────────────────────────────────────

router.post('/journal-entries', requireRoles('admin', 'director', 'hod'), asyncHandler(async (req, res) => {
  const { entryDate, description, lines } = req.body as {
    entryDate?: string
    description?: string
    lines: { accountId: string; debitAmount?: number; creditAmount?: number; currency?: string; description?: string }[]
  }
  if (!lines?.length) {
    res.status(400).json({ error: 'Journal lines required' })
    return
  }
  const result = await withTransaction(async (client) => {
    let totalDebit = 0
    let totalCredit = 0
    const entryNumber = await nextJournalNumber(client)
    const { rows: entryRows } = await client.query(
      `INSERT INTO journal_entries (entry_number, entry_date, description, created_by, department_id)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [entryNumber, entryDate ?? new Date().toISOString().slice(0, 10), description, req.user!.id, req.user!.departmentId],
    )
    const entry = entryRows[0]
    for (const line of lines) {
      const debit = line.debitAmount ?? 0
      const credit = line.creditAmount ?? 0
      totalDebit += debit
      totalCredit += credit
      const currency = line.currency ?? 'KES'
      const rate = await getExchangeRate(client, currency, entry.entry_date)
      await client.query(
        `INSERT INTO journal_entry_lines (journal_entry_id, account_id, debit_amount, credit_amount, currency, amount_in_kes, description, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [entry.id, line.accountId, debit, credit, currency, toKes(debit || credit, rate), line.description, req.user!.id],
      )
    }
    if (Math.abs(totalDebit - totalCredit) > 0.001) {
      throw Object.assign(new Error('Debits must equal credits before saving'), { status: 400 })
    }
    await writeAuditLog(client, { tableName: 'journal_entries', recordId: entry.id, action: 'create', changedBy: req.user!.id, newValues: entry, ipAddress: req.ip })
    return entry
  })
  res.status(201).json(result)
}))

router.post('/journal-entries/:id/post', requireRoles('admin', 'director', 'hod'), asyncHandler(async (req, res) => {
  const result = await withTransaction(async (client) => {
    const { rows: entryRows } = await client.query(`SELECT * FROM journal_entries WHERE id = $1 AND deleted_at IS NULL`, [req.params.id])
    const entry = entryRows[0]
    if (!entry) throw Object.assign(new Error('Entry not found'), { status: 404 })
    if (entry.status !== 'draft') throw Object.assign(new Error('Only draft entries can be posted'), { status: 400 })
    const { rows: lines } = await client.query(`SELECT debit_amount, credit_amount FROM journal_entry_lines WHERE journal_entry_id = $1`, [entry.id])
    const totalDebit = lines.reduce((s, l) => s + parseFloat(l.debit_amount), 0)
    const totalCredit = lines.reduce((s, l) => s + parseFloat(l.credit_amount), 0)
    if (Math.abs(totalDebit - totalCredit) > 0.001) {
      throw Object.assign(new Error('Cannot post: debits do not equal credits'), { status: 400 })
    }
    const { rows } = await client.query(
      `UPDATE journal_entries SET status = 'posted', posted_by = $1, posted_at = NOW(), updated_at = NOW() WHERE id = $2 RETURNING *`,
      [req.user!.id, entry.id],
    )
    await writeAuditLog(client, { tableName: 'journal_entries', recordId: entry.id, action: 'update', changedBy: req.user!.id, oldValues: entry, newValues: rows[0], ipAddress: req.ip })
    return rows[0]
  })
  res.json(result)
}))

// ─── Invoices ───────────────────────────────────────────────────────────────

router.get('/invoices', asyncHandler(async (req, res) => {
  const scope = buildRbacScope(req.user!)
  const { clause, params } = departmentScope(scope, 'i')
  const { rows } = await query(
    `SELECT i.*, c.name AS customer_name FROM invoices i
     JOIN customers c ON c.id = i.customer_id
     WHERE i.deleted_at IS NULL AND ${clause}
     ORDER BY i.created_at DESC LIMIT 100`,
    params,
  )
  res.json({ data: rows })
}))

router.post('/invoices', requireRoles('admin', 'director', 'hod'), asyncHandler(async (req, res) => {
  const { customerId, businessUnitId, lineItems, subtotal, taxAmount, totalAmount, currency, dueDate } = req.body
  const result = await withTransaction(async (client) => {
    const { rows: buRows } = await client.query(`SELECT code FROM business_units WHERE id = $1`, [businessUnitId])
    const prefix = `${buRows[0]?.code ?? 'INV'}-INV`
    const invoiceNumber = await nextDocumentNumber(client, businessUnitId, 'invoice', prefix)
    const rate = await getExchangeRate(client, currency ?? 'KES')
    const { rows } = await client.query(
      `INSERT INTO invoices (invoice_number, customer_id, business_unit_id, department_id, line_items, subtotal, tax_amount, total_amount, currency, amount_in_kes, due_date, exchange_rate_at_issue, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING *`,
      [invoiceNumber, customerId, businessUnitId, req.user!.departmentId, JSON.stringify(lineItems), subtotal, taxAmount, totalAmount, currency ?? 'KES', toKes(totalAmount, rate), dueDate, rate, req.user!.id],
    )
    await writeAuditLog(client, { tableName: 'invoices', recordId: rows[0].id, action: 'create', changedBy: req.user!.id, newValues: rows[0], ipAddress: req.ip })
    return rows[0]
  })
  res.status(201).json(result)
}))

router.post('/invoices/:id/send', asyncHandler(async (req, res) => {
  const { rows } = await query(
    `UPDATE invoices SET status = 'sent', updated_at = NOW() WHERE id = $1 AND status = 'draft' RETURNING *`,
    [req.params.id],
  )
  if (!rows[0]) { res.status(404).json({ error: 'Invoice not found or not draft' }); return }
  res.json(rows[0])
}))

// ─── Payments ─────────────────────────────────────────────────────────────────

router.get('/payments/unreconciled', asyncHandler(async (_req, res) => {
  const { rows } = await query(
    `SELECT p.*, i.invoice_number FROM payments p
     LEFT JOIN invoices i ON i.id = p.invoice_id
     WHERE p.reconciled = FALSE AND p.deleted_at IS NULL ORDER BY p.created_at DESC`,
  )
  res.json({ data: rows })
}))

router.post('/payments', requireRoles('admin', 'director', 'hod', 'staff'), asyncHandler(async (req, res) => {
  const { invoiceId, amount, currency, paymentMethod, referenceNumber, receivedDate } = req.body
  const result = await withTransaction(async (client) => {
    if (referenceNumber) {
      const { rows: dup } = await client.query(`SELECT id FROM payments WHERE reference_number = $1`, [referenceNumber])
      if (dup[0]) return dup[0]
    }
    const rate = await getExchangeRate(client, currency ?? 'KES', receivedDate)
    const amountInKes = toKes(amount, rate)
    const { rows } = await client.query(
      `INSERT INTO payments (invoice_id, amount, currency, amount_in_kes, payment_method, reference_number, received_date, reconciled, reconciled_by, reconciled_at, created_by, department_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,TRUE,$8,NOW(),$8,$9) RETURNING *`,
      [invoiceId ?? null, amount, currency ?? 'KES', amountInKes, paymentMethod, referenceNumber, receivedDate ?? new Date().toISOString().slice(0, 10), req.user!.id, req.user!.departmentId],
    )
    if (invoiceId) {
      const { rows: invRows } = await client.query(`SELECT * FROM invoices WHERE id = $1`, [invoiceId])
      const inv = invRows[0]
      if (inv) {
        const newPaid = parseFloat(inv.amount_paid) + parseFloat(amount)
        const status = newPaid >= parseFloat(inv.total_amount) ? 'paid' : 'partial'
        await client.query(`UPDATE invoices SET amount_paid = $1, status = $2, updated_at = NOW() WHERE id = $3`, [newPaid, status, invoiceId])
      }
    }
    await writeAuditLog(client, { tableName: 'payments', recordId: rows[0].id, action: 'create', changedBy: req.user!.id, newValues: rows[0], ipAddress: req.ip })
    return rows[0]
  })
  res.status(201).json(result)
}))

router.post('/payments/tende-pay/webhook', asyncHandler(async (req, res) => {
  const { referenceNumber, amount, currency, invoiceId } = req.body
  const result = await withTransaction(async (client) => {
    const { rows: dup } = await client.query(`SELECT id FROM payments WHERE reference_number = $1`, [referenceNumber])
    if (dup[0]) return { duplicate: true, payment: dup[0] }
    const rate = await getExchangeRate(client, currency ?? 'KES')
    const { rows } = await client.query(
      `INSERT INTO payments (invoice_id, amount, currency, amount_in_kes, payment_method, reference_number, reconciled, created_by)
       VALUES ($1,$2,$3,$4,'tende_pay',$5,FALSE,NULL) RETURNING *`,
      [invoiceId ?? null, amount, currency ?? 'KES', toKes(amount, rate), referenceNumber],
    )
    return { duplicate: false, payment: rows[0] }
  })
  res.json(result)
}))

// ─── Reports (stubs with real aggregations) ───────────────────────────────────

router.get('/reports/trial-balance', asyncHandler(async (_req, res) => {
  const { rows } = await query(
    `SELECT a.account_code, a.account_name, a.account_type,
            COALESCE(SUM(jel.debit_amount),0) AS total_debit,
            COALESCE(SUM(jel.credit_amount),0) AS total_credit
     FROM chart_of_accounts a
     LEFT JOIN journal_entry_lines jel ON jel.account_id = a.id
     LEFT JOIN journal_entries je ON je.id = jel.journal_entry_id AND je.status = 'posted'
     WHERE a.deleted_at IS NULL
     GROUP BY a.id ORDER BY a.account_code`,
  )
  res.json({ data: rows })
}))

router.get('/reports/pnl', asyncHandler(async (req, res) => {
  const { from, to, business_unit } = req.query
  res.json({
    data: { revenue: 0, expenses: 0, netIncome: 0 },
    filters: { from, to, business_unit },
    note: 'Extend with business_unit filter on journal lines',
  })
}))

export default router
