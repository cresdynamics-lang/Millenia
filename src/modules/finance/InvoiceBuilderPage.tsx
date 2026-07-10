import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { PageHeader } from '@/components/shared/PageHeader'
import { LineItemsEditor } from '@/components/shared/LineItemsEditor'
import { CurrencySelector } from '@/components/shared/CurrencySelector'
import { Select } from '@/components/ui/select'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { mockCustomers } from '@/lib/mock-data'
import { useCurrency } from '@/store/currency'
import { calculateDocumentTotals } from '@/lib/currency'
import { BUSINESS_UNIT_LABELS, type BusinessUnit, type LineItem } from '@/types'

export function InvoiceBuilderPage() {
  const navigate = useNavigate()
  const { formatCurrency, currencies } = useCurrency()
  const [customerId, setCustomerId] = useState('')
  const [businessUnit, setBusinessUnit] = useState<BusinessUnit>('telecom')
  const [currency, setCurrency] = useState('KES')
  const [taxRate] = useState(0.16)
  const [lineItems, setLineItems] = useState<LineItem[]>([
    { id: 'li-inv-1', description: '', quantity: 1, unitPrice: 0, currency: 'KES', lineTotal: 0 },
  ])

  const rate = currencies.find((c) => c.code === currency)?.exchangeRateToBase ?? 1
  const { subtotal, taxAmount, total } = calculateDocumentTotals(lineItems, taxRate)

  return (
    <div>
      <PageHeader title="New Invoice" description="Currency locked at creation with rate-at-time-of-invoice" />
      <Card>
        <CardContent className="space-y-6 pt-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <Select label="Customer" value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
              <option value="">Select customer...</option>
              {mockCustomers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
            <Select label="Business Unit" value={businessUnit} onChange={(e) => setBusinessUnit(e.target.value as BusinessUnit)}>
              {Object.entries(BUSINESS_UNIT_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </Select>
            <CurrencySelector value={currency} onChange={setCurrency} />
          </div>
          <p className="text-xs text-neutral-500">Exchange rate at creation: {rate} (locked — will not recalculate on rate changes)</p>
          <LineItemsEditor items={lineItems} currency={currency} onChange={setLineItems} />
          <div className="flex justify-end">
            <div className="space-y-1 text-right text-sm tabular-nums">
              <p>Subtotal: <span className="font-medium">{formatCurrency(subtotal, currency)}</span></p>
              <p>Tax: <span className="font-medium">{formatCurrency(taxAmount, currency)}</span></p>
              <p className="text-lg font-semibold">Total: {formatCurrency(total, currency)}</p>
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => navigate('/finance/invoices')}>Cancel</Button>
            <Button variant="outline">Save Draft</Button>
            <Button>Send Invoice</Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
