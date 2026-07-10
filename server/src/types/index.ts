export type UserRole = 'admin' | 'director' | 'hod' | 'staff'

export interface AuthUser {
  id: string
  name: string
  email: string
  role: UserRole
  departmentId: string | null
  businessUnitId: string | null
  bdAccess?: boolean
  hrAccess?: boolean
}

export interface JwtPayload {
  sub: string
  role: UserRole
  departmentId: string | null
  type: 'access' | 'refresh' | 'portal'
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser
      ipAddress?: string
    }
  }
}

export interface RbacScope {
  role: UserRole
  userId: string
  departmentId: string | null
  canViewAll: boolean
}

export function buildRbacScope(user: AuthUser): RbacScope {
  return {
    role: user.role,
    userId: user.id,
    departmentId: user.departmentId,
    canViewAll: user.role === 'admin' || user.role === 'director',
  }
}

/** Returns SQL WHERE clause fragment + params for row-level scoping */
export function departmentScope(
  scope: RbacScope,
  alias: string,
  paramOffset = 1,
): { clause: string; params: string[] } {
  if (scope.canViewAll) return { clause: 'TRUE', params: [] }

  if (scope.role === 'hod' && scope.departmentId) {
    return {
      clause: `${alias}.department_id = $${paramOffset}`,
      params: [scope.departmentId],
    }
  }

  if (scope.role === 'staff') {
    return {
      clause: `(${alias}.created_by = $${paramOffset} OR ${alias}.assigned_agent_id = $${paramOffset} OR ${alias}.assigned_to = $${paramOffset})`,
      params: [scope.userId],
    }
  }

  return { clause: 'FALSE', params: [] }
}
