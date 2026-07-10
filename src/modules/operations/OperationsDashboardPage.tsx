import { useQuery } from '@tanstack/react-query'
import { PageHeader } from '@/components/shared/PageHeader'
import { NeuPanel, KpiCard } from '@/components/ui/neu'
import { api } from '@/lib/api'
import { useCurrency } from '@/store/currency'
import { usePermissions } from '@/hooks/usePermissions'
import { Users, TrendingUp, Wifi, Headphones, DollarSign, Handshake, Megaphone, Activity, AlertTriangle } from 'lucide-react'

export function OperationsDashboardPage() {
  const { formatCurrency } = useCurrency()
  const { isDirector } = usePermissions()
  const { data, isError } = useQuery({ queryKey: ['operations-dashboard'], queryFn: () => api.getOperationsDashboard() })
  const d = data as Record<string, unknown> | undefined

  const projects = d?.projects as Record<string, unknown> | undefined
  const crm = d?.crm as Record<string, unknown> | undefined
  const isp = d?.isp as Record<string, unknown> | undefined
  const network = d?.network as Record<string, unknown> | undefined
  const helpdesk = d?.helpdesk as Record<string, unknown> | undefined
  const finance = d?.finance as Record<string, unknown> | undefined
  const bd = d?.bd as Record<string, unknown> | undefined
  const hr = d?.hr as Record<string, unknown> | undefined
  const marketing = d?.marketing as { allocation?: Record<string, unknown>[]; period?: string } | undefined

  const kpis = [
    { label: 'Task Completion', value: `${projects?.taskCompletionPercent ?? 0}%`, icon: TrendingUp, link: '/projects', color: 'text-primary' },
    { label: 'CRM Pipeline', value: formatCurrency(Number(crm?.pipelineValue ?? 0), 'KES'), icon: TrendingUp, link: '/crm/opportunities', color: 'text-success' },
    { label: 'ISP Active', value: String(isp?.activeClients ?? 0), icon: Wifi, link: '/isp/clients', color: 'text-primary' },
    { label: 'Network Alerts', value: `${Number(network?.redSites ?? 0)} red / ${Number(network?.amberSites ?? 0)} amber`, icon: Activity, link: '/network', color: 'text-danger' },
    { label: 'Open Tickets', value: String(helpdesk?.openTickets ?? 0), icon: Headphones, link: '/helpdesk/tickets', color: 'text-warning' },
    { label: 'Outstanding AR', value: formatCurrency(Number(finance?.outstandingInvoices ?? 0), 'KES'), icon: DollarSign, link: '/finance/invoices', color: 'text-warning' },
    { label: 'BD Pipeline', value: formatCurrency(Number(bd?.pipelineValue ?? 0), 'KES'), icon: Handshake, link: '/bd', color: 'text-primary' },
    { label: 'Headcount', value: String(hr?.headcount ?? 0), icon: Users, link: '/hr/employees', color: 'text-primary' },
    { label: 'Pending Leave', value: String(hr?.pendingLeave ?? 0), icon: Users, link: '/hr/leave', color: 'text-accent' },
    { label: 'Overdue Remittances', value: String(hr?.overdueRemittances ?? 0), icon: AlertTriangle, link: '/hr/remittances', color: 'text-danger' },
  ]

  return (
    <div>
      <PageHeader
        title="Operations Dashboard"
        description={isDirector ? 'Executive view — all 12 modules, native HR, real-time KPIs' : 'Organisational KPIs across all active modules'}
      />
      {isError && <p className="mb-4 rounded-xl bg-amber-50 px-4 py-2 text-sm text-warning neu-inset-sm">Connect API. Login as Director or HOD.</p>}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 mb-8">
        {kpis.map((kpi) => (
          <KpiCard key={kpi.label} {...kpi} premium={isDirector} />
        ))}
      </div>

      {marketing?.allocation && marketing.allocation.length > 0 && (
        <NeuPanel title={`Marketing Effort — ${marketing.period ?? ''}`} icon={Megaphone}>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {marketing.allocation.map((row) => (
              <div key={String(row.name)} className="neu-inset-sm rounded-xl px-4 py-3 text-sm">
                <span className="font-semibold text-neutral-800">{String(row.name)}</span>
                <span className="float-right tabular-nums text-neutral-600">
                  {Number(row.effort_percent).toFixed(1)}% / {Number(row.target_percent).toFixed(1)}%
                </span>
              </div>
            ))}
          </div>
        </NeuPanel>
      )}
    </div>
  )
}
