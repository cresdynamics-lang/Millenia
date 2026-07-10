import { Router } from 'express'
import { query, withTransaction } from '../db/pool.js'
import { authenticate, requireRoles } from '../middleware/auth.js'
import { asyncHandler } from '../middleware/errorHandler.js'
import { buildRbacScope, departmentScope } from '../types/index.js'
import { writeAuditLog } from '../services/audit.service.js'
import { nextRequisitionNumber, nextPONumber } from '../services/sequence.service.js'
import { addWorkingDaysAsync } from '../services/holiday.service.js'

const router = Router()
router.use(authenticate)

// ─── Budget Holders ───────────────────────────────────────────────────────────

router.get('/budget-holders', requireRoles('admin', 'director', 'hod'), asyncHandler(async (req, res) => {
  const scope = buildRbacScope(req.user!)
  let sql = `SELECT bh.*, d.name AS department_name FROM budget_holders bh
             JOIN departments d ON d.id = bh.department_id
             WHERE bh.deleted_at IS NULL`
  const params: string[] = []
  if (!scope.canViewAll && scope.departmentId) {
    sql += ` AND bh.department_id = $1`
    params.push(scope.departmentId)
  }
  sql += ` ORDER BY bh.fiscal_period DESC, d.name`
  const { rows } = await query(sql, params)
  res.json({ data: rows })
}))

router.post('/budget-holders', requireRoles('admin', 'director'), asyncHandler(async (req, res) => {
  const { departmentId, budgetCategory, budgetedAmount, currency, fiscalPeriod, glAccountId } = req.body
  const { rows } = await query(
    `INSERT INTO budget_holders (department_id, budget_category, budgeted_amount, currency, available_balance, fiscal_period, gl_account_id, set_by, created_by)
     VALUES ($1,$2,$3,$4,$3,$5,$6,$7,$7) RETURNING *`,
    [departmentId, budgetCategory, budgetedAmount, currency ?? 'KES', fiscalPeriod, glAccountId ?? null, req.user!.id],
  )
  res.status(201).json(rows[0])
}))

router.patch('/budget-holders/:id', requireRoles('admin', 'director'), asyncHandler(async (req, res) => {
  const { budgetedAmount } = req.body
  const { rows } = await query(
    `UPDATE budget_holders SET
       proposed_budgeted_amount = $1,
       pending_director_approval = TRUE,
       updated_at = NOW()
     WHERE id = $2 AND deleted_at IS NULL RETURNING *`,
    [budgetedAmount, req.params.id],
  )
  if (!rows[0]) { res.status(404).json({ error: 'Not found' }); return }
  res.json(rows[0])
}))

router.patch('/budget-holders/:id/approve', requireRoles('admin', 'director'), asyncHandler(async (req, res) => {
  const { rows: bh } = await query(`SELECT * FROM budget_holders WHERE id = $1`, [req.params.id])
  if (!bh[0]) { res.status(404).json({ error: 'Not found' }); return }
  const newAmount = bh[0].proposed_budgeted_amount ?? bh[0].budgeted_amount
  const diff = parseFloat(newAmount) - parseFloat(bh[0].budgeted_amount)
  const { rows } = await query(
    `UPDATE budget_holders SET
       budgeted_amount = $1,
       available_balance = available_balance + $2,
       proposed_budgeted_amount = NULL,
       pending_director_approval = FALSE,
       approved_by_director = $3,
       updated_at = NOW()
     WHERE id = $4 RETURNING *`,
    [newAmount, diff, req.user!.id, req.params.id],
  )
  res.json(rows[0])
}))

// ─── Requisitions ─────────────────────────────────────────────────────────────

router.post('/requisitions', asyncHandler(async (req, res) => {
  const { budgetHolderId, items, totalEstimatedAmount, currency } = req.body
  const result = await withTransaction(async (client) => {
    const { rows: bhRows } = await client.query(`SELECT * FROM budget_holders WHERE id = $1`, [budgetHolderId])
    const bh = bhRows[0]
    if (!bh) throw Object.assign(new Error('Budget holder not found'), { status: 404 })

    const { rows: deptRows } = await client.query(`SELECT hod_user_id, business_unit_id FROM departments WHERE id = $1`, [bh.department_id])
    const hodId = deptRows[0]?.hod_user_id
    if (!hodId) throw Object.assign(new Error('Department has no assigned HOD'), { status: 400 })

    const reqNumber = await nextRequisitionNumber(client)
    const deadline = await addWorkingDaysAsync(new Date(), 2, deptRows[0]?.business_unit_id)

    const { rows } = await client.query(
      `INSERT INTO requisitions (requisition_number, requested_by, department_id, budget_holder_id, items, total_estimated_amount, currency, status, hod_id, hod_action_deadline, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,'pending_hod',$8,$9,$2) RETURNING *`,
      [reqNumber, req.user!.id, bh.department_id, budgetHolderId, JSON.stringify(items), totalEstimatedAmount, currency ?? 'KES', hodId, deadline.toISOString(), req.user!.id],
    )
    await writeAuditLog(client, { tableName: 'requisitions', recordId: rows[0].id, action: 'create', changedBy: req.user!.id, newValues: rows[0], ipAddress: req.ip })
    return rows[0]
  })
  res.status(201).json(result)
}))

router.get('/requisitions', asyncHandler(async (req, res) => {
  const scope = buildRbacScope(req.user!)
  const { status, department } = req.query
  let sql = `SELECT r.*, u.name AS requester_name, bh.budget_category
             FROM requisitions r
             JOIN users u ON u.id = r.requested_by
             JOIN budget_holders bh ON bh.id = r.budget_holder_id
             WHERE r.deleted_at IS NULL`
  const params: string[] = []

  if (scope.role === 'hod' && scope.departmentId) {
    sql += ` AND r.department_id = $${params.length + 1}`
    params.push(scope.departmentId)
  } else if (scope.role === 'staff') {
    sql += ` AND r.requested_by = $${params.length + 1}`
    params.push(scope.userId)
  }

  if (status) { sql += ` AND r.status = $${params.length + 1}`; params.push(String(status)) }
  if (department) { sql += ` AND r.department_id = $${params.length + 1}`; params.push(String(department)) }

  sql += ` ORDER BY r.created_at DESC LIMIT 200`
  const { rows } = await query(sql, params)
  res.json({ data: rows })
}))

router.get('/requisitions/:id', asyncHandler(async (req, res) => {
  const { rows } = await query(
    `SELECT r.*, u.name AS requester_name, bh.budget_category, bh.available_balance, bh.budgeted_amount
     FROM requisitions r
     JOIN users u ON u.id = r.requested_by
     JOIN budget_holders bh ON bh.id = r.budget_holder_id
     WHERE r.id = $1 AND r.deleted_at IS NULL`,
    [req.params.id],
  )
  if (!rows[0]) { res.status(404).json({ error: 'Not found' }); return }
  res.json(rows[0])
}))

router.patch('/requisitions/:id/approve', requireRoles('admin', 'director', 'hod'), asyncHandler(async (req, res) => {
  const result = await withTransaction(async (client) => {
    const { rows: old } = await client.query(`SELECT * FROM requisitions WHERE id = $1`, [req.params.id])
    const requisition = old[0]
    if (!requisition) throw Object.assign(new Error('Not found'), { status: 404 })
    if (requisition.status !== 'pending_hod') throw Object.assign(new Error('Requisition is not pending HOD approval'), { status: 400 })
    if (req.user!.role === 'hod' && requisition.hod_id !== req.user!.id) {
      throw Object.assign(new Error('Only the assigned HOD can approve this requisition'), { status: 403 })
    }
    const { rows } = await client.query(
      `UPDATE requisitions SET status = 'approved', hod_action_at = NOW(), updated_at = NOW() WHERE id = $1 RETURNING *`,
      [req.params.id],
    )
    await writeAuditLog(client, { tableName: 'requisitions', recordId: req.params.id as string, action: 'update', changedBy: req.user!.id, oldValues: requisition, newValues: rows[0], ipAddress: req.ip })
    return rows[0]
  })
  res.json(result)
}))

router.patch('/requisitions/:id/reject', requireRoles('admin', 'director', 'hod'), asyncHandler(async (req, res) => {
  const { rejectionReason } = req.body
  if (!rejectionReason?.trim()) {
    res.status(400).json({ error: 'rejection_reason is required' })
    return
  }
  const result = await withTransaction(async (client) => {
    const { rows: old } = await client.query(`SELECT * FROM requisitions WHERE id = $1`, [req.params.id])
    const requisition = old[0]
    if (!requisition) throw Object.assign(new Error('Not found'), { status: 404 })
    if (requisition.hod_id !== req.user!.id && req.user!.role === 'hod') {
      throw Object.assign(new Error('Only the assigned HOD can reject'), { status: 403 })
    }
    const { rows } = await client.query(
      `UPDATE requisitions SET status = 'rejected', rejection_reason = $1, hod_action_at = NOW(), updated_at = NOW() WHERE id = $2 RETURNING *`,
      [rejectionReason, req.params.id],
    )
    await writeAuditLog(client, { tableName: 'requisitions', recordId: req.params.id as string, action: 'update', changedBy: req.user!.id, oldValues: requisition, newValues: rows[0], ipAddress: req.ip })
    return rows[0]
  })
  res.json(result)
}))

router.post('/requisitions/:id/resubmit', asyncHandler(async (req, res) => {
  const { items, totalEstimatedAmount } = req.body
  const result = await withTransaction(async (client) => {
    const { rows: old } = await client.query(`SELECT * FROM requisitions WHERE id = $1`, [req.params.id])
    const requisition = old[0]
    if (!requisition) throw Object.assign(new Error('Not found'), { status: 404 })
    if (requisition.status !== 'expired') throw Object.assign(new Error('Only expired requisitions can be resubmitted'), { status: 400 })
    if (requisition.requested_by !== req.user!.id) throw Object.assign(new Error('Only the original requester can resubmit'), { status: 403 })

    const { rows: deptRows } = await client.query(
      `SELECT d.business_unit_id FROM requisitions r JOIN departments d ON d.id = r.department_id WHERE r.id = $1`,
      [req.params.id],
    )
    const deadline = await addWorkingDaysAsync(new Date(), 2, deptRows[0]?.business_unit_id)
    const { rows } = await client.query(
      `UPDATE requisitions SET
         status = 'pending_hod', items = COALESCE($1, items),
         total_estimated_amount = COALESCE($2, total_estimated_amount),
         hod_action_deadline = $3, hod_action_at = NULL, rejection_reason = NULL, updated_at = NOW()
       WHERE id = $4 RETURNING *`,
      [items ? JSON.stringify(items) : null, totalEstimatedAmount, deadline.toISOString(), req.params.id],
    )
    return rows[0]
  })
  res.json(result)
}))

// ─── Purchase Orders ──────────────────────────────────────────────────────────
// Budget balance decrements at PO generation (default — confirm with Nelson if different)

router.post('/purchase-orders', requireRoles('admin', 'director', 'hod'), asyncHandler(async (req, res) => {
  const { requisitionId, supplierId, lineItems, totalAmount, currency, expectedDeliveryDate } = req.body
  const result = await withTransaction(async (client) => {
    const { rows: reqRows } = await client.query(`SELECT * FROM requisitions WHERE id = $1`, [requisitionId])
    const requisition = reqRows[0]
    if (!requisition) throw Object.assign(new Error('Requisition not found'), { status: 404 })
    if (requisition.status !== 'approved') throw Object.assign(new Error('Requisition must be approved'), { status: 400 })

    const { rows: bhRows } = await client.query(`SELECT * FROM budget_holders WHERE id = $1 FOR UPDATE`, [requisition.budget_holder_id])
    const bh = bhRows[0]
    if (parseFloat(bh.available_balance) < parseFloat(totalAmount)) {
      throw Object.assign(new Error('Insufficient budget balance'), { status: 400 })
    }

    const poNumber = await nextPONumber(client)
    const { rows: poRows } = await client.query(
      `INSERT INTO purchase_orders (po_number, requisition_id, supplier_id, line_items, total_amount, currency, expected_delivery_date, status, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,'sent',$8) RETURNING *`,
      [poNumber, requisitionId, supplierId, JSON.stringify(lineItems), totalAmount, currency ?? 'KES', expectedDeliveryDate, req.user!.id],
    )

    await client.query(
      `UPDATE budget_holders SET available_balance = available_balance - $1, updated_at = NOW() WHERE id = $2`,
      [totalAmount, requisition.budget_holder_id],
    )
    await client.query(`UPDATE requisitions SET status = 'po_generated', updated_at = NOW() WHERE id = $1`, [requisitionId])
    await writeAuditLog(client, { tableName: 'purchase_orders', recordId: poRows[0].id, action: 'create', changedBy: req.user!.id, newValues: poRows[0], ipAddress: req.ip })
    return poRows[0]
  })
  res.status(201).json(result)
}))

router.get('/purchase-orders', asyncHandler(async (_req, res) => {
  const { rows } = await query(
    `SELECT po.*, s.name AS supplier_name, r.requisition_number
     FROM purchase_orders po
     JOIN suppliers s ON s.id = po.supplier_id
     JOIN requisitions r ON r.id = po.requisition_id
     WHERE po.deleted_at IS NULL ORDER BY po.created_at DESC`,
  )
  res.json({ data: rows })
}))

router.patch('/purchase-orders/:id/receive', asyncHandler(async (req, res) => {
  const { receivedItems } = req.body as { receivedItems: { sku?: string; inventoryItemId?: string; quantity: number; description?: string }[] }
  const result = await withTransaction(async (client) => {
    const { rows: poRows } = await client.query(`SELECT * FROM purchase_orders WHERE id = $1`, [req.params.id])
    const po = poRows[0]
    if (!po) throw Object.assign(new Error('PO not found'), { status: 404 })

    for (const item of receivedItems ?? []) {
      let inventoryId = item.inventoryItemId
      if (!inventoryId && item.sku) {
        const { rows: inv } = await client.query(`SELECT id FROM inventory_items WHERE sku = $1`, [item.sku])
        inventoryId = inv[0]?.id
      }
      if (inventoryId) {
        await client.query(
          `UPDATE inventory_items SET quantity_on_hand = quantity_on_hand + $1, updated_at = NOW() WHERE id = $2`,
          [item.quantity, inventoryId],
        )
        await client.query(
          `INSERT INTO inventory_movements (inventory_item_id, movement_type, quantity, reference_type, reference_id, moved_by, created_by)
           VALUES ($1,'receipt',$2,'purchase_order',$3,$4,$4)`,
          [inventoryId, item.quantity, po.id, req.user!.id],
        )
      }
    }

    const allReceived = receivedItems?.length > 0
    const newStatus = allReceived ? 'received' : 'partially_received'
    const { rows } = await client.query(
      `UPDATE purchase_orders SET status = $1, updated_at = NOW() WHERE id = $2 RETURNING *`,
      [newStatus, req.params.id],
    )
    return rows[0]
  })
  res.json(result)
}))

// ─── Suppliers ────────────────────────────────────────────────────────────────

router.get('/suppliers', asyncHandler(async (req, res) => {
  const { search } = req.query
  let sql = `SELECT * FROM suppliers WHERE deleted_at IS NULL AND is_active = TRUE`
  const params: string[] = []
  if (search) { sql += ` AND name ILIKE $1`; params.push(`%${search}%`) }
  const { rows } = await query(sql, params)
  res.json({ data: rows })
}))

router.post('/suppliers', requireRoles('admin', 'director', 'hod'), asyncHandler(async (req, res) => {
  const { name, contactPerson, phone, email, address, category, paymentTerms } = req.body
  const { rows } = await query(
    `INSERT INTO suppliers (name, contact_person, phone, email, address, category, payment_terms, created_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
    [name, contactPerson, phone, email, address, category, paymentTerms, req.user!.id],
  )
  res.status(201).json(rows[0])
}))

// ─── Inventory ────────────────────────────────────────────────────────────────

router.get('/inventory', asyncHandler(async (req, res) => {
  const { low_stock } = req.query
  let sql = `SELECT * FROM inventory_items WHERE deleted_at IS NULL`
  if (low_stock === 'true') sql += ` AND quantity_on_hand <= reorder_level`
  sql += ` ORDER BY name`
  const { rows } = await query(sql)
  res.json({ data: rows })
}))

router.get('/inventory/:id/movements', asyncHandler(async (req, res) => {
  const { rows } = await query(
    `SELECT im.*, u.name AS moved_by_name FROM inventory_movements im
     JOIN users u ON u.id = im.moved_by
     WHERE im.inventory_item_id = $1 ORDER BY im.moved_at DESC`,
    [req.params.id],
  )
  res.json({ data: rows })
}))

// ─── Assets & Transfers ───────────────────────────────────────────────────────

router.get('/assets', asyncHandler(async (req, res) => {
  const { status, holder, category } = req.query
  let sql = `SELECT a.*, u.name AS holder_name FROM assets a
             LEFT JOIN users u ON u.id = a.current_holder_id
             WHERE a.deleted_at IS NULL`
  const params: string[] = []
  if (status) { sql += ` AND a.status = $${params.length + 1}`; params.push(String(status)) }
  if (holder) { sql += ` AND a.current_holder_id = $${params.length + 1}`; params.push(String(holder)) }
  if (category) { sql += ` AND a.category = $${params.length + 1}`; params.push(String(category)) }
  const { rows } = await query(sql, params)
  res.json({ data: rows })
}))

router.post('/assets/transfers', asyncHandler(async (req, res) => {
  const { assetId, toUserId, notes } = req.body
  const result = await withTransaction(async (client) => {
    const { rows: assetRows } = await client.query(`SELECT * FROM assets WHERE id = $1`, [assetId])
    const asset = assetRows[0]
    if (!asset) throw Object.assign(new Error('Asset not found'), { status: 404 })

    const { rows } = await client.query(
      `INSERT INTO asset_transfers (asset_id, from_user_id, to_user_id, transfer_status, initiated_by, notes, created_by)
       VALUES ($1,$2,$3,'pending_acceptance',$4,$5,$4) RETURNING *`,
      [assetId, asset.current_holder_id, toUserId, req.user!.id, notes],
    )
    await writeAuditLog(client, { tableName: 'asset_transfers', recordId: rows[0].id, action: 'create', changedBy: req.user!.id, newValues: rows[0], ipAddress: req.ip })
    return rows[0]
  })
  res.status(201).json(result)
}))

router.get('/assets/transfers/pending', asyncHandler(async (req, res) => {
  const { rows } = await query(
    `SELECT t.*, a.asset_tag, a.name AS asset_name, u.name AS from_user_name
     FROM asset_transfers t
     JOIN assets a ON a.id = t.asset_id
     LEFT JOIN users u ON u.id = t.from_user_id
     WHERE t.to_user_id = $1 AND t.transfer_status = 'pending_acceptance' AND t.deleted_at IS NULL
     ORDER BY t.initiated_at DESC`,
    [req.user!.id],
  )
  res.json({ data: rows })
}))

router.patch('/assets/transfers/:id/accept', asyncHandler(async (req, res) => {
  const result = await withTransaction(async (client) => {
    const { rows: tRows } = await client.query(`SELECT * FROM asset_transfers WHERE id = $1`, [req.params.id])
    const transfer = tRows[0]
    if (!transfer) throw Object.assign(new Error('Not found'), { status: 404 })
    if (transfer.to_user_id !== req.user!.id) throw Object.assign(new Error('Only the recipient can accept'), { status: 403 })
    if (transfer.transfer_status !== 'pending_acceptance') throw Object.assign(new Error('Transfer is not pending'), { status: 400 })

    await client.query(
      `UPDATE asset_transfers SET transfer_status = 'accepted', accepted_at = NOW(), updated_at = NOW() WHERE id = $1`,
      [req.params.id],
    )
    await client.query(
      `UPDATE assets SET current_holder_id = $1, status = 'issued', updated_at = NOW() WHERE id = $2`,
      [transfer.to_user_id, transfer.asset_id],
    )
    const { rows } = await client.query(`SELECT * FROM asset_transfers WHERE id = $1`, [req.params.id])
    return rows[0]
  })
  res.json(result)
}))

router.patch('/assets/transfers/:id/dispute', asyncHandler(async (req, res) => {
  const { disputeReason } = req.body
  if (!disputeReason?.trim()) { res.status(400).json({ error: 'dispute_reason is required' }); return }
  const { rows } = await query(
    `UPDATE asset_transfers SET transfer_status = 'disputed', dispute_reason = $1, updated_at = NOW()
     WHERE id = $2 AND to_user_id = $3 AND transfer_status = 'pending_acceptance' RETURNING *`,
    [disputeReason, req.params.id, req.user!.id],
  )
  if (!rows[0]) { res.status(404).json({ error: 'Not found or not authorized' }); return }
  res.json(rows[0])
}))

router.patch('/assets/transfers/:id/resolve', requireRoles('admin', 'director', 'hod'), asyncHandler(async (req, res) => {
  const { resolutionNote } = req.body
  const { rows } = await query(
    `UPDATE asset_transfers SET resolution_note = $1, resolved_by = $2, resolved_at = NOW(), updated_at = NOW()
     WHERE id = $3 AND transfer_status = 'disputed' RETURNING *`,
    [resolutionNote, req.user!.id, req.params.id],
  )
  if (!rows[0]) { res.status(404).json({ error: 'Not found' }); return }
  res.json(rows[0])
}))

export default router
