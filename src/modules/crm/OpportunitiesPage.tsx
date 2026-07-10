import { useState } from 'react'
import {
  DndContext, DragOverlay, closestCorners,
  type DragEndEvent, type DragStartEvent,
  PointerSensor, useSensor, useSensors,
} from '@dnd-kit/core'
import { PageHeader } from '@/components/shared/PageHeader'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { mockOpportunities, getAgentName } from '@/lib/mock-data'
import { useCurrency } from '@/store/currency'
import { BUSINESS_UNIT_LABELS, OPPORTUNITY_STAGES, type Opportunity } from '@/types'
import { LayoutGrid, List } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { DataTable } from '@/components/shared/DataTable'
import { type ColumnDef } from '@tanstack/react-table'
import { StatusBadge } from '@/components/shared/StatusBadge'

const STAGE_LABELS: Record<string, string> = {
  prospecting: 'Prospecting',
  qualification: 'Qualification',
  proposal: 'Proposal',
  negotiation: 'Negotiation',
  closed_won: 'Closed Won',
  closed_lost: 'Closed Lost',
}

export function OpportunitiesPage() {
  const [view, setView] = useState<'kanban' | 'list'>('kanban')
  const [opps, setOpps] = useState(mockOpportunities)
  const [activeId, setActiveId] = useState<string | null>(null)
  const { formatCurrency } = useCurrency()
  const navigate = useNavigate()

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }))

  const handleDragStart = (event: DragStartEvent) => setActiveId(String(event.active.id))
  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event
    setActiveId(null)
    if (!over) return
    const newStage = String(over.id) as Opportunity['stage']
    if (OPPORTUNITY_STAGES.includes(newStage)) {
      setOpps((prev) => prev.map((o) => o.id === active.id ? { ...o, stage: newStage, daysInStage: 0 } : o))
    }
  }

  const activeOpp = opps.find((o) => o.id === activeId)

  const listColumns: ColumnDef<Opportunity>[] = [
    { accessorKey: 'title', header: 'Title' },
    { accessorKey: 'company', header: 'Company' },
    { accessorKey: 'businessUnit', header: 'BU', cell: ({ row }) => BUSINESS_UNIT_LABELS[row.original.businessUnit] },
    { accessorKey: 'stage', header: 'Stage', cell: ({ row }) => <StatusBadge value={row.original.stage} /> },
    { accessorKey: 'value', header: 'Value', cell: ({ row }) => <span className="tabular-nums">{formatCurrency(row.original.value, row.original.currency)}</span> },
    { accessorKey: 'probability', header: 'Prob.', cell: ({ row }) => `${row.original.probability}%` },
    { accessorKey: 'ownerId', header: 'Owner', cell: ({ row }) => getAgentName(row.original.ownerId) },
  ]

  return (
    <div>
      <PageHeader title="Opportunities" description="Sales pipeline across all business units">
        <div className="flex gap-2">
          <Button variant={view === 'kanban' ? 'default' : 'outline'} size="sm" onClick={() => setView('kanban')}>
            <LayoutGrid className="h-4 w-4" /> Kanban
          </Button>
          <Button variant={view === 'list' ? 'default' : 'outline'} size="sm" onClick={() => setView('list')}>
            <List className="h-4 w-4" /> List
          </Button>
        </div>
      </PageHeader>

      {view === 'kanban' ? (
        <DndContext sensors={sensors} collisionDetection={closestCorners} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
          <div className="flex gap-4 overflow-x-auto pb-4">
            {OPPORTUNITY_STAGES.map((stage) => {
              const stageOpps = opps.filter((o) => o.stage === stage)
              return (
                <div key={stage} id={stage} className="neu-kanban-column min-w-[260px]">
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="text-sm font-semibold">{STAGE_LABELS[stage]}</h3>
                    <Badge variant="neutral">{stageOpps.length}</Badge>
                  </div>
                  <div className="space-y-2 min-h-[100px]" data-stage={stage}>
                    {stageOpps.map((opp) => (
                      <div
                        key={opp.id}
                        id={opp.id}
                        draggable
                        onDragStart={(e) => { e.dataTransfer.setData('oppId', opp.id); e.dataTransfer.setData('fromStage', stage) }}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={(e) => {
                          e.preventDefault()
                          const oppId = e.dataTransfer.getData('oppId')
                          setOpps((prev) => prev.map((o) => o.id === oppId ? { ...o, stage, daysInStage: 0 } : o))
                        }}
                        className="neu-kanban-card cursor-grab active:cursor-grabbing"
                        onClick={() => navigate(`/crm/opportunities/${opp.id}`)}
                      >
                        <p className="text-sm font-medium">{opp.company}</p>
                        <p className="text-xs text-neutral-500 mt-1">{opp.title}</p>
                        <div className="mt-2 flex items-center justify-between">
                          <span className="text-sm font-semibold tabular-nums">{formatCurrency(opp.value, opp.currency)}</span>
                          <Badge variant="primary" className="text-[10px]">{BUSINESS_UNIT_LABELS[opp.businessUnit]}</Badge>
                        </div>
                        <div className="mt-2 flex items-center justify-between text-xs text-neutral-400">
                          <span>{getAgentName(opp.ownerId)}</span>
                          <span>{opp.daysInStage}d in stage</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )
            })}
          </div>
          <DragOverlay>
            {activeOpp && (
              <div className="neu-kanban-card-dragging">
                <p className="text-sm font-medium">{activeOpp.company}</p>
              </div>
            )}
          </DragOverlay>
        </DndContext>
      ) : (
        <DataTable data={opps} columns={listColumns} searchKey="company" onRowClick={(row) => navigate(`/crm/opportunities/${row.id}`)} />
      )}
    </div>
  )
}
