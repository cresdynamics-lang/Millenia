import { useQuery } from '@tanstack/react-query'
import { PageHeader } from '@/components/shared/PageHeader'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { api } from '@/lib/api'
import { BarChart, Bar, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer, ReferenceLine } from 'recharts'
import { useCurrency } from '@/store/currency'

export function EffortDistributionPage() {
  const { data, isError } = useQuery({ queryKey: ['marketing-effort'], queryFn: () => api.getMarketingEffortDistribution() })
  const { formatCurrency } = useCurrency()

  const rows = (data?.data ?? []) as Record<string, unknown>[]
  const chartData = rows.map((r) => ({
    name: String(r.business_unit_code ?? r.business_unit_name).slice(0, 8),
    current: Number(r.effort_percent),
    target: Number(r.target_percent),
    gap: Number(r.gap ?? 0),
  }))

  return (
    <div>
      <PageHeader
        title="Marketing Effort Distribution"
        description="Rebalancing tracker — current vs target allocation by business unit (headline screen)"
      />
      {isError && <p className="mb-4 text-sm text-warning">Connect API for live data.</p>}
      <p className="mb-4 text-xs text-neutral-500">
        Calculation: {data?.calculationMethod ?? 'content_volume_proxy'} — OPEN QUESTION: confirm with Nelson/Lucky whether content volume is acceptable vs timesheet-based effort.
      </p>

      <Card className="mb-6">
        <CardHeader><CardTitle>Current vs Target Allocation</CardTitle></CardHeader>
        <CardContent className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <XAxis dataKey="name" /><YAxis unit="%" /><Tooltip formatter={(v) => `${v}%`} /><Legend />
              <Bar dataKey="current" fill="var(--color-primary)" name="Current %" />
              <Bar dataKey="target" fill="#94a3b8" name="Target %" />
              {chartData.map((d) => d.target > 0 && <ReferenceLine key={d.name} y={d.target} stroke="#64748b" strokeDasharray="3 3" />)}
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Allocation Table</CardTitle></CardHeader>
        <CardContent>
          <table className="w-full text-sm">
            <thead><tr className="border-b text-left"><th className="py-2">Business Unit</th><th className="py-2 text-right">Current %</th><th className="py-2 text-right">Target %</th><th className="py-2 text-right">Gap</th><th className="py-2 text-right">Spend</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={String(r.id)} className="border-b">
                  <td className="py-3">{String(r.business_unit_name)}</td>
                  <td className="py-3 text-right tabular-nums">{Number(r.effort_percent).toFixed(1)}%</td>
                  <td className="py-3 text-right tabular-nums">{Number(r.target_percent).toFixed(1)}%</td>
                  <td className={`py-3 text-right tabular-nums ${Number(r.gap) > 0 ? 'text-warning' : 'text-success'}`}>{Number(r.gap).toFixed(1)}%</td>
                  <td className="py-3 text-right tabular-nums">{formatCurrency(Number(r.actual_spend ?? 0), String(r.currency ?? 'KES'))}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length === 0 && <p className="py-8 text-center text-neutral-500">Publish content to see derived effort allocation.</p>}
        </CardContent>
      </Card>
    </div>
  )
}
