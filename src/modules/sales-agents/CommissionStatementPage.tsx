import { useState } from 'react'
import { PageHeader } from '@/components/shared/PageHeader'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { useCommissions, useDisputeCommission } from '@/hooks/useSalesAgents'
import { useCurrency } from '@/store/currency'
import { formatDate } from '@/lib/utils'

export function CommissionStatementPage() {
  const [period] = useState(new Date().toISOString().slice(0, 7))
  const { data, isError } = useCommissions({ period })
  const dispute = useDisputeCommission()
  const { formatCurrency } = useCurrency()

  const commissions = (data?.data ?? []) as Record<string, unknown>[]
  const total = commissions.reduce((s, c) => s + Number(c.commission_amount ?? 0), 0)

  return (
    <div>
      <PageHeader title="Commission Statement" description={`Statement for ${period}`} />

      {isError && <p className="mb-4 text-sm text-warning">Connect API for live data.</p>}

      <Card className="mb-6">
        <CardContent className="pt-6 flex justify-between items-center">
          <div>
            <p className="text-sm text-neutral-500">Total Commission</p>
            <p className="text-3xl font-bold tabular-nums">{formatCurrency(total, 'KES')}</p>
          </div>
          <p className="text-sm text-neutral-400">{commissions.length} line items</p>
        </CardContent>
      </Card>

      <div className="space-y-3">
        {commissions.map((c) => (
          <Card key={String(c.id)}>
            <CardContent className="py-4 flex items-center justify-between">
              <div>
                <p className="font-medium tabular-nums">{formatCurrency(Number(c.commission_amount), String(c.currency))}</p>
                <p className="text-xs text-neutral-400">
                  Base: {formatCurrency(Number(c.base_amount), String(c.currency))} · {formatDate(String(c.calculated_at))}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge value={String(c.status)} />
                {c.status === 'calculated' && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      const reason = prompt('Dispute reason:')
                      if (reason?.trim()) dispute.mutate({ id: String(c.id), reason: reason.trim() })
                    }}
                  >
                    Dispute
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
        {commissions.length === 0 && <p className="text-sm text-neutral-500">No commissions for this period.</p>}
      </div>
    </div>
  )
}
