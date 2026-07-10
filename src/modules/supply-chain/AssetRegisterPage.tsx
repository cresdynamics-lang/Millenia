import { type ColumnDef } from '@tanstack/react-table'
import { PageHeader } from '@/components/shared/PageHeader'
import { DataTable } from '@/components/shared/DataTable'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { useAssets } from '@/hooks/useSupplyChain'
import { useCurrency } from '@/store/currency'

type Asset = {
  id: string
  asset_tag: string
  name: string
  status: string
  holder_name?: string
  purchase_value?: number
  currency?: string
  category?: string
}

export function AssetRegisterPage() {
  const { data, isError } = useAssets()
  const { formatCurrency } = useCurrency()
  const rows = (data?.data ?? []) as Asset[]

  const columns: ColumnDef<Asset>[] = [
    { accessorKey: 'asset_tag', header: 'Asset Tag' },
    { accessorKey: 'name', header: 'Name' },
    { accessorKey: 'category', header: 'Category' },
    { accessorKey: 'status', header: 'Status', cell: ({ row }) => <StatusBadge value={row.original.status} /> },
    { accessorKey: 'holder_name', header: 'Current Holder', cell: ({ row }) => row.original.holder_name ?? '—' },
    { accessorKey: 'purchase_value', header: 'Value', cell: ({ row }) => row.original.purchase_value ? formatCurrency(Number(row.original.purchase_value), row.original.currency ?? 'KES') : '—' },
  ]

  return (
    <div>
      <PageHeader title="Asset Register" description="Acceptance-based transfers — no RFID/QR" />
      {isError && <p className="mb-4 text-sm text-warning">Connect API for live data.</p>}
      <DataTable data={rows} columns={columns} searchKey="asset_tag" exportable />
    </div>
  )
}
