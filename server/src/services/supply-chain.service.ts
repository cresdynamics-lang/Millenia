import { query } from '../db/pool.js'
import { createNotification } from './escalation.service.js'

/**
 * Expire requisitions where HOD did not act within the 2 working-day window.
 * NO escalation — status simply becomes 'expired' and requester is notified.
 * Per Millenia Clarification 2 — do not add escalation logic here.
 */
export async function expireOverdueRequisitions(): Promise<number> {
  const { rows } = await query(
    `SELECT id, requisition_number, requested_by
     FROM requisitions
     WHERE deleted_at IS NULL
       AND status = 'pending_hod'
       AND hod_action_deadline < NOW()`,
  )

  for (const req of rows) {
    await query(
      `UPDATE requisitions SET status = 'expired', updated_at = NOW() WHERE id = $1`,
      [req.id],
    )
    await query(
      `INSERT INTO notifications (user_id, type, message, related_table, related_id)
       VALUES ($1, 'requisition_expired', $2, 'requisitions', $3)`,
      [
        req.requested_by,
        `Requisition ${req.requisition_number} expired — HOD did not act within 2 working days. You may resubmit.`,
        req.id,
      ],
    )
  }

  return rows.length
}
