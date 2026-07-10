import type { PoolClient } from 'pg'

export async function writeAuditLog(
  client: PoolClient,
  opts: {
    tableName: string
    recordId: string
    action: 'create' | 'update' | 'delete'
    changedBy: string | null
    oldValues?: Record<string, unknown> | null
    newValues?: Record<string, unknown> | null
    ipAddress?: string | null
  },
): Promise<void> {
  await client.query(
    `INSERT INTO audit_log (table_name, record_id, action, changed_by, old_values, new_values, ip_address)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [
      opts.tableName,
      opts.recordId,
      opts.action,
      opts.changedBy,
      opts.oldValues ? JSON.stringify(opts.oldValues) : null,
      opts.newValues ? JSON.stringify(opts.newValues) : null,
      opts.ipAddress ?? null,
    ],
  )
}
