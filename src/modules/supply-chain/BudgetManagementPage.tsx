import { type ColumnDef } from '@tanstack/react-table'
import { PageHeader } from '@/components/shared/PageHeader'
import { DataTable } from '@/components/shared/DataTable'
import { Badge } from '@/components/ui/badge'
import { useBudgetHolders } from '@/hooks/useSupplyChain'
import { useCurrency } from '@/store/currency'
import { usePermissions } from '@/hooks/usePermissions'

type Budget = {
  id: string
  department_name: string
  budget_category: string
  budgeted_amount: number
  available_balance: number
  currency: string
  fiscal_period: string
  pending_director_approval: boolean
}

export function BudgetManagementPage() {
  const { data, isError } = useBudgetHolders()
  const { formatCurrency } = useCurrency()
  const { isDirector } = usePermissions()
  const rows = (data?.data ?? []) as Budget[]

  const columns: ColumnDef<Budget>[] = [
    { accessorKey: 'department_name', header: 'Department' },
    { accessorKey: 'budget_category', header: 'Category' },
    { accessorKey: 'fiscal_period', header: 'Period' },
    { accessorKey: 'budgeted_amount', header: 'Budgeted', cell: ({ row }) => <span className="tabular-nums">{formatCurrency(Number(row.original.budgeted_amount), row.original.currency)}</span> },
    { accessorKey: 'available_balance', header: 'Available', cell: ({ row }) => <span className="tabular-nums">{formatCurrency(Number(row.original.available_balance), row.original.currency)}</span> },
    {
      id: 'approval',
      header: 'Status',
      cell: ({ row }) => row.original.pending_director_approval
        ? <Badge variant="warning">Pending Director Approval</Badge>
        : <Badge variant="success">Active</Badge>,
    },
  ]

  return (
    <div>
      <PageHeader title="Budget Management" description="Finance proposes changes — Director approves" />
      {isError && <p className="mb-4 text-sm text-warning">Connect API for live data.</p>}
      {isDirector && (
        <div className="neu-alert-info mb-4">
          Director: review any budgets with pending approval banner below.
        </div>
      )}
      <DataTable data={rows} columns={columns} searchKey="budget_category" exportable />
    </div>
  )
}
