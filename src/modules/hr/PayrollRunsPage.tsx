import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { PageHeader } from '@/components/shared/PageHeader'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { api } from '@/lib/api'
import { useCurrency } from '@/store/currency'
import { Link } from 'react-router-dom'

export function PayrollRunsPage() {
  const qc = useQueryClient()
  const { formatCurrency } = useCurrency()
  const { data, isError } = useQuery({ queryKey: ['payroll-runs'], queryFn: () => api.getPayrollRuns() })
  const create = useMutation({
    mutationFn: () => api.createPayrollRun({ period: new Date().toISOString().slice(0, 7) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['payroll-runs'] }),
  })
  const calculate = useMutation({
    mutationFn: (id: string) => api.calculatePayrollRun(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['payroll-runs'] }),
  })

  const runs = (data?.data ?? []) as Record<string, unknown>[]

  return (
    <div>
      <PageHeader title="Payroll Runs" description="Kenyan statutory compliance — verify rates against KRA gazette before go-live">
        <div className="flex gap-2">
          <Button size="sm" onClick={() => create.mutate()}>New Run</Button>
          <Link to="/hr/remittances"><Button size="sm" variant="outline">Remittances</Button></Link>
        </div>
      </PageHeader>
      {isError && <p className="mb-4 text-sm text-warning">Director/Admin access required.</p>}
      <p className="mb-4 text-xs text-warning">SCOPE: Full payroll engine is new scope vs original FaidiHR sync — confirm pricing with Daniel/Lucky.</p>
      <div className="space-y-3">
        {runs.map((r) => (
          <Card key={String(r.id)}><CardContent className="py-4 flex justify-between items-center">
            <div>
              <p className="font-semibold">{String(r.period)}</p>
              <StatusBadge value={String(r.status)} />
              {r.total_net != null && <p className="text-sm tabular-nums mt-1">Net: {formatCurrency(Number(r.total_net), 'KES')}</p>}
            </div>
            <div className="flex gap-2">
              {r.status === 'draft' && <Button size="sm" onClick={() => calculate.mutate(String(r.id))}>Calculate</Button>}
              <Link to={`/hr/payroll/${r.id}`}><Button size="sm" variant="outline">Review</Button></Link>
            </div>
          </CardContent></Card>
        ))}
      </div>
    </div>
  )
}
