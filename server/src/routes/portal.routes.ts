import { Router, type Request, type Response, type NextFunction } from 'express'
import { query } from '../db/pool.js'
import { asyncHandler } from '../middleware/errorHandler.js'
import { nextTicketNumber } from '../services/sequence.service.js'
import { withTransaction } from '../db/pool.js'

const router = Router()

interface PortalRequest extends Request {
  portal?: { customerId: string; clientId: string }
}

function portalAuth(req: Request, res: Response, next: NextFunction) {
  const token = req.headers['x-portal-token']
  if (!token || typeof token !== 'string') {
    res.status(401).json({ error: 'Portal auth required' })
    return
  }
  try {
    ;(req as PortalRequest).portal = JSON.parse(Buffer.from(token, 'base64').toString())
    next()
  } catch {
    res.status(401).json({ error: 'Invalid portal token' })
  }
}

router.post('/auth', asyncHandler(async (req, res) => {
  const { phone, accountNumber } = req.body
  const { rows } = await query(
    `SELECT ic.id, ic.name, ic.account_number, c.id AS customer_id, c.email
     FROM isp_clients ic
     JOIN customers c ON c.id = ic.customer_id
     WHERE ic.phone = $1 AND ic.account_number = $2 AND ic.deleted_at IS NULL`,
    [phone, accountNumber],
  )
  if (!rows[0]) {
    res.status(401).json({ error: 'Invalid credentials' })
    return
  }
  res.json({
    portalToken: Buffer.from(JSON.stringify({ customerId: rows[0].customer_id, clientId: rows[0].id })).toString('base64'),
    client: rows[0],
  })
}))

router.post('/tickets', portalAuth, asyncHandler(async (req, res) => {
  const portal = (req as PortalRequest).portal!
  const { subject, description, category } = req.body
  const result = await withTransaction(async (client) => {
    const ticketNumber = await nextTicketNumber(client)
    const { rows } = await client.query(
      `INSERT INTO tickets (ticket_number, subject, description, category, priority, raised_by_customer_id, status, sla_due_at)
       VALUES ($1,$2,$3,$4,'medium',$5,'open', NOW() + INTERVAL '24 hours') RETURNING id, ticket_number, subject, status, created_at`,
      [ticketNumber, subject, description, category ?? 'general', portal.customerId],
    )
    return rows[0]
  })
  res.status(201).json(result)
}))

router.get('/tickets', portalAuth, asyncHandler(async (req, res) => {
  const portal = (req as PortalRequest).portal!
  const { rows } = await query(
    `SELECT id, ticket_number, subject, status, created_at, resolved_at FROM tickets
     WHERE raised_by_customer_id = $1 AND deleted_at IS NULL ORDER BY created_at DESC`,
    [portal.customerId],
  )
  res.json({ data: rows })
}))

router.get('/tickets/:id', portalAuth, asyncHandler(async (req, res) => {
  const portal = (req as PortalRequest).portal!
  const { rows } = await query(
    `SELECT id, ticket_number, subject, description, status, created_at, resolved_at FROM tickets
     WHERE id = $1 AND raised_by_customer_id = $2 AND deleted_at IS NULL`,
    [req.params.id, portal.customerId],
  )
  if (!rows[0]) { res.status(404).json({ error: 'Not found' }); return }
  const { rows: comments } = await query(
    `SELECT comment, created_at FROM ticket_comments WHERE ticket_id = $1 AND is_internal_note = FALSE ORDER BY created_at`,
    [req.params.id],
  )
  res.json({ ...rows[0], comments })
}))

export default router
