import { PageHeader } from '@/components/shared/PageHeader'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { RequireRole } from '@/components/auth/RequireRole'
import { useCurrency } from '@/store/currency'
import { formatDate } from '@/lib/utils'

export function CurrencySettingsPage() {
  const { currencies, addCurrency } = useCurrency()

  return (
    <RequireRole roles={['admin', 'director']}>
      <div>
        <PageHeader title="Currency Configuration" description="Manage currencies and exchange rates (base: KES)" />
        <div className="space-y-3 mb-6">
          {currencies.map((c) => (
            <Card key={c.code}>
              <CardContent className="flex items-center justify-between pt-6">
                <div>
                  <p className="font-medium">{c.code} — {c.name}</p>
                  <p className="text-sm text-neutral-500">Symbol: {c.symbol}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm tabular-nums">Rate: {c.exchangeRateToBase}</p>
                  <p className="text-xs text-neutral-400">Updated {formatDate(c.updatedAt)}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
        <Card>
          <CardContent className="space-y-4 pt-6">
            <h3 className="font-semibold">Add Currency</h3>
            <div className="grid gap-3 sm:grid-cols-4">
              <Input placeholder="Code (e.g. ZAR)" id="new-code" />
              <Input placeholder="Name" id="new-name" />
              <Input placeholder="Symbol" id="new-symbol" />
              <Input placeholder="Exchange Rate" type="number" id="new-rate" />
            </div>
            <Button onClick={() => {
              const code = (document.getElementById('new-code') as HTMLInputElement)?.value
              const name = (document.getElementById('new-name') as HTMLInputElement)?.value
              const symbol = (document.getElementById('new-symbol') as HTMLInputElement)?.value
              const rate = Number((document.getElementById('new-rate') as HTMLInputElement)?.value)
              if (code && name && rate) {
                addCurrency({ code: code.toUpperCase(), name, symbol: symbol || code, exchangeRateToBase: rate, isActive: true, updatedAt: new Date().toISOString() })
              }
            }}>
              Add Currency
            </Button>
          </CardContent>
        </Card>
      </div>
    </RequireRole>
  )
}
