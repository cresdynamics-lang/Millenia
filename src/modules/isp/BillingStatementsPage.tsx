import { useNavigate } from 'react-router-dom'
import { type ColumnDef } from '@tanstack/react-table'
import { PageHeader } from '@/components/shared/PageHeader'
import { DataTable } from '@/components/shared/DataTable'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { Button } from '@/components/ui/button'
import { mockBillingStatements, getClientName } from '@/lib/mock-data'
import { useCurrency } from '@/store/currency'
import { usePermissions } from '@/hooks/usePermissions'
import { formatDate } from '@/lib/utils'
import type { BillingStatement } from '@/types'

export function BillingStatementsPage() {
  const navigate = useNavigate()
  const { formatCurrency } = useCurrency()
  const { canBulkGenerateBilling } = usePermissions()

  const columns: ColumnDef<BillingStatement>[] = [
    { accessorKey: 'clientId', header: 'Client', cell: ({ row }) => getClientName(row.original.clientId) },
    { accessorKey: 'periodStart', header: 'Period', cell: ({ row }) => `${formatDate(row.original.periodStart)} — ${formatDate(row.original.periodEnd)}` },
    { accessorKey: 'amount', header: 'Amount', cell: ({ row }) => <span className="tabular-nums">{formatCurrency(row.original.amount, row.original.currency)}</span> },
    { accessorKey: 'status', header: 'Status', cell: ({ row }) => <StatusBadge value={row.original.status} /> },
    { accessorKey: 'dueDate', header: 'Due Date', cell: ({ row }) => formatDate(row.original.dueDate) },
  ]

  return (
    <div>
      <PageHeader title="Billing Statements" description="Monthly ISP billing statements">
        {canBulkGenerateBilling && (
          <Button>Generate This Month's Statements</Button>
        )}
      </PageHeader>
      <DataTable data={mockBillingStatements} columns={columns} onRowClick={(row) => navigate(`/isp/billing/${row.id}`)} exportable />
    </div>
  )
}
