import { type ColumnDef } from '@tanstack/react-table'
import { PageHeader } from '@/components/shared/PageHeader'
import { DataTable } from '@/components/shared/DataTable'
import { useInventory } from '@/hooks/useSupplyChain'
import { useCurrency } from '@/store/currency'
import { cn } from '@/lib/utils'

type InvItem = {
  id: string
  sku: string
  name: string
  quantity_on_hand: number
  reorder_level: number
  unit_cost: number
  currency: string
  category?: string
}

export function InventoryDashboardPage() {
  const { data, isError } = useInventory()
  const { formatCurrency } = useCurrency()
  const rows = (data?.data ?? []) as InvItem[]

  const columns: ColumnDef<InvItem>[] = [
    { accessorKey: 'sku', header: 'SKU' },
    { accessorKey: 'name', header: 'Name' },
    { accessorKey: 'category', header: 'Category' },
    {
      accessorKey: 'quantity_on_hand',
      header: 'Qty on Hand',
      cell: ({ row }) => {
        const low = Number(row.original.quantity_on_hand) <= Number(row.original.reorder_level)
        return <span className={cn('tabular-nums font-medium', low && 'text-danger')}>{row.original.quantity_on_hand}</span>
      },
    },
    { accessorKey: 'reorder_level', header: 'Reorder Level' },
    { accessorKey: 'unit_cost', header: 'Unit Cost', cell: ({ row }) => <span className="tabular-nums">{formatCurrency(Number(row.original.unit_cost), row.original.currency)}</span> },
  ]

  return (
    <div>
      <PageHeader title="Inventory" description="Stock levels and reorder alerts" />
      {isError && <p className="mb-4 text-sm text-warning">Connect API for live data.</p>}
      <DataTable data={rows} columns={columns} searchKey="name" exportable />
    </div>
  )
}
