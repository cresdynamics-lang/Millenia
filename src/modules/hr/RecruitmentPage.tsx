import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { PageHeader } from '@/components/shared/PageHeader'
import { Badge } from '@/components/ui/badge'
import { NeuKanbanColumn, NeuKanbanCard } from '@/components/ui/neu-surfaces'
import { api } from '@/lib/api'

const STAGES = ['applied', 'screening', 'interview', 'offer', 'hired', 'rejected'] as const

export function RecruitmentPage() {
  const qc = useQueryClient()
  const { data } = useQuery({ queryKey: ['applicants'], queryFn: () => api.getApplicants() })
  const patch = useMutation({
    mutationFn: ({ id, stage }: { id: string; stage: string }) => api.patchApplicantStage(id, stage),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['applicants'] }),
  })

  const applicants = (data?.data ?? []) as Record<string, unknown>[]

  return (
    <div>
      <PageHeader title="Recruitment Pipeline" description="Kanban — hire bridges to employee onboarding wizard" />
      <div className="flex gap-4 overflow-x-auto pb-4">
        {STAGES.map((stage) => {
          const col = applicants.filter((a) => a.stage === stage)
          return (
            <NeuKanbanColumn key={stage}>
              <div className="mb-3 flex justify-between">
                <h3 className="text-sm font-semibold capitalize">{stage}</h3>
                <Badge variant="neutral">{col.length}</Badge>
              </div>
              <div className="space-y-2">
                {col.map((a) => (
                  <NeuKanbanCard
                    key={String(a.id)}
                    draggable
                    onDragStart={(e) => e.dataTransfer.setData('appId', String(a.id))}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => { e.preventDefault(); patch.mutate({ id: e.dataTransfer.getData('appId'), stage }) }}
                  >
                    <p className="font-semibold">{String(a.name)}</p>
                    {a.rating != null && <p className="text-xs text-neutral-400">Rating: {Number(a.rating)}/5</p>}
                  </NeuKanbanCard>
                ))}
              </div>
            </NeuKanbanColumn>
          )
        })}
      </div>
    </div>
  )
}
