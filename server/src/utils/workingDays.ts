/**
 * Working-days calculator for requisition HOD deadlines.
 * Default: Mon–Fri only (excludes weekends).
 * TODO: Confirm with Nelson whether Kenyan public holidays should be excluded.
 */
export function isWorkingDay(date: Date): boolean {
  const day = date.getDay()
  return day !== 0 && day !== 6
}

export function addWorkingDays(from: Date, workingDays: number): Date {
  const result = new Date(from)
  let added = 0
  while (added < workingDays) {
    result.setDate(result.getDate() + 1)
    if (isWorkingDay(result)) added++
  }
  return result
}

export function workingDaysUntil(deadline: Date): number {
  const now = new Date()
  if (deadline <= now) return 0
  let count = 0
  const cursor = new Date(now)
  while (cursor < deadline) {
    cursor.setDate(cursor.getDate() + 1)
    if (isWorkingDay(cursor)) count++
  }
  return count
}

export function hoursUntil(deadline: Date): number {
  return (deadline.getTime() - Date.now()) / (1000 * 60 * 60)
}
