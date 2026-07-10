import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { type ColumnDef } from '@tanstack/react-table'
import { PageHeader } from '@/components/shared/PageHeader'
import { DataTable } from '@/components/shared/DataTable'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { LeadScoreBadge } from '@/components/shared/LeadScoreBadge'
import { Select } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { mockLeads, getAgentName } from '@/lib/mock-data'
import { formatDate } from '@/lib/utils'
import { BUSINESS_UNIT_LABELS, type Lead } from '@/types'
import { NewLeadDialog } from '@/modules/crm/NewLeadDialog'

export function LeadsListPage() {
  const navigate = useNavigate()
  const [buFilter, setBuFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [showNewLead, setShowNewLead] = useState(false)

  const filtered = useMemo(() => {
    return mockLeads.filter((l) => {
      if (buFilter && l.businessUnit !== buFilter) return false
      if (statusFilter && l.status !== statusFilter) return false
      return true
    })
  }, [buFilter, statusFilter])

  const columns: ColumnDef<Lead>[] = [
    { accessorKey: 'name', header: 'Lead Name' },
    { accessorKey: 'company', header: 'Company' },
    { accessorKey: 'source', header: 'Source', cell: ({ row }) => <span className="capitalize">{row.original.source.replace('_', ' ')}</span> },
    { accessorKey: 'businessUnit', header: 'Business Unit', cell: ({ row }) => <Badge variant="primary">{BUSINESS_UNIT_LABELS[row.original.businessUnit]}</Badge> },
    { accessorKey: 'status', header: 'Status', cell: ({ row }) => <StatusBadge value={row.original.status} /> },
    { accessorKey: 'assignedAgentId', header: 'Assigned Agent', cell: ({ row }) => getAgentName(row.original.assignedAgentId) },
    { accessorKey: 'score', header: 'Score', cell: ({ row }) => <LeadScoreBadge score={row.original.score} /> },
    { accessorKey: 'createdAt', header: 'Created', cell: ({ row }) => formatDate(row.original.createdAt) },
  ]

  return (
    <div>
      <PageHeader
        title="Leads"
        description="Manage and track sales leads across all business units"
        action={{ label: '+ New Lead', onClick: () => setShowNewLead(true) }}
      >
        <div className="flex flex-wrap gap-3">
          <Select value={buFilter} onChange={(e) => setBuFilter(e.target.value)} label="Business Unit">
            <option value="">All Units</option>
            {Object.entries(BUSINESS_UNIT_LABELS).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </Select>
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} label="Status">
            <option value="">All Statuses</option>
            {['new', 'contacted', 'qualified', 'converted', 'lost'].map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </Select>
        </div>
      </PageHeader>
      <DataTable data={filtered} columns={columns} searchKey="name" onRowClick={(row) => navigate(`/crm/leads/${row.id}`)} exportable />
      <NewLeadDialog open={showNewLead} onClose={() => setShowNewLead(false)} />
    </div>
  )
}
