import type { PoolClient } from 'pg'
import { query } from '../db/pool.js'
import { nextTicketNumber } from './sequence.service.js'
import { writeAuditLog } from './audit.service.js'

export async function createNetworkTicket(
  client: PoolClient,
  opts: {
    siteName: string
    alertType: string
    severity: string
    alertId: string
    businessUnitId?: string
    departmentId?: string
    createdBy?: string
  },
): Promise<string> {
  const ticketNumber = await nextTicketNumber(client)
  const subject = `[Network] ${opts.siteName} — ${opts.alertType}`
  const description = `Auto-created from network alert (${opts.severity}): ${opts.alertType} at site ${opts.siteName}. Alert ID: ${opts.alertId}`
  const priority = opts.severity === 'critical' ? 'critical' : opts.severity === 'major' ? 'high' : 'medium'
  const slaDue = new Date(Date.now() + (priority === 'critical' ? 4 : 8) * 60 * 60 * 1000)

  const { rows } = await client.query(
    `INSERT INTO tickets (ticket_number, subject, description, category, priority, raised_by_user_id, business_unit_id, department_id, sla_due_at, created_by)
     VALUES ($1,$2,$3,'network',$4,$5,$6,$7,$8,$5) RETURNING id`,
    [ticketNumber, subject, description, priority, opts.createdBy ?? null, opts.businessUnitId ?? null, opts.departmentId ?? null, slaDue],
  )

  await writeAuditLog(client, {
    tableName: 'tickets',
    recordId: rows[0].id,
    action: 'create',
    changedBy: opts.createdBy ?? null,
    newValues: { ...rows[0], source: 'network_monitoring' },
  })

  return rows[0].id
}

export async function computeSlaDueHours(priority: string, businessUnitId?: string): Promise<Date> {
  const { rows } = await query(
    `SELECT response_time_hours FROM sla_policies
     WHERE priority = $1 AND (business_unit_id = $2 OR business_unit_id IS NULL)
     ORDER BY business_unit_id NULLS LAST LIMIT 1`,
    [priority, businessUnitId ?? null],
  )
  const hours = rows[0]?.response_time_hours ?? 24
  return new Date(Date.now() + hours * 60 * 60 * 1000)
}
