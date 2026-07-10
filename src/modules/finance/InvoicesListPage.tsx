import { useNavigate } from 'react-router-dom'
import { type ColumnDef } from '@tanstack/react-table'
import { PageHeader } from '@/components/shared/PageHeader'
import { DataTable } from '@/components/shared/DataTable'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { mockInvoices, getCustomerName } from '@/lib/mock-data'
import { useCurrency } from '@/store/currency'
import { formatDate } from '@/lib/utils'
import { BUSINESS_UNIT_LABELS, type Invoice } from '@/types'

export function InvoicesListPage() {
  const navigate = useNavigate()
  const { formatCurrency } = useCurrency()

  const columns: ColumnDef<Invoice>[] = [
    { accessorKey: 'invoiceNumber', header: 'Invoice #' },
    { accessorKey: 'customerId', header: 'Customer', cell: ({ row }) => getCustomerName(row.original.customerId) },
    { accessorKey: 'businessUnit', header: 'Business Unit', cell: ({ row }) => BUSINESS_UNIT_LABELS[row.original.businessUnit] },
    { accessorKey: 'total', header: 'Amount', cell: ({ row }) => <span className="tabular-nums">{formatCurrency(row.original.total, row.original.currency)}</span> },
    { accessorKey: 'currency', header: 'Currency' },
    { accessorKey: 'status', header: 'Status', cell: ({ row }) => <StatusBadge value={row.original.status} /> },
    { accessorKey: 'dueDate', header: 'Due Date', cell: ({ row }) => formatDate(row.original.dueDate) },
  ]

  return (
    <div>
      <PageHeader title="Invoices" description="Multicurrency invoice management" action={{ label: '+ New Invoice', onClick: () => navigate('/finance/invoices/new') }} />
      <DataTable data={mockInvoices} columns={columns} searchKey="invoiceNumber" onRowClick={(row) => navigate(`/finance/invoices/${row.id}`)} exportable />
    </div>
  )
}
