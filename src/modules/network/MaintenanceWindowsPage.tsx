import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { PageHeader } from '@/components/shared/PageHeader'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { api } from '@/lib/api'
import { formatDate } from '@/lib/utils'

export function MaintenanceWindowsPage() {
  const qc = useQueryClient()
  const { data: windows } = useQuery({ queryKey: ['maintenance-windows'], queryFn: () => api.getMaintenanceWindows() })
  const { data: sites } = useQuery({ queryKey: ['network-sites'], queryFn: () => api.getNetworkSites() })

  const [siteId, setSiteId] = useState('')
  const [startTime, setStartTime] = useState('')
  const [endTime, setEndTime] = useState('')
  const [reason, setReason] = useState('')

  const create = useMutation({
    mutationFn: () => api.createMaintenanceWindow({ monitoredSiteId: siteId || null, startTime, endTime, reason }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['maintenance-windows'] }); setReason('') },
  })

  const list = (windows?.data ?? []) as Record<string, unknown>[]
  const siteList = (sites?.data ?? []) as Record<string, unknown>[]

  return (
    <div>
      <PageHeader title="Maintenance Window Scheduler" description="Suppress alerts during planned maintenance" />
      <Card className="mb-6">
        <CardContent className="pt-6 space-y-3">
          <select className="w-full rounded-md border px-3 py-2 text-sm" value={siteId} onChange={(e) => setSiteId(e.target.value)}>
            <option value="">All sites</option>
            {siteList.map((s) => <option key={String(s.id)} value={String(s.id)}>{String(s.name)}</option>)}
          </select>
          <div className="grid gap-3 sm:grid-cols-2">
            <Input type="datetime-local" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
            <Input type="datetime-local" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
          </div>
          <Input placeholder="Reason" value={reason} onChange={(e) => setReason(e.target.value)} />
          <Button onClick={() => create.mutate()} disabled={!startTime || !endTime}>Schedule</Button>
        </CardContent>
      </Card>
      <div className="space-y-2">
        {list.map((w) => (
          <Card key={String(w.id)}><CardContent className="py-4 text-sm">
            <p className="font-medium">{String(w.site_name ?? 'All sites')}</p>
            <p className="text-neutral-500">{formatDate(String(w.start_time))} → {formatDate(String(w.end_time))}</p>
            {w.reason != null && <p className="text-xs text-neutral-400 mt-1">{String(w.reason)}</p>}
          </CardContent></Card>
        ))}
      </div>
    </div>
  )
}
