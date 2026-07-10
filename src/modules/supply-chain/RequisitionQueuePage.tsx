import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { type ColumnDef } from '@tanstack/react-table'
import { PageHeader } from '@/components/shared/PageHeader'
import { DataTable } from '@/components/shared/DataTable'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { Button } from '@/components/ui/button'
import { useRequisitions, useApproveRequisition, useRejectRequisition } from '@/hooks/useSupplyChain'
import { usePermissions } from '@/hooks/usePermissions'
import { useCurrency } from '@/store/currency'
import { formatDate } from '@/lib/utils'
import { hoursUntil } from '@/lib/workingDays'

type Requisition = {
  id: string
  requisition_number: string
  requester_name: string
  total_estimated_amount: number
  currency: string
  status: string
  hod_action_deadline: string
  budget_category: string
}

export function RequisitionQueuePage() {
  const navigate = useNavigate()
  const { isHod, isDirector } = usePermissions()
  const { formatCurrency } = useCurrency()
  const { data, isError } = useRequisitions(isHod ? { status: 'pending_hod' } : undefined)
  const approve = useApproveRequisition()
  const reject = useRejectRequisition()
  const [rejectId, setRejectId] = useState<string | null>(null)
  const [rejectReason, setRejectReason] = useState('')

  const rows = (data?.data ?? []) as Requisition[]

  const columns: ColumnDef<Requisition>[] = [
    { accessorKey: 'requisition_number', header: 'Requisition #' },
    { accessorKey: 'requester_name', header: 'Requester' },
    { accessorKey: 'budget_category', header: 'Category' },
    {
      accessorKey: 'total_estimated_amount',
      header: 'Amount',
      cell: ({ row }) => <span className="tabular-nums">{formatCurrency(Number(row.original.total_estimated_amount), row.original.currency)}</span>,
    },
    {
      accessorKey: 'hod_action_deadline',
      header: 'Deadline',
      cell: ({ row }) => {
        const h = hoursUntil(row.original.hod_action_deadline)
        if (h < 0) return <StatusBadge value="expired" />
        if (h < 6) return <span className="text-danger text-sm font-medium">{Math.ceil(h)}h left</span>
        return <span className="text-sm">{formatDate(row.original.hod_action_deadline, 'dd MMM HH:mm')}</span>
      },
    },
    { accessorKey: 'status', header: 'Status', cell: ({ row }) => <StatusBadge value={row.original.status} /> },
    ...(isHod || isDirector
      ? [{
          id: 'actions',
          header: 'Actions',
          cell: ({ row }: { row: { original: Requisition } }) =>
            row.original.status === 'pending_hod' ? (
              <div className="flex gap-1" onClick={(e) => e.stopPropagation()}>
                <Button size="sm" disabled={approve.isPending} onClick={() => approve.mutate(row.original.id)}>Approve</Button>
                <Button size="sm" variant="outline" onClick={() => setRejectId(row.original.id)}>Reject</Button>
              </div>
            ) : null,
        }]
      : []),
  ]

  return (
    <div>
      <PageHeader
        title="Requisitions"
        description="HOD approval queue — 2 working day deadline, no escalation"
        action={{ label: '+ New Requisition', onClick: () => navigate('/supply-chain/requisitions/new') }}
      />
      {isError && (
        <div className="neu-alert-warning mb-4">
          API unavailable — start backend with database to load live data.
        </div>
      )}
      <DataTable data={rows} columns={columns} searchKey="requisition_number" onRowClick={(row) => navigate(`/supply-chain/requisitions/${row.id}`)} />
      {rejectId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4">
          <div className="w-full max-w-md rounded-lg bg-surface p-6 shadow-lg">
            <h3 className="font-semibold mb-2">Reject Requisition</h3>
            <p className="text-sm text-neutral-500 mb-4">Reason is required. There is no escalation path.</p>
            <textarea
              className="neu-inset-sm w-full rounded-xl border-0 p-3 text-sm"
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Rejection reason..."
            />
            <div className="mt-4 flex gap-2 justify-end">
              <Button variant="outline" onClick={() => { setRejectId(null); setRejectReason('') }}>Cancel</Button>
              <Button
                variant="danger"
                disabled={!rejectReason.trim() || reject.isPending}
                onClick={() => {
                  reject.mutate({ id: rejectId, reason: rejectReason }, {
                    onSuccess: () => { setRejectId(null); setRejectReason('') },
                  })
                }}
              >
                Reject
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
