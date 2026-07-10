import { cn } from '@/lib/utils'

export function LeadScoreBadge({ score }: { score: number }) {
  const color =
    score >= 70 ? 'text-success' : score >= 40 ? 'text-warning' : 'text-danger'
  const bg =
    score >= 70 ? 'bg-green-50' : score >= 40 ? 'bg-amber-50' : 'bg-red-50'

  return (
    <div className={cn('flex items-center gap-2', color)}>
      <div className={cn('flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold', bg)}>
        {score}
      </div>
      <div className="hidden h-1.5 w-16 overflow-hidden rounded-full bg-neutral-200 sm:block">
        <div
          className={cn('h-full rounded-full', score >= 70 ? 'bg-success' : score >= 40 ? 'bg-warning' : 'bg-danger')}
          style={{ width: `${score}%` }}
        />
      </div>
    </div>
  )
}
