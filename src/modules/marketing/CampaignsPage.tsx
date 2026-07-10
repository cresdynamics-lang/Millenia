import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { PageHeader } from '@/components/shared/PageHeader'
import { DataTable } from '@/components/shared/DataTable'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { type ColumnDef } from '@tanstack/react-table'
import { api } from '@/lib/api'
import { useCurrency } from '@/store/currency'

export function CampaignsPage() {
  const navigate = useNavigate()
  const { formatCurrency } = useCurrency()
  const { data, isError } = useQuery({ queryKey: ['campaigns'], queryFn: () => api.getCampaigns() })
  const campaigns = (data?.data ?? []) as Record<string, unknown>[]

  const columns: ColumnDef<Record<string, unknown>>[] = [
    { accessorKey: 'name', header: 'Campaign' },
    { accessorKey: 'business_unit_name', header: 'Business Unit' },
    { accessorKey: 'channel', header: 'Channel', cell: ({ row }) => <span className="capitalize">{String(row.original.channel).replace('_', ' ')}</span> },
    { accessorKey: 'status', header: 'Status', cell: ({ row }) => <StatusBadge value={String(row.original.status)} /> },
    { accessorKey: 'budget_amount', header: 'Budget', cell: ({ row }) => formatCurrency(Number(row.original.budget_amount ?? 0), String(row.original.budget_currency ?? 'KES')) },
    { accessorKey: 'actual_spend', header: 'Spend', cell: ({ row }) => formatCurrency(Number(row.original.actual_spend ?? 0), String(row.original.actual_spend_currency ?? 'KES')) },
  ]

  return (
    <div>
      <PageHeader title="Campaigns" description="Track campaigns, spend, and attributed leads" />
      {isError && <p className="mb-4 text-sm text-warning">Connect API for live data.</p>}
      <DataTable data={campaigns} columns={columns} searchKey="name" onRowClick={(row) => navigate(`/marketing/campaigns/${row.id}`)} />
    </div>
  )
}
