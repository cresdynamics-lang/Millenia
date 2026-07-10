import { useParams } from 'react-router-dom'
import { PageHeader } from '@/components/shared/PageHeader'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { mockBillingStatements, getClientName } from '@/lib/mock-data'
import { useCurrency } from '@/store/currency'
import { formatDate } from '@/lib/utils'
import { Download } from 'lucide-react'

export function BillingStatementDetailPage() {
  const { id } = useParams()
  const { formatCurrency } = useCurrency()
  const statement = mockBillingStatements.find((s) => s.id === id)
  if (!statement) return <p>Statement not found</p>

  return (
    <div>
      <PageHeader title="Billing Statement" description={getClientName(statement.clientId)}>
        <div className="flex items-center gap-2">
          <StatusBadge value={statement.status} />
          <Button variant="outline" size="sm"><Download className="h-4 w-4" /> Download PDF</Button>
        </div>
      </PageHeader>
      <Card className="max-w-2xl mx-auto">
        <CardContent className="pt-8 space-y-6">
          <div className="text-center border-b border-border pb-6">
            <h2 className="text-xl font-bold text-primary">Millenia BOS</h2>
            <p className="text-sm text-neutral-500">Ebeneza Fiber — Billing Statement</p>
          </div>
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div><p className="text-neutral-500">Client</p><p className="font-medium">{getClientName(statement.clientId)}</p></div>
            <div><p className="text-neutral-500">Period</p><p>{formatDate(statement.periodStart)} — {formatDate(statement.periodEnd)}</p></div>
            <div><p className="text-neutral-500">Due Date</p><p>{formatDate(statement.dueDate)}</p></div>
            <div><p className="text-neutral-500">Generated</p><p>{formatDate(statement.generatedAt)}</p></div>
          </div>
          <div className="border-t border-border pt-4 flex justify-between items-center">
            <span className="text-lg font-semibold">Amount Due</span>
            <span className="text-2xl font-bold tabular-nums text-primary">{formatCurrency(statement.amount, statement.currency)}</span>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
