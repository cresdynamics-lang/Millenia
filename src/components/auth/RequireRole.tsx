import type { ReactNode } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '@/store/auth'
import { hasRole } from '@/hooks/usePermissions'
import type { UserRole } from '@/types'

interface RequireRoleProps {
  roles: UserRole[]
  children: ReactNode
}

export function RequireRole({ roles, children }: RequireRoleProps) {
  const { role } = useAuth()
  if (!hasRole(role, roles)) return <Navigate to="/dashboard" replace />
  return <>{children}</>
}
