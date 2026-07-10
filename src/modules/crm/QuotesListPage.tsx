import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { type ColumnDef } from '@tanstack/react-table'
import { PageHeader } from '@/components/shared/PageHeader'
import { DataTable } from '@/components/shared/DataTable'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { mockQuotes, getCustomerName } from '@/lib/mock-data'
import { useCurrency } from '@/store/currency'
import { formatDate } from '@/lib/utils'
import { BUSINESS_UNIT_LABELS, type Quote } from '@/types'

export function QuotesListPage() {
  const navigate = useNavigate()
  const { formatCurrency } = useCurrency()

  const columns: ColumnDef<Quote>[] = useMemo(() => [
    { accessorKey: 'quoteNumber', header: 'Quote #' },
    { accessorKey: 'customerId', header: 'Customer', cell: ({ row }) => getCustomerName(row.original.customerId) },
    { accessorKey: 'businessUnit', header: 'Business Unit', cell: ({ row }) => BUSINESS_UNIT_LABELS[row.original.businessUnit] },
    { accessorKey: 'total', header: 'Amount', cell: ({ row }) => <span className="tabular-nums">{formatCurrency(row.original.total, row.original.currency)}</span> },
    { accessorKey: 'currency', header: 'Currency' },
    { accessorKey: 'status', header: 'Status', cell: ({ row }) => <StatusBadge value={row.original.status} /> },
    { accessorKey: 'createdAt', header: 'Created', cell: ({ row }) => formatDate(row.original.createdAt) },
  ], [formatCurrency])

  return (
    <div>
      <PageHeader title="Quotes" description="Create and manage customer quotes" action={{ label: '+ New Quote', onClick: () => navigate('/crm/quotes/new') }} />
      <DataTable data={mockQuotes} columns={columns} searchKey="quoteNumber" onRowClick={(row) => navigate(`/crm/quotes/${row.id}`)} exportable />
    </div>
  )
}
