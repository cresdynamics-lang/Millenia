import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { Target, TrendingUp, DollarSign, MapPin } from 'lucide-react'
import { PageHeader } from '@/components/shared/PageHeader'
import { KpiCard, NeuPanel } from '@/components/ui/neu'
import { NeuListRow } from '@/components/ui/neu-surfaces'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { Button } from '@/components/ui/button'
import { useAgentDashboard } from '@/hooks/useSalesAgents'
import { useCurrency } from '@/store/currency'
import { useAuth } from '@/store/auth'
import { io } from 'socket.io-client'
import { formatDate } from '@/lib/utils'
import { enqueueOfflineAction, syncOfflineQueue } from '@/pwa/offlineQueue'

const API_BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:3001'

export function AgentDashboardPage() {
  const { data, isError, refetch } = useAgentDashboard()
  const { formatCurrency } = useCurrency()
  const { user } = useAuth()

  const dash = data as Record<string, unknown> | undefined
  const agent = dash?.agent as Record<string, unknown> | undefined
  const commissions = (dash?.recentCommissions ?? []) as Record<string, unknown>[]
  const targets = (dash?.targets ?? []) as Record<string, unknown>[]

  useEffect(() => {
    syncOfflineQueue()
    if (!user?.id) return
    const socket = io(API_BASE.replace('/api', ''), { transports: ['websocket'] })
    socket.emit('subscribe', `agent:${user.id}`)
    socket.on('commission_calculated', () => refetch())
    return () => { socket.disconnect() }
  }, [user?.id, refetch])

  const logVisitOffline = async () => {
    await enqueueOfflineAction({
      type: 'lead_activity',
      payload: { note: 'Field visit logged offline', timestamp: new Date().toISOString() },
    })
    alert('Visit queued — will sync when online.')
  }

  const targetPct = targets[0]
    ? Math.round((Number(targets[0].achieved_amount) / Number(targets[0].target_amount)) * 100)
    : 0

  return (
    <div>
      <PageHeader title="My Dashboard" description="Sales performance, commissions, and field tools">
        <Link to="/sales-agents/statement">
          <Button size="sm" variant="outline">Commission Statement</Button>
        </Link>
      </PageHeader>

      {isError && <p className="mb-4 neu-alert-warning">Connect API for live data.</p>}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-6">
        <KpiCard label="Active Leads" value={String(dash?.activeLeads ?? 0)} icon={Target} link="/crm/leads" />
        {targets[0] && <KpiCard label="Target Progress" value={`${targetPct}%`} icon={TrendingUp} color="text-success" />}
        <KpiCard
          label="Recent Commissions"
          value={formatCurrency(commissions.reduce((s, c) => s + Number(c.commission_amount ?? 0), 0), 'KES')}
          icon={DollarSign}
        />
        <div className="neu-kpi-card cursor-pointer h-full" onClick={logVisitOffline} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && logVisitOffline()}>
          <div className="flex items-center gap-4">
            <div className="neu-icon-well text-accent"><MapPin className="h-5 w-5" /></div>
            <div>
              <p className="text-sm font-medium text-neutral-500">Log Field Visit</p>
              <p className="text-sm font-semibold">Works offline</p>
            </div>
          </div>
        </div>
      </div>

      <NeuPanel title="Recent Commissions">
        {commissions.length === 0 ? (
          <p className="text-sm text-neutral-500">No commissions yet. Close a deal to earn.</p>
        ) : (
          <div className="space-y-2">
            {commissions.map((c) => (
              <NeuListRow key={String(c.id)} className="flex items-center justify-between">
                <div>
                  <p className="font-semibold tabular-nums">{formatCurrency(Number(c.commission_amount), String(c.currency))}</p>
                  <p className="text-xs text-neutral-400">{formatDate(String(c.calculated_at))}</p>
                </div>
                <StatusBadge value={String(c.status)} />
              </NeuListRow>
            ))}
          </div>
        )}
      </NeuPanel>

      {agent && (
        <p className="mt-4 text-xs text-neutral-400">Agent: {String(agent.name)} · {String(agent.territory ?? 'No territory')}</p>
      )}
    </div>
  )
}
