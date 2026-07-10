import { useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { PageHeader } from '@/components/shared/PageHeader'
import { Badge } from '@/components/ui/badge'
import { api } from '@/lib/api'
import { useCurrency } from '@/store/currency'

const LINEAR_STAGES = ['identification', 'initial_engagement', 'due_diligence', 'term_sheet', 'negotiation', 'signed', 'active'] as const
const STAGE_LABELS: Record<string, string> = {
  identification: 'Identification', initial_engagement: 'Initial Engagement', due_diligence: 'Due Diligence',
  term_sheet: 'Term Sheet', negotiation: 'Negotiation', signed: 'Signed', active: 'Active', dormant: 'Dormant',
}

export function BDPipelinePage() {
  const navigate = useNavigate()
  const { formatCurrency } = useCurrency()
  const qc = useQueryClient()
  const { data, isError } = useQuery({ queryKey: ['bd-partners'], queryFn: () => api.getBdPartners() })
  const patch = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => api.patchBdPartner(id, { status }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['bd-partners'] }),
  })

  const partners = (data?.data ?? []) as Record<string, unknown>[]

  const movePartner = (id: string, status: string) => patch.mutate({ id, status })

  return (
    <div>
      <PageHeader title="BD Pipeline" description="Strategic partnerships — isolated from CRM sales pipeline" />
      {isError && <p className="mb-4 text-sm text-warning">BD access required (Director or assigned BD lead).</p>}
      <div className="flex gap-4 overflow-x-auto pb-4">
        {[...LINEAR_STAGES, 'dormant'].map((stage) => {
          const col = partners.filter((p) => p.status === stage)
          return (
            <div key={stage} className={stage === 'dormant' ? 'neu-kanban-column-dormant min-w-[240px]' : 'neu-kanban-column min-w-[240px]'}>
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-semibold">{STAGE_LABELS[stage]}</h3>
                <Badge variant="neutral">{col.length}</Badge>
              </div>
              <div className="space-y-2 min-h-[80px]">
                {col.map((p) => (
                  <div
                    key={String(p.id)}
                    className="neu-kanban-card cursor-pointer"
                    draggable
                    onClick={() => navigate(`/bd/partners/${p.id}`)}
                    onDragStart={(e) => e.dataTransfer.setData('partnerId', String(p.id))}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault()
                      const id = e.dataTransfer.getData('partnerId')
                      if (id) movePartner(id, stage)
                    }}
                  >
                    <p className="text-sm font-medium">{String(p.name)}</p>
                    <Badge variant="primary" className="mt-1 text-[10px] capitalize">{String(p.type)}</Badge>
                    {p.potential_revenue != null && (
                      <p className="mt-2 text-sm tabular-nums font-semibold">
                        {formatCurrency(Number(p.potential_revenue), String(p.potential_revenue_currency ?? 'KES'))}
                      </p>
                    )}
                    <p className="text-xs text-neutral-400 mt-1">{Number(p.days_in_stage ?? 0)}d in stage</p>
                  </div>
                ))}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
