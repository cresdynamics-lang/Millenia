import { useParams, Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { PageHeader } from '@/components/shared/PageHeader'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { api } from '@/lib/api'
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'

export function CampaignDetailPage() {
  const { id = '' } = useParams()
  const { data, isError } = useQuery({ queryKey: ['campaign', id], queryFn: () => api.getCampaign(id) })
  const c = data as Record<string, unknown> | undefined
  const performance = (c?.performance ?? []) as Record<string, unknown>[]
  const leads = (c?.attributedLeads ?? []) as Record<string, unknown>[]

  const chartData = performance.map((p) => ({
    date: String(p.metric_date).slice(5),
    impressions: Number(p.impressions),
    clicks: Number(p.clicks),
    leads: Number(p.leads_generated),
  }))

  return (
    <div>
      <PageHeader title={String(c?.name ?? 'Campaign')} description={String(c?.channel ?? '')}>
        <Link to="/marketing/campaigns"><Button variant="outline" size="sm">Back</Button></Link>
      </PageHeader>
      {isError && <p className="mb-4 text-sm text-warning">Not found.</p>}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Performance</CardTitle></CardHeader>
          <CardContent className="h-56">
            {chartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <XAxis dataKey="date" /><YAxis /><Tooltip />
                  <Line type="monotone" dataKey="impressions" stroke="#8884d8" />
                  <Line type="monotone" dataKey="clicks" stroke="#82ca9d" />
                  <Line type="monotone" dataKey="leads" stroke="#ffc658" />
                </LineChart>
              </ResponsiveContainer>
            ) : <p className="text-sm text-neutral-500">No performance data logged yet.</p>}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Attributed Leads ({leads.length})</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {leads.map((l) => (
              <div key={String(l.id)} className="flex justify-between text-sm border-b pb-2">
                <span>{String(l.name)}</span>
                <StatusBadge value={String(l.status)} />
              </div>
            ))}
            {leads.length === 0 && <p className="text-sm text-neutral-500">No attributed leads yet.</p>}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
