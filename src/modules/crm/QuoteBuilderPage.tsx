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

export function QuoteBuilderPage() {
  const navigate = useNavigate()
  const { formatCurrency } = useCurrency()
  const [customerId, setCustomerId] = useState('')
  const [businessUnit, setBusinessUnit] = useState<BusinessUnit>('telecom')
  const [currency, setCurrency] = useState('KES')
  const [taxRate] = useState(0.16)
  const [lineItems, setLineItems] = useState<LineItem[]>([
    { id: 'li-new-1', description: '', quantity: 1, unitPrice: 0, currency: 'KES', lineTotal: 0 },
  ])

  const { subtotal, taxAmount, total } = calculateDocumentTotals(lineItems, taxRate)

  return (
    <div>
      <PageHeader title="New Quote" description="Build a quote with line items and multicurrency support" />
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

          <LineItemsEditor items={lineItems} currency={currency} onChange={setLineItems} />

          <div className="flex justify-end">
            <div className="space-y-1 text-right text-sm tabular-nums">
              <p>Subtotal: <span className="font-medium">{formatCurrency(subtotal, currency)}</span></p>
              <p>Tax ({(taxRate * 100).toFixed(0)}%): <span className="font-medium">{formatCurrency(taxAmount, currency)}</span></p>
              <p className="text-lg font-semibold">Total: {formatCurrency(total, currency)}</p>
            </div>
          </div>

          <div className="flex gap-2">
            <Button variant="outline" onClick={() => navigate('/crm/quotes')}>Cancel</Button>
            <Button variant="outline">Save Draft</Button>
            <Button variant="outline">Preview PDF</Button>
            <Button>Send Quote</Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
