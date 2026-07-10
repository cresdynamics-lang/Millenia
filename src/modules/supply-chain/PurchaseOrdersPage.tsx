import { type ColumnDef } from '@tanstack/react-table'
import { PageHeader } from '@/components/shared/PageHeader'
import { DataTable } from '@/components/shared/DataTable'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { usePurchaseOrders } from '@/hooks/useSupplyChain'
import { useCurrency } from '@/store/currency'
import { formatDate } from '@/lib/utils'

type PO = {
  id: string
  po_number: string
  supplier_name: string
  total_amount: number
  currency: string
  status: string
  expected_delivery_date?: string
  requisition_number: string
}

export function PurchaseOrdersPage() {
  const { data, isError } = usePurchaseOrders()
  const { formatCurrency } = useCurrency()
  const rows = (data?.data ?? []) as PO[]

  const columns: ColumnDef<PO>[] = [
    { accessorKey: 'po_number', header: 'PO #' },
    { accessorKey: 'supplier_name', header: 'Supplier' },
    { accessorKey: 'requisition_number', header: 'Requisition' },
    { accessorKey: 'total_amount', header: 'Amount', cell: ({ row }) => <span className="tabular-nums">{formatCurrency(Number(row.original.total_amount), row.original.currency)}</span> },
    { accessorKey: 'status', header: 'Status', cell: ({ row }) => <StatusBadge value={row.original.status} /> },
    { accessorKey: 'expected_delivery_date', header: 'Expected', cell: ({ row }) => row.original.expected_delivery_date ? formatDate(row.original.expected_delivery_date) : '—' },
  ]

  return (
    <div>
      <PageHeader title="Purchase Orders" description="Generated from approved requisitions — budget decremented at PO creation" />
      {isError && <p className="mb-4 text-sm text-warning">Connect API for live data.</p>}
      <DataTable data={rows} columns={columns} searchKey="po_number" exportable />
    </div>
  )
}
