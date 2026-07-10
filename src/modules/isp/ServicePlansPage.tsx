import { useState } from 'react'
import { type ColumnDef } from '@tanstack/react-table'
import { PageHeader } from '@/components/shared/PageHeader'
import { DataTable } from '@/components/shared/DataTable'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { mockServicePlans } from '@/lib/mock-data'
import { useCurrency } from '@/store/currency'
import { usePermissions } from '@/hooks/usePermissions'
import type { ServicePlan } from '@/types'

export function ServicePlansPage() {
  const { formatCurrency } = useCurrency()
  const { canEditServicePlans } = usePermissions()
  const [plans] = useState(mockServicePlans)

  const columns: ColumnDef<ServicePlan>[] = [
    { accessorKey: 'name', header: 'Plan Name' },
    { accessorKey: 'bandwidth', header: 'Bandwidth' },
    { accessorKey: 'price', header: 'Price', cell: ({ row }) => <span className="tabular-nums">{formatCurrency(row.original.price, row.original.currency)}</span> },
    { accessorKey: 'currency', header: 'Currency' },
    { accessorKey: 'isActive', header: 'Status', cell: ({ row }) => <StatusBadge value={row.original.isActive ? 'active' : 'inactive'} /> },
  ]

  return (
    <div>
      <PageHeader
        title="Service Plans"
        description="ISP service plan configuration"
        action={canEditServicePlans ? { label: '+ New Plan', onClick: () => {} } : undefined}
      />
      <DataTable data={plans} columns={columns} searchKey="name" exportable />
    </div>
  )
}
