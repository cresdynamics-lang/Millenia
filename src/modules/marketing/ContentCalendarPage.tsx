import { useMemo, useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { PageHeader } from '@/components/shared/PageHeader'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { Button } from '@/components/ui/button'
import { api } from '@/lib/api'
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isSameDay } from 'date-fns'

const BU_COLORS: Record<string, string> = {
  TC: 'bg-blue-100 border-blue-300', EF: 'bg-purple-100 border-purple-300', ICT: 'bg-green-100 border-green-300',
  PW: 'bg-amber-100 border-amber-300', CW: 'bg-orange-100 border-orange-300', SS: 'bg-red-100 border-red-300',
}

export function ContentCalendarPage() {
  const [view, setView] = useState<'month' | 'week'>('month')
  const [buFilter, setBuFilter] = useState('')
  const [month] = useState(new Date())
  const qc = useQueryClient()

  const from = format(startOfMonth(month), 'yyyy-MM-dd')
  const to = format(endOfMonth(month), 'yyyy-MM-dd')
  const params: Record<string, string> = { from, to }
  if (buFilter) params.business_unit = buFilter

  const { data, isError } = useQuery({ queryKey: ['content-calendar', params], queryFn: () => api.getContentCalendar(params) })
  const patch = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => api.patchContentCalendarItem(id, { status }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['content-calendar'] }),
  })

  const items = (data?.data ?? []) as Record<string, unknown>[]
  const days = eachDayOfInterval({ start: startOfMonth(month), end: endOfMonth(month) })

  const buCodes = useMemo(() => [...new Set(items.map((i) => String(i.business_unit_name ?? '').slice(0, 3)))], [items])

  return (
    <div>
      <PageHeader title="Content Calendar" description="Schedule and rebalance marketing across all business units">
        <div className="flex gap-2">
          <Button variant={view === 'month' ? 'default' : 'outline'} size="sm" onClick={() => setView('month')}>Month</Button>
          <Button variant={view === 'week' ? 'default' : 'outline'} size="sm" onClick={() => setView('week')}>Week</Button>
          <select className="rounded-md border px-2 py-1 text-sm" value={buFilter} onChange={(e) => setBuFilter(e.target.value)}>
            <option value="">All BUs</option>
            {buCodes.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
      </PageHeader>
      {isError && <p className="mb-4 text-sm text-warning">Connect API for live data.</p>}

      <div className="grid grid-cols-7 gap-1">
        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
          <div key={d} className="text-center text-xs font-medium py-2 text-neutral-500">{d}</div>
        ))}
        {days.map((day) => {
          const dayItems = items.filter((i) => isSameDay(new Date(String(i.scheduled_date)), day))
          return (
            <div key={day.toISOString()} className="min-h-[90px] rounded border border-border p-1 bg-surface">
              <p className="text-[10px] text-neutral-400 mb-1">{format(day, 'd')}</p>
              {dayItems.map((item) => (
                <div key={String(item.id)} className={`mb-1 rounded border p-1 text-[10px] ${BU_COLORS[String(item.business_unit_name ?? '').slice(0, 3)] ?? 'bg-neutral-50'}`}>
                  <p className="font-medium truncate">{String(item.title)}</p>
                  <div className="flex items-center gap-1 mt-0.5">
                    <StatusBadge value={String(item.status)} />
                    {item.status !== 'published' && (
                      <button className="text-primary underline" onClick={() => patch.mutate({ id: String(item.id), status: 'published' })}>→ pub</button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )
        })}
      </div>
    </div>
  )
}
