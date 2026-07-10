import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'

type StatusVariant = 'rag' | 'priority' | 'status'

interface StatusBadgeProps {
  value: string
  variant?: StatusVariant
  className?: string
}

const statusMap: Record<string, 'success' | 'warning' | 'danger' | 'neutral' | 'primary' | 'default'> = {
  new: 'primary',
  contacted: 'default',
  qualified: 'warning',
  converted: 'success',
  lost: 'danger',
  draft: 'neutral',
  sent: 'primary',
  accepted: 'success',
  rejected: 'danger',
  expired: 'neutral',
  paid: 'success',
  overdue: 'danger',
  partial: 'warning',
  open: 'primary',
  in_progress: 'warning',
  resolved: 'success',
  closed: 'neutral',
  active: 'success',
  suspended: 'danger',
  pending: 'warning',
  confirmed: 'success',
  failed: 'danger',
  onboarding: 'warning',
  inactive: 'neutral',
  posted: 'success',
  low: 'neutral',
  medium: 'default',
  high: 'warning',
  critical: 'danger',
}

export function StatusBadge({ value, className }: StatusBadgeProps) {
  const normalized = value.toLowerCase().replace(/\s+/g, '_')
  const badgeVariant = statusMap[normalized] ?? 'default'
  const label = value.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())

  return (
    <Badge variant={badgeVariant} className={cn('capitalize', className)}>
      {label}
    </Badge>
  )
}

export function SLABadge({ deadline }: { deadline: string }) {
  const now = Date.now()
  const deadlineTime = new Date(deadline).getTime()
  const hoursLeft = (deadlineTime - now) / (1000 * 60 * 60)

  if (hoursLeft < 0) {
    return <Badge variant="danger">Breached</Badge>
  }
  if (hoursLeft < 4) {
    return <Badge variant="danger">{Math.ceil(hoursLeft)}h left</Badge>
  }
  if (hoursLeft < 12) {
    return <Badge variant="warning">{Math.ceil(hoursLeft)}h left</Badge>
  }
  return <Badge variant="success">{Math.ceil(hoursLeft)}h left</Badge>
}
