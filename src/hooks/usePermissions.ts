import { useAuth } from '@/store/auth'
import type { UserRole } from '@/types'

export function usePermissions() {
  const { role, user } = useAuth()

  const isAdmin = role === 'admin'
  const isDirector = role === 'director' || isAdmin
  const isHod = role === 'hod'
  const isStaff = role === 'staff'

  return {
    role,
    user,
    canApprove: isDirector || isHod,
    canDelete: isDirector,
    canViewAllDepartments: isDirector,
    canManageUsers: isDirector || isAdmin,
    canEditCurrency: isDirector || isAdmin,
    canBulkGenerateBilling: isDirector || isHod,
    canEditServicePlans: isDirector || isAdmin,
    isDirector,
    isHod,
    isStaff,
  }
}

export function hasRole(userRole: UserRole | undefined, allowed: UserRole[]): boolean {
  if (!userRole) return false
  if (userRole === 'admin') return true
  return allowed.includes(userRole)
}
