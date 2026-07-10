import { useNavigate } from 'react-router-dom'
import { type ColumnDef } from '@tanstack/react-table'
import { PageHeader } from '@/components/shared/PageHeader'
import { DataTable } from '@/components/shared/DataTable'
import { mockCustomers, getAgentName } from '@/lib/mock-data'
import { useCurrency } from '@/store/currency'
import { formatDate } from '@/lib/utils'
import { BUSINESS_UNIT_LABELS, type Customer } from '@/types'
import { Badge } from '@/components/ui/badge'

export function CustomersListPage() {
  const navigate = useNavigate()
  const { formatCurrency } = useCurrency()

  const columns: ColumnDef<Customer>[] = [
    { accessorKey: 'name', header: 'Name' },
    { accessorKey: 'businessUnits', header: 'Business Units', cell: ({ row }) => (
      <div className="flex flex-wrap gap-1">
        {row.original.businessUnits.map((bu) => <Badge key={bu} variant="primary" className="text-[10px]">{BUSINESS_UNIT_LABELS[bu]}</Badge>)}
      </div>
    )},
    { accessorKey: 'totalValue', header: 'Total Value', cell: ({ row }) => <span className="tabular-nums">{formatCurrency(row.original.totalValue, 'KES')}</span> },
    { accessorKey: 'lastInteractionAt', header: 'Last Interaction', cell: ({ row }) => row.original.lastInteractionAt ? formatDate(row.original.lastInteractionAt) : '—' },
    { accessorKey: 'accountOwnerId', header: 'Account Owner', cell: ({ row }) => getAgentName(row.original.accountOwnerId) },
  ]

  return (
    <div>
      <PageHeader title="Customers" description="Customer database across all business units" />
      <DataTable data={mockCustomers} columns={columns} searchKey="name" onRowClick={(row) => navigate(`/crm/customers/${row.id}`)} exportable />
    </div>
  )
}
