import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { PageHeader } from '@/components/shared/PageHeader'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { api } from '@/lib/api'
import { useCurrency } from '@/store/currency'
import { formatDate } from '@/lib/utils'

export function StatutoryRemittancesPage() {
  const qc = useQueryClient()
  const { formatCurrency } = useCurrency()
  const { data } = useQuery({ queryKey: ['remittances'], queryFn: () => api.getStatutoryRemittances() })
  const mark = useMutation({
    mutationFn: (id: string) => api.markRemittanceRemitted(id, `REF-${Date.now()}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['remittances'] }),
  })

  const rows = (data?.data ?? []) as Record<string, unknown>[]

  return (
    <div>
      <PageHeader title="Statutory Remittance Tracker" description="PAYE due 9th — overdue items flagged for compliance" />
      <div className="space-y-2">
        {rows.map((r) => {
          const overdue = r.status === 'pending' && new Date(String(r.due_date)) < new Date()
          return (
            <Card key={String(r.id)} className={overdue ? 'border-destructive border-2' : ''}>
              <CardContent className="py-4 flex justify-between items-center">
                <div>
                  <p className="font-medium uppercase">{String(r.remittance_type)} — {String(r.period)}</p>
                  <p className="text-sm tabular-nums">{formatCurrency(Number(r.amount), 'KES')}</p>
                  <p className="text-xs text-neutral-400">Due {formatDate(String(r.due_date))}</p>
                </div>
                <div className="flex gap-2 items-center">
                  <StatusBadge value={overdue ? 'overdue' : String(r.status)} />
                  {r.status === 'pending' && <Button size="sm" onClick={() => mark.mutate(String(r.id))}>Mark Remitted</Button>}
                </div>
              </CardContent>
            </Card>
          )
        })}
      </div>
    </div>
  )
}
