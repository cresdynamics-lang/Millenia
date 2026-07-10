import { useParams } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { PageHeader } from '@/components/shared/PageHeader'
import { Button } from '@/components/ui/button'
import { api } from '@/lib/api'
import { useCurrency } from '@/store/currency'

export function PayrollRunDetailPage() {
  const { id = '' } = useParams()
  const qc = useQueryClient()
  const { formatCurrency } = useCurrency()
  const { data } = useQuery({ queryKey: ['payroll-run', id], queryFn: () => api.getPayrollRun(id) })
  const approve = useMutation({
    mutationFn: () => api.approvePayrollRun(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['payroll-run', id] }),
  })

  const run = data as Record<string, unknown> | undefined
  const payslips = (run?.payslips ?? []) as Record<string, unknown>[]

  return (
    <div>
      <PageHeader title={`Payroll ${String(run?.period ?? '')}`} description="Review before approval — immutable after approve">
        {run?.status === 'calculated' && <Button size="sm" onClick={() => approve.mutate()}>Approve Run</Button>}
      </PageHeader>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead><tr className="border-b text-left">
            <th className="py-2">Employee</th><th className="py-2 text-right">Gross</th><th className="py-2 text-right">NSSF</th>
            <th className="py-2 text-right">SHIF</th><th className="py-2 text-right">PAYE</th><th className="py-2 text-right">Net</th>
          </tr></thead>
          <tbody>
            {payslips.map((p) => (
              <tr key={String(p.id)} className="border-b">
                <td className="py-2">{String(p.first_name)} {String(p.last_name)}</td>
                <td className="py-2 text-right tabular-nums">{formatCurrency(Number(p.gross_pay), 'KES')}</td>
                <td className="py-2 text-right tabular-nums">{formatCurrency(Number(p.nssf_employee), 'KES')}</td>
                <td className="py-2 text-right tabular-nums">{formatCurrency(Number(p.shif_employee), 'KES')}</td>
                <td className="py-2 text-right tabular-nums">{formatCurrency(Number(p.paye_final), 'KES')}</td>
                <td className="py-2 text-right tabular-nums font-medium">{formatCurrency(Number(p.net_pay), 'KES')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
