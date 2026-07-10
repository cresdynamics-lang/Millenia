import { useNavigate } from 'react-router-dom'
import { type ColumnDef } from '@tanstack/react-table'
import { PageHeader } from '@/components/shared/PageHeader'
import { DataTable } from '@/components/shared/DataTable'
import { StatusBadge, SLABadge } from '@/components/shared/StatusBadge'
import { mockTickets, getAgentName } from '@/lib/mock-data'
import type { Ticket } from '@/types'

export function TicketsListPage() {
  const navigate = useNavigate()

  const columns: ColumnDef<Ticket>[] = [
    { accessorKey: 'ticketNumber', header: 'Ticket #' },
    { accessorKey: 'subject', header: 'Subject' },
    { accessorKey: 'requesterName', header: 'Requester' },
    { accessorKey: 'priority', header: 'Priority', cell: ({ row }) => <StatusBadge value={row.original.priority} /> },
    { accessorKey: 'status', header: 'Status', cell: ({ row }) => <StatusBadge value={row.original.status} /> },
    { accessorKey: 'slaDeadline', header: 'SLA', cell: ({ row }) => <SLABadge deadline={row.original.slaDeadline} /> },
    { accessorKey: 'assignedAgentId', header: 'Assigned', cell: ({ row }) => getAgentName(row.original.assignedAgentId) },
  ]

  return (
    <div>
      <PageHeader title="Tickets" description="Help desk ticket management with SLA tracking" action={{ label: '+ New Ticket', onClick: () => {} }} />
      <DataTable data={mockTickets} columns={columns} searchKey="subject" onRowClick={(row) => navigate(`/helpdesk/tickets/${row.id}`)} exportable />
    </div>
  )
}
