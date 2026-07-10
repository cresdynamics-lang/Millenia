import { useParams, useNavigate } from 'react-router-dom'
import { PageHeader } from '@/components/shared/PageHeader'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { useRequisition } from '@/hooks/useSupplyChain'
import { useAuth } from '@/store/auth'
import { useCurrency } from '@/store/currency'
import { formatDate } from '@/lib/utils'
import { api } from '@/lib/api'

export function RequisitionDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const { formatCurrency } = useCurrency()
  const { data: req, isLoading, refetch } = useRequisition(id ?? '')

  if (isLoading) return <p className="text-sm text-neutral-500">Loading...</p>
  if (!req) return <p>Requisition not found</p>

  const items = (req.items as { description: string; qty: number; estimated_unit_price: number }[]) ?? []
  const isRequester = user?.id === req.requested_by
  const canResubmit = isRequester && req.status === 'expired'

  const handleResubmit = async () => {
    await api.resubmitRequisition(String(req.id), {})
    refetch()
  }

  return (
    <div>
      <PageHeader title={String(req.requisition_number)} description={String(req.requester_name)}>
        <StatusBadge value={String(req.status)} />
      </PageHeader>

      {req.status === 'expired' && (
        <div className="neu-alert-warning mb-4">
          Expired — HOD did not act within 2 working days. Returned to requester.
          {canResubmit && (
            <Button size="sm" className="ml-4" onClick={handleResubmit}>Resubmit</Button>
          )}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardContent className="pt-6 space-y-3 text-sm">
            <div className="flex justify-between"><span className="text-neutral-500">Category</span><span>{String(req.budget_category)}</span></div>
            <div className="flex justify-between"><span className="text-neutral-500">Total</span><span className="tabular-nums font-medium">{formatCurrency(Number(req.total_estimated_amount), String(req.currency))}</span></div>
            <div className="flex justify-between"><span className="text-neutral-500">Available Balance</span><span className="tabular-nums">{formatCurrency(Number(req.available_balance), String(req.currency))}</span></div>
            <div className="flex justify-between"><span className="text-neutral-500">HOD Deadline</span><span>{formatDate(String(req.hod_action_deadline), 'dd MMM yyyy HH:mm')}</span></div>
            {req.rejection_reason ? (
              <div>
                <span className="text-neutral-500">Rejection reason:</span>
                <p className="mt-1">{String(req.rejection_reason)}</p>
              </div>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <h3 className="font-medium mb-3">Line Items</h3>
            <table className="w-full text-sm">
              <thead><tr className="border-b"><th className="py-2 text-left">Description</th><th className="py-2 text-right">Qty</th><th className="py-2 text-right">Price</th></tr></thead>
              <tbody>
                {items.map((item, i) => (
                  <tr key={i} className="border-b border-border">
                    <td className="py-2">{item.description}</td>
                    <td className="py-2 text-right tabular-nums">{item.qty}</td>
                    <td className="py-2 text-right tabular-nums">{formatCurrency(item.estimated_unit_price * item.qty, String(req.currency))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      </div>

      <Button variant="outline" className="mt-4" onClick={() => navigate('/supply-chain/requisitions')}>Back</Button>
    </div>
  )
}
