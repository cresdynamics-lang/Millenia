import { Navigate } from 'react-router-dom'
import { useAuth } from '@/store/auth'
import { usePermissions } from '@/hooks/usePermissions'

export function RoleHomeRedirect() {
  const { user } = useAuth()
  const { isStaff, isDirector, isHod } = usePermissions()

  if (user?.email === 'agent@millenia.co.ke') {
    return <Navigate to="/sales-agents/dashboard" replace />
  }
  if (isStaff) {
    return <Navigate to="/helpdesk/tickets" replace />
  }
  if (isDirector || isHod) {
    return <Navigate to="/operations" replace />
  }
  return <Navigate to="/operations" replace />
}
