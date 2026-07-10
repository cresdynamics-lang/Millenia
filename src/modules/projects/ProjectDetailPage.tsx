import { useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { PageHeader } from '@/components/shared/PageHeader'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { useProject, useProjectTasks, useUpdateTask, useProjectProgressReport } from '@/hooks/useProjects'
import { useCurrency } from '@/store/currency'
import { formatDate } from '@/lib/utils'
import { ArrowLeft, Clock } from 'lucide-react'

const TASK_STATUSES = ['todo', 'in_progress', 'blocked', 'review', 'done'] as const
const STATUS_LABELS: Record<string, string> = {
  todo: 'To Do', in_progress: 'In Progress', blocked: 'Blocked', review: 'Review', done: 'Done',
}

export function ProjectDetailPage() {
  const { id = '' } = useParams()
  const [tab, setTab] = useState<'overview' | 'tasks' | 'reports'>('overview')
  const { data: project, isError } = useProject(id)
  const { data: tasksData } = useProjectTasks(id)
  const { data: progress } = useProjectProgressReport(id)
  const updateTask = useUpdateTask()
  const { formatCurrency } = useCurrency()

  const p = project as Record<string, unknown> | undefined
  const tasks = (tasksData?.data ?? []) as Record<string, unknown>[]
  const milestones = (p?.milestones ?? []) as Record<string, unknown>[]

  const moveTask = (taskId: string, status: string) => {
    updateTask.mutate({ id: taskId, body: { status, projectId: id } })
  }

  return (
    <div>
      <PageHeader
        title={String(p?.name ?? 'Project')}
        description={String(p?.description ?? '')}
      >
        <div className="flex gap-2">
          <Link to="/projects">
            <Button variant="outline" size="sm"><ArrowLeft className="h-4 w-4 mr-1" /> Back</Button>
          </Link>
          <Link to="/projects/timesheets">
            <Button variant="outline" size="sm">Timesheets</Button>
          </Link>
        </div>
      </PageHeader>

      {isError && <p className="mb-4 text-sm text-warning">Connect API for live data.</p>}

      <div className="mb-6 flex gap-2 border-b border-border pb-2">
        {(['overview', 'tasks', 'reports'] as const).map((t) => (
          <button
            key={t}
            className={`px-4 py-2 text-sm font-medium capitalize ${tab === t ? 'border-b-2 border-primary text-primary' : 'text-neutral-500'}`}
            onClick={() => setTab(t)}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === 'overview' && p && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader><CardTitle>Project Info</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex justify-between"><span className="text-neutral-500">Status</span><StatusBadge value={String(p.status)} /></div>
              <div className="flex justify-between"><span className="text-neutral-500">Manager</span><span>{String(p.manager_name ?? '—')}</span></div>
              <div className="flex justify-between"><span className="text-neutral-500">Start</span><span>{p.start_date ? formatDate(String(p.start_date)) : '—'}</span></div>
              <div className="flex justify-between"><span className="text-neutral-500">Target End</span><span>{p.target_end_date ? formatDate(String(p.target_end_date)) : '—'}</span></div>
              {p.budget_amount != null && Number(p.budget_amount) > 0 && (
                <div className="flex justify-between"><span className="text-neutral-500">Budget</span><span className="tabular-nums">{formatCurrency(Number(p.budget_amount), String(p.currency ?? 'KES'))}</span></div>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Milestones</CardTitle></CardHeader>
            <CardContent>
              {milestones.length === 0 ? (
                <p className="text-sm text-neutral-500">No milestones defined.</p>
              ) : (
                <ul className="space-y-3">
                  {milestones.map((m) => (
                    <li key={String(m.id)} className="flex items-center justify-between text-sm">
                      <span>{String(m.name)}</span>
                      <div className="flex items-center gap-2">
                        {m.target_date != null && <span className="text-xs text-neutral-400">{formatDate(String(m.target_date))}</span>}
                        <StatusBadge value={String(m.status)} />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {tab === 'tasks' && (
        <div className="flex gap-4 overflow-x-auto pb-4">
          {TASK_STATUSES.map((status) => {
            const col = tasks.filter((t) => t.status === status)
            return (
              <div key={status} className="neu-kanban-column min-w-[240px]">
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="text-sm font-semibold">{STATUS_LABELS[status]}</h3>
                  <Badge variant="neutral">{col.length}</Badge>
                </div>
                <div className="space-y-2 min-h-[80px]">
                  {col.map((task) => (
                    <div
                      key={String(task.id)}
                      className="neu-kanban-card"
                      draggable
                      onDragStart={(e) => e.dataTransfer.setData('taskId', String(task.id))}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        e.preventDefault()
                        const taskId = e.dataTransfer.getData('taskId')
                        if (taskId) moveTask(taskId, status)
                      }}
                    >
                      <p className="text-sm font-medium">{String(task.title)}</p>
                      {task.assignee_name != null && <p className="text-xs text-neutral-400 mt-1">{String(task.assignee_name)}</p>}
                      {task.due_date != null && (
                        <p className="text-xs text-neutral-400 mt-1 flex items-center gap-1">
                          <Clock className="h-3 w-3" /> {formatDate(String(task.due_date))}
                        </p>
                      )}
                      {task.status === 'blocked' && task.blocked_reason != null && (
                        <p className="text-xs text-warning mt-1">{String(task.blocked_reason)}</p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {tab === 'reports' && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Card>
            <CardHeader><CardTitle>Progress</CardTitle></CardHeader>
            <CardContent>
              <p className="text-3xl font-bold">{Number((progress as Record<string, unknown>)?.taskCompletionPercent ?? 0)}%</p>
              <p className="text-sm text-neutral-500">Task completion</p>
              <p className="mt-4 text-2xl font-bold">{Number((progress as Record<string, unknown>)?.milestoneCompletionPercent ?? 0)}%</p>
              <p className="text-sm text-neutral-500">Milestone completion</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Profitability</CardTitle></CardHeader>
            <CardContent>
              <p className="text-sm text-neutral-500">
                Blocked until hourly_cost_rate policy is confirmed with Nelson.
              </p>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  )
}
