import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Handshake } from 'lucide-react'
import { PageHeader } from '@/components/shared/PageHeader'
import { KpiCard, NeuPanel } from '@/components/ui/neu'
import { Button } from '@/components/ui/button'
import { api } from '@/lib/api'
import { useCurrency } from '@/store/currency'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'
import { formatDate } from '@/lib/utils'

export function BDDashboardPage() {
  const { data: dash } = useQuery({ queryKey: ['bd-dashboard'], queryFn: () => api.getBdDashboard() })
  const { data: renewals } = useQuery({ queryKey: ['bd-renewals'], queryFn: () => api.getBdRenewalsUpcoming() })
  const { formatCurrency } = useCurrency()

  const d = dash as Record<string, unknown> | undefined
  const byStage = (d?.byStage ?? []) as Record<string, unknown>[]
  const renewalList = (renewals?.data ?? []) as Record<string, unknown>[]

  return (
    <div>
      <PageHeader title="BD Dashboard" description="Pipeline value, active partnerships, renewal alerts">
        <Link to="/bd"><Button size="sm">Pipeline Board</Button></Link>
      </PageHeader>

      <div className="grid gap-4 sm:grid-cols-3 mb-6">
        <KpiCard label="Active Partnerships" value={String(d?.activePartnerships ?? 0)} icon={Handshake} premium />
        <KpiCard label="Total Pipeline Value" value={formatCurrency(Number(d?.totalPipelineValue ?? 0), 'KES')} icon={Handshake} premium />
        <KpiCard label="Renewals ≤ 90 Days" value={String(d?.renewalsWithin90Days ?? 0)} icon={Handshake} premium />
      </div>

      <NeuPanel title="Partnerships by Stage" className="mb-6">
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={byStage.map((s) => ({ stage: String(s.status), count: Number(s.count) }))}>
              <XAxis dataKey="stage" tick={{ fontSize: 10 }} /><YAxis /><Tooltip /><Bar dataKey="count" fill="var(--color-primary)" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </NeuPanel>

      <NeuPanel title="Renewal Alerts">
        <div className="space-y-2">
          {renewalList.map((r) => (
            <div key={String(r.id)} className="flex justify-between text-sm neu-inset-sm rounded-xl px-4 py-2">
              <span className="font-medium">{String(r.partner_name)}</span>
              <span className="text-neutral-500">{formatDate(String(r.agreement_expiry_date))}</span>
            </div>
          ))}
          {renewalList.length === 0 && <p className="text-sm text-neutral-500">No upcoming renewals.</p>}
        </div>
      </NeuPanel>
    </div>
  )
}
