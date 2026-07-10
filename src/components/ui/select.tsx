import { cn } from '@/lib/utils'

interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string
}

export function Select({ className, label, children, ...props }: SelectProps) {
  return (
    <div className="flex flex-col gap-1">
      {label && <label className="text-xs font-medium text-neutral-600">{label}</label>}
      <select
        className={cn(
          'flex h-10 w-full rounded-xl border-0 bg-surface px-3 py-2 text-sm neu-inset-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25',
          className,
        )}
        {...props}
      >
        {children}
      </select>
    </div>
  )
}
