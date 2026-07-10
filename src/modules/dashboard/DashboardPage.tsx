import { Link } from 'react-router-dom'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { PageHeader } from '@/components/shared/PageHeader'
import { useCurrency } from '@/store/currency'
import {
  mockLeads, mockOpportunities, mockInvoices, mockISPClients,
  mockTickets, mockPayments,
} from '@/lib/mock-data'
import { Target, TrendingUp, Wifi, Headphones, CreditCard, AlertTriangle } from 'lucide-react'
import { SLABadge } from '@/components/shared/StatusBadge'

export function DashboardPage() {
  const { formatCurrency } = useCurrency()

  const openLeads = mockLeads.filter((l) => !['converted', 'lost'].includes(l.status)).length
  const pipelineValue = mockOpportunities
    .filter((o) => !['closed_won', 'closed_lost'].includes(o.stage))
    .reduce((sum, o) => sum + o.value, 0)
  const outstandingAR = mockInvoices
    .filter((i) => ['sent', 'overdue', 'partial'].includes(i.status))
    .reduce((sum, i) => sum + (i.total - i.amountPaid), 0)
  const activeClients = mockISPClients.filter((c) => c.status === 'active').length
  const openTickets = mockTickets.filter((t) => ['open', 'in_progress'].includes(t.status)).length
  const slaAtRisk = mockTickets.filter((t) => {
    const hoursLeft = (new Date(t.slaDeadline).getTime() - Date.now()) / 3600000
    return ['open', 'in_progress'].includes(t.status) && hoursLeft < 12 && hoursLeft > 0
  }).length
  const recentPayments = mockPayments.slice(0, 3)

  const kpis = [
    { label: 'Open Leads', value: String(openLeads), icon: Target, link: '/crm/leads', color: 'text-primary' },
    { label: 'Pipeline Value', value: formatCurrency(pipelineValue, 'KES'), icon: TrendingUp, link: '/crm/opportunities', color: 'text-success' },
    { label: 'Outstanding AR', value: formatCurrency(outstandingAR, 'KES'), icon: TrendingUp, link: '/finance/invoices', color: 'text-warning' },
    { label: 'Active ISP Clients', value: String(activeClients), icon: Wifi, link: '/isp/clients', color: 'text-primary' },
    { label: 'Open Tickets', value: String(openTickets), icon: Headphones, link: '/helpdesk/tickets', color: 'text-danger' },
    { label: 'SLA At Risk', value: String(slaAtRisk), icon: AlertTriangle, link: '/helpdesk/tickets', color: 'text-accent' },
  ]

  return (
    <div>
      <PageHeader
        title="Dashboard"
        description="Phase 1 overview — CRM, Finance, ISP Billing, Help Desk"
      />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {kpis.map((kpi) => (
          <Link key={kpi.label} to={kpi.link}>
            <Card className="cursor-pointer">
              <CardContent className="flex items-center gap-4 pt-6">
                <div className={`neu-icon-well ${kpi.color}`}>
                  <kpi.icon className="h-6 w-6" />
                </div>
                <div>
                  <p className="text-sm text-neutral-500">{kpi.label}</p>
                  <p className="text-2xl font-semibold tabular-nums">{kpi.value}</p>
                </div>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Recent M-Pesa Payments</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {recentPayments.map((p) => (
              <div key={p.id} className="neu-list-row flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <CreditCard className="h-4 w-4 text-success" />
                  <div>
                    <p className="text-sm font-medium">{p.mpesaCode}</p>
                    <p className="text-xs text-neutral-500">{p.phoneNumber}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-sm font-semibold tabular-nums">{formatCurrency(p.amount, p.currency)}</p>
                  <p className="text-xs capitalize text-neutral-500">{p.status}</p>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Tickets Needing Attention</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {mockTickets.filter((t) => ['open', 'in_progress'].includes(t.status)).map((t) => (
              <Link key={t.id} to={`/helpdesk/tickets/${t.id}`} className="neu-list-row flex items-center justify-between hover:neu-kpi-card">
                <div>
                  <p className="text-sm font-medium">{t.subject}</p>
                  <p className="text-xs text-neutral-500">{t.ticketNumber}</p>
                </div>
                <SLABadge deadline={t.slaDeadline} />
              </Link>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
