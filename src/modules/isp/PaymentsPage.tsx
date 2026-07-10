import { useState } from 'react'
import { type ColumnDef } from '@tanstack/react-table'
import { PageHeader } from '@/components/shared/PageHeader'
import { DataTable } from '@/components/shared/DataTable'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { Button } from '@/components/ui/button'
import { Select } from '@/components/ui/select'
import { usePaymentsSocket } from '@/hooks/usePaymentsSocket'
import { getClientName, mockISPClients } from '@/lib/mock-data'
import { useCurrency } from '@/store/currency'
import { formatDate } from '@/lib/utils'
import type { MpesaPayment } from '@/types'

export function PaymentsPage() {
  const { payments, matchToClient } = usePaymentsSocket()
  const { formatCurrency } = useCurrency()
  const [matchingId, setMatchingId] = useState<string | null>(null)
  const [selectedClient, setSelectedClient] = useState('')

  const columns: ColumnDef<MpesaPayment>[] = [
    { accessorKey: 'transactionRef', header: 'Transaction Ref' },
    { accessorKey: 'clientId', header: 'Client', cell: ({ row }) => row.original.clientId ? getClientName(row.original.clientId) : <span className="text-warning">Unmatched</span> },
    { accessorKey: 'amount', header: 'Amount', cell: ({ row }) => <span className="tabular-nums">{formatCurrency(row.original.amount, row.original.currency)}</span> },
    { accessorKey: 'mpesaCode', header: 'M-Pesa Code', cell: ({ row }) => <span className="font-mono text-xs">{row.original.mpesaCode}</span> },
    { accessorKey: 'status', header: 'Status', cell: ({ row }) => <StatusBadge value={row.original.status} /> },
    { accessorKey: 'timestamp', header: 'Timestamp', cell: ({ row }) => formatDate(row.original.timestamp, 'dd MMM yyyy HH:mm') },
    {
      id: 'actions',
      header: 'Actions',
      cell: ({ row }) => !row.original.clientId && row.original.status === 'pending' ? (
        matchingId === row.original.id ? (
          <div className="flex items-center gap-2">
            <Select value={selectedClient} onChange={(e) => setSelectedClient(e.target.value)}>
              <option value="">Select client...</option>
              {mockISPClients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
            <Button size="sm" disabled={!selectedClient} onClick={() => { matchToClient(row.original.id, selectedClient); setMatchingId(null) }}>
              Match
            </Button>
          </div>
        ) : (
          <Button size="sm" variant="outline" onClick={() => setMatchingId(row.original.id)}>Match to Client</Button>
        )
      ) : null,
    },
  ]

  return (
    <div>
      <PageHeader title="M-Pesa Payments" description="Real-time payment tracking via Daraja STK push webhooks" />
      <div className="neu-alert-success mb-4">
        Live — new payments appear automatically via WebSocket
      </div>
      <DataTable data={payments} columns={columns} searchKey="mpesaCode" exportable />
    </div>
  )
}
