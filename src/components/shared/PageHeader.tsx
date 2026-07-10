import { type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { usePermissions } from '@/hooks/usePermissions'

interface PageHeaderProps {
  title: string
  description?: string
  action?: { label: string; onClick: () => void }
  children?: ReactNode
}

export function PageHeader({ title, description, action, children }: PageHeaderProps) {
  const { isDirector } = usePermissions()

  return (
    <div className={cn('mb-6', isDirector && 'role-director-section')}>
      <div className="neu-raised-sm rounded-2xl p-5 mb-4">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-neutral-900">{title}</h1>
            {description && <p className="mt-1 text-sm text-neutral-500">{description}</p>}
          </div>
          {action && (
            <Button onClick={action.onClick}>{action.label}</Button>
          )}
        </div>
      </div>
      {children && <div className="mt-4">{children}</div>}
    </div>
  )
}
