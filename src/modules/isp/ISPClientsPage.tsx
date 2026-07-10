import { useNavigate } from 'react-router-dom'
import { type ColumnDef } from '@tanstack/react-table'
import { PageHeader } from '@/components/shared/PageHeader'
import { DataTable } from '@/components/shared/DataTable'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { mockISPClients, getPlanName } from '@/lib/mock-data'
import { useCurrency } from '@/store/currency'
import { formatDate } from '@/lib/utils'
import type { ISPClient } from '@/types'

export function ISPClientsPage() {
  const navigate = useNavigate()
  const { formatCurrency } = useCurrency()

  const columns: ColumnDef<ISPClient>[] = [
    { accessorKey: 'name', header: 'Client Name' },
    { accessorKey: 'servicePlanId', header: 'Service Plan', cell: ({ row }) => getPlanName(row.original.servicePlanId) },
    { accessorKey: 'monthlyFee', header: 'Monthly Fee', cell: ({ row }) => <span className="tabular-nums">{formatCurrency(row.original.monthlyFee, row.original.currency)}</span> },
    { accessorKey: 'status', header: 'Status', cell: ({ row }) => <StatusBadge value={row.original.status} /> },
    { accessorKey: 'nextBillingDate', header: 'Next Billing', cell: ({ row }) => formatDate(row.original.nextBillingDate) },
    { accessorKey: 'lastPaymentAt', header: 'Last Payment', cell: ({ row }) => row.original.lastPaymentAt ? formatDate(row.original.lastPaymentAt) : '—' },
  ]

  return (
    <div>
      <PageHeader title="ISP Clients" description="Ebeneza Fiber client management" action={{ label: '+ New Client', onClick: () => {} }} />
      <DataTable data={mockISPClients} columns={columns} searchKey="name" onRowClick={(row) => navigate(`/isp/clients/${row.id}`)} exportable />
    </div>
  )
}
