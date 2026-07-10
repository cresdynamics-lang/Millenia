import { useParams } from 'react-router-dom'
import { PageHeader } from '@/components/shared/PageHeader'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { mockCustomers, mockOpportunities, mockInvoices, getAgentName } from '@/lib/mock-data'
import { useCurrency } from '@/store/currency'
import { BUSINESS_UNIT_LABELS } from '@/types'

export function CustomerDetailPage() {
  const { id } = useParams()
  const { formatCurrency } = useCurrency()
  const customer = mockCustomers.find((c) => c.id === id)
  if (!customer) return <p>Customer not found</p>

  const opps = mockOpportunities.filter((o) => o.company === customer.company || o.company === customer.name)
  const invoices = mockInvoices.filter((i) => i.customerId === customer.id)

  return (
    <div>
      <PageHeader title={customer.name} description={customer.company}>
        <div className="flex flex-wrap gap-1">
          {customer.businessUnits.map((bu) => <Badge key={bu} variant="primary">{BUSINESS_UNIT_LABELS[bu]}</Badge>)}
        </div>
      </PageHeader>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-6">
        <Card><CardContent className="pt-6"><p className="text-xs text-neutral-500">Email</p><p className="text-sm">{customer.email ?? '—'}</p></CardContent></Card>
        <Card><CardContent className="pt-6"><p className="text-xs text-neutral-500">Phone</p><p className="text-sm">{customer.phone ?? '—'}</p></CardContent></Card>
        <Card><CardContent className="pt-6"><p className="text-xs text-neutral-500">Account Owner</p><p className="text-sm">{getAgentName(customer.accountOwnerId)}</p></CardContent></Card>
        <Card><CardContent className="pt-6"><p className="text-xs text-neutral-500">Total Value</p><p className="text-sm font-semibold tabular-nums">{formatCurrency(customer.totalValue, 'KES')}</p></CardContent></Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="text-base">Opportunities</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {opps.map((o) => (
              <div key={o.id} className="neu-list-row flex justify-between">
                <span>{o.title}</span>
                <StatusBadge value={o.stage} />
              </div>
            ))}
            {opps.length === 0 && <p className="text-sm text-neutral-500">No opportunities</p>}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-base">Invoices</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {invoices.map((i) => (
              <div key={i.id} className="neu-list-row flex justify-between">
                <span>{i.invoiceNumber}</span>
                <div className="flex items-center gap-2">
                  <span className="tabular-nums">{formatCurrency(i.total, i.currency)}</span>
                  <StatusBadge value={i.status} />
                </div>
              </div>
            ))}
            {invoices.length === 0 && <p className="text-sm text-neutral-500">No invoices</p>}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
