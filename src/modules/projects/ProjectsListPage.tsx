import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { PageHeader } from '@/components/shared/PageHeader'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { Card, CardContent } from '@/components/ui/card'
import { api } from '@/lib/api'
import { useCurrency } from '@/store/currency'

export function ProjectsListPage() {
  const navigate = useNavigate()
  const { formatCurrency } = useCurrency()
  const { data, isError } = useQuery({
    queryKey: ['projects'],
    queryFn: () => api.getProjects(),
  })

  const projects = (data?.data ?? []) as Record<string, unknown>[]

  return (
    <div>
      <PageHeader title="Projects" description="Project lifecycle, tasks, and timesheets" />
      {isError && <p className="mb-4 text-sm text-warning">Connect API for live data.</p>}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {projects.map((p) => {
          const total = Number(p.tasks_total) || 0
          const done = Number(p.tasks_done) || 0
          const pct = total ? Math.round((done / total) * 100) : 0
          return (
            <Card key={String(p.id)} className="cursor-pointer" onClick={() => navigate(`/projects/${p.id}`)}>
              <CardContent className="pt-6">
                <div className="flex items-start justify-between mb-2">
                  <h3 className="font-semibold">{String(p.name)}</h3>
                  <StatusBadge value={String(p.status)} />
                </div>
                <p className="text-sm text-neutral-500 mb-3">PM: {String(p.manager_name ?? '—')}</p>
                <div className="mb-2 h-2 overflow-hidden rounded-full bg-neutral-100">
                  <div className="h-full bg-primary rounded-full" style={{ width: `${pct}%` }} />
                </div>
                <p className="text-xs text-neutral-400">{pct}% tasks complete</p>
                {p.budget_amount != null && Number(p.budget_amount) > 0 ? (
                  <p className="mt-2 text-sm tabular-nums">Budget: {formatCurrency(Number(p.budget_amount), String(p.currency ?? 'KES'))}</p>
                ) : null}
              </CardContent>
            </Card>
          )
        })}
      </div>
      {projects.length === 0 && !isError && (
        <p className="text-sm text-neutral-500">No projects yet. Run migrate + seed with Docker.</p>
      )}
    </div>
  )
}
