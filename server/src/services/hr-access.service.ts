import type { AuthUser } from '../types/index.js'

/** Field-level access: salary/bank visible to Director, Admin, HR access, or Finance roles */
export function canViewSensitiveHrFields(user: AuthUser): boolean {
  return user.role === 'admin' || user.role === 'director' || user.hrAccess === true
}

export function canViewDisciplinary(user: AuthUser, employeeHodId?: string | null): boolean {
  if (user.role === 'admin' || user.role === 'director' || user.hrAccess) return true
  return false
}

export function stripSensitiveEmployeeFields<T extends Record<string, unknown>>(
  row: T,
  user: AuthUser,
): T {
  if (canViewSensitiveHrFields(user)) return row
  const copy = { ...row }
  delete copy.basic_salary
  delete copy.bank_name
  delete copy.bank_account_number
  delete copy.bank_branch
  delete copy.allowances
  if (copy.contract && typeof copy.contract === 'object') {
    const c = { ...(copy.contract as Record<string, unknown>) }
    delete c.basic_salary
    delete c.allowances
    ;(copy as Record<string, unknown>).contract = c
  }
  return copy
}
