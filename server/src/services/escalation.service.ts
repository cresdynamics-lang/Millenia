import type { PoolClient } from 'pg'
import { query } from '../db/pool.js'

export async function createNotification(
  client: PoolClient,
  opts: {
    userId: string
    type: string
    message: string
    relatedTable?: string
    relatedId?: string
    createdBy?: string
  },
): Promise<void> {
  await client.query(
    `INSERT INTO notifications (user_id, type, message, related_table, related_id, created_by)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [opts.userId, opts.type, opts.message, opts.relatedTable ?? null, opts.relatedId ?? null, opts.createdBy ?? opts.userId],
  )
}

/** SMS/WhatsApp/email — logs to external_notifications; integrate provider in production */
export async function sendExternalNotification(
  client: PoolClient,
  opts: {
    recipient: string
    channel: 'sms' | 'whatsapp' | 'email'
    message: string
    relatedTable?: string
    relatedId?: string
  },
): Promise<void> {
  await client.query(
    `INSERT INTO external_notifications (recipient, channel, message, status, related_table, related_id)
     VALUES ($1, $2, $3, 'queued', $4, $5)`,
    [opts.recipient, opts.channel, opts.message, opts.relatedTable ?? null, opts.relatedId ?? null],
  )
  if (process.env.NODE_ENV !== 'production') {
    console.log(`[notify:${opts.channel}] → ${opts.recipient}: ${opts.message.slice(0, 80)}...`)
  }
}

export async function notifyDirectorsCriticalAlert(
  client: PoolClient,
  message: string,
  relatedId: string,
): Promise<void> {
  const { rows: directors } = await client.query(
    `SELECT id, phone, email FROM users WHERE role IN ('director', 'admin') AND deleted_at IS NULL`,
  )
  for (const dir of directors) {
    await createNotification(client, {
      userId: dir.id,
      type: 'network_critical',
      message,
      relatedTable: 'network_alerts',
      relatedId,
    })
    if (dir.phone) {
      await sendExternalNotification(client, {
        recipient: dir.phone,
        channel: 'sms',
        message,
        relatedTable: 'network_alerts',
        relatedId,
      })
    }
  }
}

export async function escalateOverdueTickets(): Promise<number> {
  const { rows } = await query(
    `SELECT t.id, t.ticket_number, t.assigned_to, t.sla_due_at, d.hod_user_id
     FROM tickets t
     LEFT JOIN departments d ON d.id = t.department_id
     WHERE t.deleted_at IS NULL
       AND t.status NOT IN ('resolved', 'closed')
       AND t.sla_due_at < NOW()
       AND t.assigned_to IS NOT NULL`,
  )

  let count = 0
  for (const ticket of rows) {
    await query(
      `INSERT INTO notifications (user_id, type, message, related_table, related_id)
       VALUES ($1, 'sla_breach', $2, 'tickets', $3)`,
      [ticket.assigned_to, `SLA breached: ${ticket.ticket_number}`, ticket.id],
    )
    if (ticket.hod_user_id) {
      await query(
        `INSERT INTO notifications (user_id, type, message, related_table, related_id)
         VALUES ($1, 'sla_escalation', $2, 'tickets', $3)`,
        [ticket.hod_user_id, `Escalated SLA breach: ${ticket.ticket_number}`, ticket.id],
      )
    }
    count++
  }
  return count
}

export async function markOverdueInvoices(): Promise<number> {
  const { rowCount } = await query(
    `UPDATE invoices SET status = 'overdue', updated_at = NOW()
     WHERE deleted_at IS NULL AND status IN ('sent', 'partial') AND due_date < CURRENT_DATE`,
  )
  return rowCount ?? 0
}

/** Overdue tasks: 3 days → HOD, 7 days → Management (director role users) */
export async function escalateOverdueTasks(): Promise<number> {
  const { rows: hodTasks } = await query(
    `SELECT t.id, t.title, t.due_date, d.hod_user_id
     FROM tasks t
     JOIN departments d ON d.id = t.department_id
     WHERE t.deleted_at IS NULL AND t.status NOT IN ('done')
       AND t.due_date IS NOT NULL AND t.due_date < CURRENT_DATE - INTERVAL '3 days'
       AND t.due_date >= CURRENT_DATE - INTERVAL '7 days'
       AND d.hod_user_id IS NOT NULL`,
  )
  for (const task of hodTasks) {
    await query(
      `INSERT INTO notifications (user_id, type, message, related_table, related_id)
       SELECT $1, 'task_overdue_hod', $2, 'tasks', $3
       WHERE NOT EXISTS (
         SELECT 1 FROM notifications n WHERE n.related_id = $3 AND n.type = 'task_overdue_hod'
           AND n.created_at > NOW() - INTERVAL '1 day'
       )`,
      [task.hod_user_id, `Task overdue (3+ days): ${task.title}`, task.id],
    )
  }

  const { rows: mgmtTasks } = await query(
    `SELECT t.id, t.title FROM tasks t
     WHERE t.deleted_at IS NULL AND t.status NOT IN ('done')
       AND t.due_date IS NOT NULL AND t.due_date < CURRENT_DATE - INTERVAL '7 days'`,
  )
  const { rows: directors } = await query(`SELECT id FROM users WHERE role = 'director' AND deleted_at IS NULL`)
  for (const task of mgmtTasks) {
    for (const dir of directors) {
      await query(
        `INSERT INTO notifications (user_id, type, message, related_table, related_id)
         SELECT $1, 'task_overdue_mgmt', $2, 'tasks', $3
         WHERE NOT EXISTS (
           SELECT 1 FROM notifications n WHERE n.related_id = $3 AND n.type = 'task_overdue_mgmt'
             AND n.user_id = $1 AND n.created_at > NOW() - INTERVAL '1 day'
         )`,
        [dir.id, `Task overdue (7+ days): ${task.title}`, task.id],
      )
    }
  }
  return hodTasks.length + mgmtTasks.length
}
