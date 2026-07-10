import { useState } from 'react'
import { Link } from 'react-router-dom'
import { PageHeader } from '@/components/shared/PageHeader'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useQuery } from '@tanstack/react-query'
import { useTimesheets, useCreateTimesheet, useSubmitTimesheet } from '@/hooks/useProjects'
import { api } from '@/lib/api'
import { addDays, format, startOfWeek } from 'date-fns'

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

export function TimesheetPage() {
  const weekStart = startOfWeek(new Date(), { weekStartsOn: 1 })
  const weekDates = DAYS.map((_, i) => format(addDays(weekStart, i), 'yyyy-MM-dd'))
  const { data: timesheets } = useTimesheets()
  const { data: projectsData } = useQuery({ queryKey: ['projects'], queryFn: () => api.getProjects() })
  const createTs = useCreateTimesheet()
  const submitTs = useSubmitTimesheet()

  const [projectId, setProjectId] = useState('')
  const [hours, setHours] = useState<Record<string, string>>({})
  const [desc, setDesc] = useState('')

  const projects = (projectsData?.data ?? []) as Record<string, unknown>[]
  const entries = (timesheets?.data ?? []) as Record<string, unknown>[]
  const draftEntries = entries.filter((e) => e.status === 'draft')

  const logDay = (date: string) => {
    const h = parseFloat(hours[date] ?? '0')
    if (!projectId || h <= 0) return
    createTs.mutate({ projectId, date, hoursLogged: h, description: desc })
    setHours((prev) => ({ ...prev, [date]: '' }))
  }

  return (
    <div>
      <PageHeader title="Timesheets" description="Weekly time entry — submit for manager approval">
        <Link to="/projects/timesheets/approvals">
          <Button variant="outline" size="sm">Approval Queue</Button>
        </Link>
      </PageHeader>

      <Card className="mb-6">
        <CardContent className="pt-6">
          <div className="mb-4">
            <label className="text-sm font-medium">Project</label>
            <select
              className="mt-1 w-full rounded-md border border-border px-3 py-2 text-sm"
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
            >
              <option value="">Select project...</option>
              {projects.map((p) => (
                <option key={String(p.id)} value={String(p.id)}>{String(p.name)}</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-7 gap-2">
            {weekDates.map((date, i) => (
              <div key={date} className="text-center">
                <p className="text-xs font-medium mb-1">{DAYS[i]}</p>
                <p className="text-[10px] text-neutral-400 mb-1">{format(new Date(date), 'd MMM')}</p>
                <Input
                  type="number"
                  min="0"
                  max="24"
                  step="0.5"
                  placeholder="hrs"
                  className="text-center text-sm"
                  value={hours[date] ?? ''}
                  onChange={(e) => setHours((prev) => ({ ...prev, [date]: e.target.value }))}
                  onBlur={() => logDay(date)}
                />
              </div>
            ))}
          </div>
          <Input className="mt-4" placeholder="Description (optional)" value={desc} onChange={(e) => setDesc(e.target.value)} />
        </CardContent>
      </Card>

      <h3 className="mb-3 font-semibold">Draft Entries</h3>
      <div className="space-y-2">
        {draftEntries.map((e) => (
          <Card key={String(e.id)}>
            <CardContent className="py-4 flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">{String(e.project_name)}</p>
                <p className="text-xs text-neutral-500">{String(e.date)} — {String(e.hours_logged)}h</p>
              </div>
              <Button size="sm" onClick={() => submitTs.mutate(String(e.id))}>Submit</Button>
            </CardContent>
          </Card>
        ))}
        {draftEntries.length === 0 && <p className="text-sm text-neutral-500">No draft entries this week.</p>}
      </div>
    </div>
  )
}
