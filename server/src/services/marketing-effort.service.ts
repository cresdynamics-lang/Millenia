import { query } from '../db/pool.js'

/** Derives effort_percent from published content volume — OPEN QUESTION: confirm proxy vs timesheet-based with Nelson/Lucky */
export async function recalculateEffortAllocation(period: string): Promise<void> {
  const { rows: published } = await query(
    `SELECT business_unit_id, COUNT(*)::int AS cnt FROM content_calendar_items
     WHERE status = 'published' AND deleted_at IS NULL
       AND TO_CHAR(scheduled_date, 'YYYY-"M"MM') = $1
     GROUP BY business_unit_id`,
    [period],
  )
  const total = published.reduce((s, r) => s + r.cnt, 0)
  if (total === 0) return

  for (const row of published) {
    const effortPercent = Math.round((row.cnt / total) * 10000) / 100
    await query(
      `INSERT INTO marketing_effort_allocation (business_unit_id, period, effort_percent, target_percent, created_by)
       VALUES ($1, $2, $3, COALESCE((SELECT target_percent FROM marketing_effort_allocation WHERE business_unit_id = $1 AND period = $2), 0), NULL)
       ON CONFLICT (business_unit_id, period) DO UPDATE SET effort_percent = EXCLUDED.effort_percent, updated_at = NOW()`,
      [row.business_unit_id, period, effortPercent],
    )
  }
}

export function currentMarketingPeriod(): string {
  const d = new Date()
  return `${d.getFullYear()}-M${String(d.getMonth() + 1).padStart(2, '0')}`
}
