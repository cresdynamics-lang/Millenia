import { Users, DollarSign, Trophy } from 'lucide-react'
import { PageHeader } from '@/components/shared/PageHeader'
import { KpiCard, NeuPanel } from '@/components/ui/neu'
import { useManagerDashboard } from '@/hooks/useSalesAgents'
import { useCurrency } from '@/store/currency'
import { usePermissions } from '@/hooks/usePermissions'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'

export function ManagerDashboardPage() {
  const { data, isError } = useManagerDashboard()
  const { formatCurrency } = useCurrency()
  const { isHod, isDirector } = usePermissions()
  const leaderboard = (data?.data ?? []) as Record<string, unknown>[]

  const chartData = leaderboard.map((a) => ({
    name: String(a.name).split(' ')[0],
    sales: Number(a.total_sales),
    commission: Number(a.total_commission),
  }))

  const totalSales = leaderboard.reduce((s, a) => s + Number(a.total_sales), 0)
  const totalCommission = leaderboard.reduce((s, a) => s + Number(a.total_commission), 0)

  return (
    <div>
      <PageHeader title="Sales Manager Dashboard" description="Leaderboard, team performance, and commission overview" />
      {isError && <p className="mb-4 neu-alert-warning">Connect API for live data.</p>}

      <div className="grid gap-4 sm:grid-cols-3 mb-6">
        <KpiCard label="Active Agents" value={String(leaderboard.length)} icon={Users} premium={isDirector || isHod} />
        <KpiCard label="Team Sales" value={formatCurrency(totalSales, 'KES')} icon={Trophy} premium={isDirector || isHod} />
        <KpiCard label="Total Commission" value={formatCurrency(totalCommission, 'KES')} icon={DollarSign} premium={isDirector || isHod} />
      </div>

      <NeuPanel title="Performance Chart" className="mb-6">
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <XAxis dataKey="name" />
              <YAxis />
              <Tooltip formatter={(v) => formatCurrency(Number(v), 'KES')} />
              <Bar dataKey="sales" fill="var(--color-primary)" name="Sales" radius={[6, 6, 0, 0]} />
              <Bar dataKey="commission" fill="#94a3b8" name="Commission" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </NeuPanel>

      <div className="neu-table-wrap overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr>
              <th className="px-4 py-3 text-left text-xs font-semibold text-neutral-500">Rank</th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-neutral-500">Agent</th>
              <th className="px-4 py-3 text-right text-xs font-semibold text-neutral-500">Sales</th>
              <th className="px-4 py-3 text-right text-xs font-semibold text-neutral-500">Commission</th>
              <th className="px-4 py-3 text-right text-xs font-semibold text-neutral-500">Active Leads</th>
            </tr>
          </thead>
          <tbody>
            {leaderboard.map((a, i) => (
              <tr key={String(a.id)}>
                <td className="px-4 py-3 font-semibold">{i + 1}</td>
                <td className="px-4 py-3">{String(a.name)}</td>
                <td className="px-4 py-3 text-right tabular-nums">{formatCurrency(Number(a.total_sales), 'KES')}</td>
                <td className="px-4 py-3 text-right tabular-nums">{formatCurrency(Number(a.total_commission), 'KES')}</td>
                <td className="px-4 py-3 text-right">{Number(a.active_leads)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {leaderboard.length === 0 && <p className="py-8 text-center text-neutral-500">No agent data yet.</p>}
      </div>
    </div>
  )
}
