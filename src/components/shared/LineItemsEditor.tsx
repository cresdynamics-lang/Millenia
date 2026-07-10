import { Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import type { LineItem } from '@/types'
import { calculateLineTotal } from '@/lib/currency'
import { useCurrency } from '@/store/currency'

interface LineItemsEditorProps {
  items: LineItem[]
  currency: string
  onChange: (items: LineItem[]) => void
  readOnly?: boolean
}

export function LineItemsEditor({ items, currency, onChange, readOnly }: LineItemsEditorProps) {
  const { formatCurrency } = useCurrency()

  const updateItem = (id: string, field: keyof LineItem, value: string | number) => {
    onChange(
      items.map((item) => {
        if (item.id !== id) return item
        const updated = { ...item, [field]: value }
        if (field === 'quantity' || field === 'unitPrice') {
          updated.lineTotal = calculateLineTotal(
            field === 'quantity' ? Number(value) : item.quantity,
            field === 'unitPrice' ? Number(value) : item.unitPrice,
          )
        }
        return updated
      }),
    )
  }

  const addRow = () => {
    onChange([
      ...items,
      {
        id: `li-${Date.now()}`,
        description: '',
        quantity: 1,
        unitPrice: 0,
        currency,
        lineTotal: 0,
      },
    ])
  }

  const removeRow = (id: string) => {
    onChange(items.filter((item) => item.id !== id))
  }

  return (
    <div className="space-y-3">
      <div className="hidden grid-cols-12 gap-2 text-xs font-medium text-neutral-500 md:grid">
        <div className="col-span-5">Description</div>
        <div className="col-span-2 text-right">Qty</div>
        <div className="col-span-2 text-right">Unit Price</div>
        <div className="col-span-2 text-right">Total</div>
        <div className="col-span-1" />
      </div>
      {items.map((item) => (
        <div key={item.id} className="neu-list-row grid grid-cols-1 gap-2 md:grid-cols-12 md:items-center">
          <div className="md:col-span-5">
            <Input
              placeholder="Item description"
              value={item.description}
              onChange={(e) => updateItem(item.id, 'description', e.target.value)}
              disabled={readOnly}
            />
          </div>
          <div className="md:col-span-2">
            <Input
              type="number"
              min={1}
              className="text-right tabular-nums"
              value={item.quantity}
              onChange={(e) => updateItem(item.id, 'quantity', Number(e.target.value))}
              disabled={readOnly}
            />
          </div>
          <div className="md:col-span-2">
            <Input
              type="number"
              min={0}
              step={0.01}
              className="text-right tabular-nums"
              value={item.unitPrice}
              onChange={(e) => updateItem(item.id, 'unitPrice', Number(e.target.value))}
              disabled={readOnly}
            />
          </div>
          <div className="text-right text-sm font-medium tabular-nums md:col-span-2">
            {formatCurrency(item.lineTotal, currency)}
          </div>
          {!readOnly && (
            <div className="md:col-span-1">
              <Button variant="ghost" size="icon" onClick={() => removeRow(item.id)} disabled={items.length <= 1}>
                <Trash2 className="h-4 w-4 text-danger" />
              </Button>
            </div>
          )}
        </div>
      ))}
      {!readOnly && (
        <Button variant="outline" size="sm" onClick={addRow}>
          <Plus className="h-4 w-4" /> Add line item
        </Button>
      )}
    </div>
  )
}
