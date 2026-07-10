import { cn } from '@/lib/utils'

export function NeuListRow({ className, children, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('neu-list-row', className)} {...props}>{children}</div>
}

export function NeuKanbanColumn({ className, dormant, children, ...props }: React.HTMLAttributes<HTMLDivElement> & { dormant?: boolean }) {
  return (
    <div className={cn(dormant ? 'neu-kanban-column-dormant' : 'neu-kanban-column', className)} {...props}>
      {children}
    </div>
  )
}

export function NeuKanbanCard({ className, children, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('neu-kanban-card', className)} {...props}>{children}</div>
}

export function NeuAlert({ variant = 'info', className, children, ...props }: React.HTMLAttributes<HTMLDivElement> & { variant?: 'info' | 'warning' | 'success' }) {
  return (
    <div className={cn(
      variant === 'warning' && 'neu-alert-warning',
      variant === 'success' && 'neu-alert-success',
      variant === 'info' && 'neu-alert-info',
      className,
    )} {...props}>
      {children}
    </div>
  )
}
