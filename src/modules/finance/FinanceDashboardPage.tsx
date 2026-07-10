import { useState } from 'react'
import { DollarSign, TrendingUp, ArrowLeftRight, Wallet } from 'lucide-react'
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'
import { PageHeader } from '@/components/shared/PageHeader'
import { KpiCard, NeuPanel } from '@/components/ui/neu'
import { NeuListRow } from '@/components/ui/neu-surfaces'
import { Select } from '@/components/ui/select'
import { mockInvoices } from '@/lib/mock-data'
import { useCurrency } from '@/store/currency'
import { usePermissions } from '@/hooks/usePermissions'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { formatDate } from '@/lib/utils'
import { BUSINESS_UNIT_LABELS } from '@/types'
import { getCustomerName } from '@/lib/mock-data'

const REVENUE_DATA = [
  { month: 'Feb', revenue: 2100000 },
  { month: 'Mar', revenue: 2450000 },
  { month: 'Apr', revenue: 1980000 },
  { month: 'May', revenue: 3200000 },
  { month: 'Jun', revenue: 2850000 },
  { month: 'Jul', revenue: 3100000 },
]

export function FinanceDashboardPage() {
  const { formatCurrency, convertToBase } = useCurrency()
  const { isDirector } = usePermissions()
  const [displayCurrency, setDisplayCurrency] = useState('KES')
  const [buFilter, setBuFilter] = useState('')

  const paidInvoices = mockInvoices.filter((i) => i.status === 'paid')
  const revenue = paidInvoices.reduce((s, i) => s + convertToBase(i.total, i.currency), 0)
  const outstandingAR = mockInvoices
    .filter((i) => ['sent', 'overdue', 'partial'].includes(i.status))
    .reduce((s, i) => s + convertToBase(i.total - i.amountPaid, i.currency), 0)

  const fmt = (amount: number) => {
    if (displayCurrency === 'KES') return formatCurrency(amount, 'KES')
    const rate = displayCurrency === 'USD' ? 129.5 : 140.2
    return formatCurrency(amount / rate, displayCurrency)
  }

  return (
    <div>
      <PageHeader title="Finance Overview" description="Multicurrency financial dashboard">
        <div className="flex gap-3">
          <Select label="Display Currency" value={displayCurrency} onChange={(e) => setDisplayCurrency(e.target.value)}>
            <option value="KES">KES</option>
            <option value="USD">USD</option>
            <option value="EUR">EUR</option>
          </Select>
          <Select label="Business Unit" value={buFilter} onChange={(e) => setBuFilter(e.target.value)}>
            <option value="">All Units</option>
            {Object.entries(BUSINESS_UNIT_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Select>
        </div>
      </PageHeader>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-6">
        <KpiCard label="Revenue (Paid)" value={fmt(revenue)} icon={TrendingUp} premium={isDirector} />
        <KpiCard label="Outstanding AR" value={fmt(outstandingAR)} icon={ArrowLeftRight} premium={isDirector} />
        <KpiCard label="Outstanding AP" value={fmt(539000)} icon={DollarSign} premium={isDirector} />
        <KpiCard label="Cash Position" value={fmt(4200000)} icon={Wallet} premium={isDirector} />
      </div>

      <NeuPanel title="Revenue Trend" className="mb-6">
        <ResponsiveContainer width="100%" height={300}>
          <LineChart data={REVENUE_DATA}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(209,217,230,0.6)" />
            <XAxis dataKey="month" />
            <YAxis tickFormatter={(v) => `${(v / 1000000).toFixed(1)}M`} />
            <Tooltip formatter={(v) => formatCurrency(Number(v), 'KES')} />
            <Line type="monotone" dataKey="revenue" stroke="#1B2A6B" strokeWidth={2} />
          </LineChart>
        </ResponsiveContainer>
      </NeuPanel>

      <NeuPanel title="Recent Transactions">
        <div className="space-y-2">
          {mockInvoices.map((inv) => (
            <NeuListRow key={inv.id} className="flex items-center justify-between">
              <div>
                <p className="font-semibold">{inv.invoiceNumber}</p>
                <p className="text-xs text-neutral-500">{getCustomerName(inv.customerId)} · {formatDate(inv.createdAt)}</p>
              </div>
              <div className="flex items-center gap-3">
                <span className="tabular-nums font-semibold">{formatCurrency(inv.total, inv.currency)}</span>
                <StatusBadge value={inv.status} />
              </div>
            </NeuListRow>
          ))}
        </div>
      </NeuPanel>
    </div>
  )
}
