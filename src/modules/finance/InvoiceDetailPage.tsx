import { useParams } from 'react-router-dom'
import { PageHeader } from '@/components/shared/PageHeader'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { Card, CardContent } from '@/components/ui/card'
import { mockInvoices, getCustomerName } from '@/lib/mock-data'
import { useCurrency } from '@/store/currency'
import { formatDate } from '@/lib/utils'
import { BUSINESS_UNIT_LABELS } from '@/types'

export function InvoiceDetailPage() {
  const { id } = useParams()
  const { formatCurrency } = useCurrency()
  const invoice = mockInvoices.find((i) => i.id === id)
  if (!invoice) return <p>Invoice not found</p>

  return (
    <div>
      <PageHeader title={invoice.invoiceNumber} description={getCustomerName(invoice.customerId)}>
        <StatusBadge value={invoice.status} />
      </PageHeader>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-6">
        <Card><CardContent className="pt-6"><p className="text-xs text-neutral-500">Business Unit</p><p className="text-sm">{BUSINESS_UNIT_LABELS[invoice.businessUnit]}</p></CardContent></Card>
        <Card><CardContent className="pt-6"><p className="text-xs text-neutral-500">Total</p><p className="text-sm font-semibold tabular-nums">{formatCurrency(invoice.total, invoice.currency)}</p></CardContent></Card>
        <Card><CardContent className="pt-6"><p className="text-xs text-neutral-500">Due Date</p><p className="text-sm">{formatDate(invoice.dueDate)}</p></CardContent></Card>
        <Card><CardContent className="pt-6"><p className="text-xs text-neutral-500">Exchange Rate</p><p className="text-sm tabular-nums">{invoice.exchangeRateAtCreation}</p></CardContent></Card>
      </div>
      <Card>
        <CardContent className="pt-6">
          <table className="w-full text-sm">
            <thead><tr className="border-b border-border"><th className="py-2 text-left">Description</th><th className="py-2 text-right">Qty</th><th className="py-2 text-right">Unit Price</th><th className="py-2 text-right">Total</th></tr></thead>
            <tbody>
              {invoice.lineItems.map((li) => (
                <tr key={li.id} className="border-b border-border">
                  <td className="py-2">{li.description}</td>
                  <td className="py-2 text-right tabular-nums">{li.quantity}</td>
                  <td className="py-2 text-right tabular-nums">{formatCurrency(li.unitPrice, invoice.currency)}</td>
                  <td className="py-2 text-right tabular-nums">{formatCurrency(li.lineTotal, invoice.currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {invoice.paymentRef && <p className="mt-4 text-sm text-neutral-500">Payment ref: <span className="font-mono">{invoice.paymentRef}</span></p>}
        </CardContent>
      </Card>
    </div>
  )
}
