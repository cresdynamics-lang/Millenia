import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { PageHeader } from '@/components/shared/PageHeader'
import { DataTable } from '@/components/shared/DataTable'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { type ColumnDef } from '@tanstack/react-table'
import { api } from '@/lib/api'

export function EmployeeDirectoryPage() {
  const navigate = useNavigate()
  const { data, isError } = useQuery({ queryKey: ['hr-employees'], queryFn: () => api.getHrEmployees() })
  const employees = (data?.data ?? []) as Record<string, unknown>[]

  const columns: ColumnDef<Record<string, unknown>>[] = [
    { accessorKey: 'employee_number', header: 'Emp #' },
    { id: 'name', header: 'Name', cell: ({ row }) => `${row.original.first_name} ${row.original.last_name}` },
    { accessorKey: 'department_name', header: 'Department' },
    { accessorKey: 'job_title', header: 'Job Title' },
    { accessorKey: 'manager_name', header: 'Manager' },
    { accessorKey: 'employment_status', header: 'Status', cell: ({ row }) => <StatusBadge value={String(row.original.employment_status)} /> },
  ]

  return (
    <div>
      <PageHeader title="Employee Directory" description="Native HR records — source of truth, no FaidiHR sync" />
      {isError && <p className="mb-4 text-sm text-warning">Connect API for live data.</p>}
      <DataTable data={employees} columns={columns} searchKey="first_name" onRowClick={(row) => navigate(`/hr/employees/${row.id}`)} />
    </div>
  )
}
