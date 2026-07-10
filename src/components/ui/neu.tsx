import { type LucideIcon } from 'lucide-react'
import { Link } from 'react-router-dom'
import { cn } from '@/lib/utils'

interface KpiCardProps {
  label: string
  value: string
  icon: LucideIcon
  link?: string
  color?: string
  premium?: boolean
  onClick?: () => void
}

export function KpiCard({ label, value, icon: Icon, link, color = 'text-primary', premium, onClick }: KpiCardProps) {
  const inner = (
    <div className={cn('neu-kpi-card h-full', premium && 'neu-kpi-card-premium')}>
      <div className="flex items-center gap-4">
        <div className={cn('neu-icon-well', color)}>
          <Icon className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-medium text-neutral-500 truncate">{label}</p>
          <p className="text-xl font-bold tracking-tight text-neutral-900 tabular-nums">{value}</p>
        </div>
      </div>
    </div>
  )

  if (link) {
    return (
      <Link to={link} className="block" onClick={onClick}>
        {inner}
      </Link>
    )
  }

  return inner
}

interface NeuPanelProps {
  title?: string
  children: React.ReactNode
  className?: string
  icon?: LucideIcon
}

export function NeuPanel({ title, children, className, icon: Icon }: NeuPanelProps) {
  return (
    <div className={cn('neu-raised rounded-2xl p-6', className)}>
      {title && (
        <h3 className="mb-4 flex items-center gap-2 text-lg font-semibold text-neutral-900">
          {Icon && <Icon className="h-5 w-5 text-primary" />}
          {title}
        </h3>
      )}
      {children}
    </div>
  )
}
