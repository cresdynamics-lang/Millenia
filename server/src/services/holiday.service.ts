import { query } from '../db/pool.js'

export async function isPublicHoliday(date: Date, businessUnitId?: string | null): Promise<boolean> {
  const dateStr = date.toISOString().slice(0, 10)
  const { rows } = await query(
    `SELECT 1 FROM public_holidays WHERE date = $1
     AND (applies_to = 'all' OR business_unit_id = $2)
     LIMIT 1`,
    [dateStr, businessUnitId ?? null],
  )
  return rows.length > 0
}

export async function isWorkingDayAsync(date: Date, businessUnitId?: string | null): Promise<boolean> {
  const day = date.getDay()
  if (day === 0 || day === 6) return false
  return !(await isPublicHoliday(date, businessUnitId))
}

export async function addWorkingDaysAsync(from: Date, workingDays: number, businessUnitId?: string | null): Promise<Date> {
  const result = new Date(from)
  let added = 0
  while (added < workingDays) {
    result.setDate(result.getDate() + 1)
    if (await isWorkingDayAsync(result, businessUnitId)) added++
  }
  return result
}
