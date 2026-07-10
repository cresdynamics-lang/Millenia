import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { PageHeader } from '@/components/shared/PageHeader'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { api } from '@/lib/api'
import { formatDate } from '@/lib/utils'

export function UptimeReportPage() {
  const { data: sites } = useQuery({ queryKey: ['network-sites'], queryFn: () => api.getNetworkSites() })
  const [siteId, setSiteId] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [run, setRun] = useState(false)

  const { data: report } = useQuery({
    queryKey: ['uptime-report', siteId, from, to],
    queryFn: () => api.getUptimeReport({ site_id: siteId, from, to }),
    enabled: run && !!siteId && !!from && !!to,
  })

  const siteList = (sites?.data ?? []) as Record<string, unknown>[]
  const r = report as Record<string, unknown> | undefined
  const incidents = (r?.incidents ?? []) as Record<string, unknown>[]

  return (
    <div>
      <PageHeader title="Uptime / SLA Report" description="Historical uptime for client SLA compliance">
        <Button size="sm" variant="outline" onClick={() => window.print()}>Export PDF</Button>
      </PageHeader>

      <Card className="mb-6">
        <CardContent className="pt-6 grid gap-3 sm:grid-cols-4">
          <select className="rounded-md border px-3 py-2 text-sm" value={siteId} onChange={(e) => setSiteId(e.target.value)}>
            <option value="">Select site...</option>
            {siteList.map((s) => <option key={String(s.id)} value={String(s.id)}>{String(s.name)}</option>)}
          </select>
          <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          <Button onClick={() => setRun(true)}>Generate</Button>
        </CardContent>
      </Card>

      {r && (
        <>
          <Card className="mb-6">
            <CardHeader><CardTitle>{String(r.siteName)} — {String(r.from)} to {String(r.to)}</CardTitle></CardHeader>
            <CardContent>
              <p className="text-4xl font-bold">{Number(r.uptimePercent).toFixed(2)}%</p>
              <p className="text-sm text-neutral-500">Uptime percentage</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Downtime Incidents</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {incidents.map((i) => (
                <div key={String(i.id)} className="flex justify-between text-sm border-b pb-2">
                  <span className="capitalize">{String(i.alert_type)} ({String(i.severity)})</span>
                  <span className="text-neutral-500">{formatDate(String(i.triggered_at))}</span>
                </div>
              ))}
              {incidents.length === 0 && <p className="text-sm text-neutral-500">No incidents in period.</p>}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  )
}
