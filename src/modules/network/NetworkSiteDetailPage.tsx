import { useParams, Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { PageHeader } from '@/components/shared/PageHeader'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { api } from '@/lib/api'
import { LineChart, Line, XAxis, YAxis, ResponsiveContainer } from 'recharts'
import { formatDate } from '@/lib/utils'

export function NetworkSiteDetailPage() {
  const { id = '' } = useParams()
  const { data, isError } = useQuery({ queryKey: ['network-site', id], queryFn: () => api.getNetworkSite(id) })
  const s = data as Record<string, unknown> | undefined
  const checks = (s?.recentChecks ?? []) as Record<string, unknown>[]
  const chartData = [...checks].reverse().slice(-20).map((c) => ({
    t: formatDate(String(c.check_timestamp), 'HH:mm'),
    latency: Number(c.latency_ms ?? 0),
  }))

  return (
    <div>
      <PageHeader title={String(s?.name ?? 'Site')} description={String(s?.location_description ?? '')}>
        <Link to="/network"><Button variant="outline" size="sm">Back</Button></Link>
      </PageHeader>
      {isError && <p className="mb-4 text-sm text-warning">Site not found.</p>}
      {Boolean(s?.underMaintenance) && <p className="mb-4 text-sm font-medium text-neutral-600">Under Maintenance — alerts suppressed</p>}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Latency Sparkline</CardTitle></CardHeader>
          <CardContent className="h-48">
            {chartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}><XAxis dataKey="t" tick={{ fontSize: 10 }} /><YAxis /><Line type="monotone" dataKey="latency" stroke="var(--color-primary)" dot={false} /></LineChart>
              </ResponsiveContainer>
            ) : <p className="text-sm text-neutral-500">No checks yet — polling runs every 5 minutes.</p>}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Recent Alerts</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {((s?.alerts ?? []) as Record<string, unknown>[]).map((a) => (
              <div key={String(a.id)} className="flex justify-between text-sm">
                <StatusBadge value={String(a.severity)} />
                <span className="text-neutral-500">{formatDate(String(a.triggered_at))}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
