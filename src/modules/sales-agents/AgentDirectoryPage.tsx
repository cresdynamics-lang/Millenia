import { type ColumnDef } from '@tanstack/react-table'
import { PageHeader } from '@/components/shared/PageHeader'
import { DataTable } from '@/components/shared/DataTable'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { Button } from '@/components/ui/button'
import { useAgents } from '@/hooks/useSalesAgents'
import { Link } from 'react-router-dom'

export function AgentDirectoryPage() {
  const { data, isError } = useAgents()
  const agents = (data?.data ?? []) as Record<string, unknown>[]

  const columns: ColumnDef<Record<string, unknown>>[] = [
    { accessorKey: 'name', header: 'Name' },
    { accessorKey: 'email', header: 'Email' },
    { accessorKey: 'agent_type', header: 'Type', cell: ({ row }) => String(row.original.agent_type ?? '').replace('_', ' ') },
    { accessorKey: 'territory', header: 'Territory', cell: ({ row }) => String(row.original.territory ?? '—') },
    { accessorKey: 'status', header: 'Status', cell: ({ row }) => <StatusBadge value={String(row.original.status ?? 'active')} /> },
    { accessorKey: 'leads_assigned', header: 'Leads' },
  ]

  return (
    <div>
      <PageHeader title="Sales Agent Directory" description="Agent roster, territories, and onboarding status">
        <Link to="/sales-agents/structures">
          <Button size="sm">Commission Structures</Button>
        </Link>
      </PageHeader>
      {isError && <p className="mb-4 text-sm text-warning">Connect API for live data.</p>}
      <DataTable data={agents} columns={columns} searchKey="name" exportable />
    </div>
  )
}
