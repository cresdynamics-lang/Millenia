import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { PageHeader } from '@/components/shared/PageHeader'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Card, CardContent } from '@/components/ui/card'
import { useBudgetHolders } from '@/hooks/useSupplyChain'
import { useCurrency } from '@/store/currency'
import { api } from '@/lib/api'
import { AlertTriangle } from 'lucide-react'

interface LineItem {
  description: string
  qty: number
  estimated_unit_price: number
  currency: string
}

export function RequisitionFormPage() {
  const navigate = useNavigate()
  const { data: budgets } = useBudgetHolders()
  const { formatCurrency } = useCurrency()
  const [budgetHolderId, setBudgetHolderId] = useState('')
  const [items, setItems] = useState<LineItem[]>([{ description: '', qty: 1, estimated_unit_price: 0, currency: 'KES' }])
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const selectedBudget = (budgets?.data ?? []).find((b) => b.id === budgetHolderId) as {
    id: string
    budget_category: string
    available_balance: number
    budgeted_amount: number
    currency: string
  } | undefined

  const total = items.reduce((s, i) => s + i.qty * i.estimated_unit_price, 0)
  const overBudget = selectedBudget ? total > Number(selectedBudget.available_balance) : false

  const handleSubmit = async () => {
    if (!budgetHolderId) { setError('Select a budget category'); return }
    setSubmitting(true)
    setError('')
    try {
      await api.createRequisition({
        budgetHolderId,
        items,
        totalEstimatedAmount: total,
        currency: selectedBudget?.currency ?? 'KES',
      })
      navigate('/supply-chain/requisitions')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to submit')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div>
      <PageHeader title="New Requisition" description="Submit for HOD approval within 2 working days" />
      <Card>
        <CardContent className="space-y-6 pt-6">
          <Select label="Budget Category" value={budgetHolderId} onChange={(e) => setBudgetHolderId(e.target.value)}>
            <option value="">Select budget...</option>
            {(budgets?.data ?? []).map((b) => (
              <option key={String(b.id)} value={String(b.id)}>
                {String(b.budget_category)} — {formatCurrency(Number(b.available_balance), String(b.currency ?? 'KES'))} available
              </option>
            ))}
          </Select>

          {selectedBudget && (
            <div className="rounded-lg bg-neutral-50 p-4 text-sm grid grid-cols-2 gap-2">
              <div><span className="text-neutral-500">Budgeted:</span> {formatCurrency(Number(selectedBudget.budgeted_amount), selectedBudget.currency)}</div>
              <div><span className="text-neutral-500">Available:</span> {formatCurrency(Number(selectedBudget.available_balance), selectedBudget.currency)}</div>
            </div>
          )}

          {overBudget && (
            <div className="neu-alert-warning flex items-center gap-2">
              <AlertTriangle className="h-4 w-4" />
              Total exceeds available balance — submission allowed, HOD makes the call.
            </div>
          )}

          <div className="space-y-3">
            <p className="text-sm font-medium">Line Items</p>
            {items.map((item, idx) => (
              <div key={idx} className="grid gap-2 sm:grid-cols-4">
                <Input placeholder="Description" value={item.description} onChange={(e) => {
                  const u = [...items]; u[idx] = { ...item, description: e.target.value }; setItems(u)
                }} />
                <Input type="number" placeholder="Qty" value={item.qty} onChange={(e) => {
                  const u = [...items]; u[idx] = { ...item, qty: Number(e.target.value) }; setItems(u)
                }} />
                <Input type="number" placeholder="Unit price" value={item.estimated_unit_price || ''} onChange={(e) => {
                  const u = [...items]; u[idx] = { ...item, estimated_unit_price: Number(e.target.value) }; setItems(u)
                }} />
              </div>
            ))}
            <Button variant="outline" size="sm" onClick={() => setItems([...items, { description: '', qty: 1, estimated_unit_price: 0, currency: 'KES' }])}>
              Add Item
            </Button>
          </div>

          <div className="text-right text-lg font-semibold tabular-nums">
            Total: {formatCurrency(total, selectedBudget?.currency ?? 'KES')}
          </div>

          {error && <p className="text-sm text-danger">{error}</p>}

          <div className="flex gap-2">
            <Button variant="outline" onClick={() => navigate('/supply-chain/requisitions')}>Cancel</Button>
            <Button onClick={handleSubmit} disabled={submitting}>{submitting ? 'Submitting...' : 'Submit for HOD Approval'}</Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
