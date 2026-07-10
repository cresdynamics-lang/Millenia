import { useState } from 'react'
import { type ColumnDef } from '@tanstack/react-table'
import { PageHeader } from '@/components/shared/PageHeader'
import { DataTable } from '@/components/shared/DataTable'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent } from '@/components/ui/card'
import { mockJournalEntries } from '@/lib/mock-data'
import { useCurrency } from '@/store/currency'
import { formatDate } from '@/lib/utils'
import type { JournalEntry, JournalLine } from '@/types'

export function GLPage() {
  const { formatCurrency } = useCurrency()
  const [showForm, setShowForm] = useState(false)
  const [lines, setLines] = useState<JournalLine[]>([
    { id: 'jl-new-1', accountCode: '', accountName: '', debit: 0, credit: 0 },
    { id: 'jl-new-2', accountCode: '', accountName: '', debit: 0, credit: 0 },
  ])

  const totalDebit = lines.reduce((s, l) => s + l.debit, 0)
  const totalCredit = lines.reduce((s, l) => s + l.credit, 0)
  const isBalanced = totalDebit > 0 && totalDebit === totalCredit

  const columns: ColumnDef<JournalEntry>[] = [
    { accessorKey: 'date', header: 'Date', cell: ({ row }) => formatDate(row.original.date) },
    { accessorKey: 'reference', header: 'Reference' },
    { accessorKey: 'description', header: 'Description' },
    { accessorKey: 'totalDebit', header: 'Debit', cell: ({ row }) => <span className="tabular-nums">{formatCurrency(row.original.totalDebit, 'KES')}</span> },
    { accessorKey: 'totalCredit', header: 'Credit', cell: ({ row }) => <span className="tabular-nums">{formatCurrency(row.original.totalCredit, 'KES')}</span> },
    { accessorKey: 'status', header: 'Status', cell: ({ row }) => <StatusBadge value={row.original.status} /> },
  ]

  return (
    <div>
      <PageHeader title="General Ledger" description="Journal entries and account transactions" action={{ label: '+ New Journal Entry', onClick: () => setShowForm(!showForm) }} />

      {showForm && (
        <Card className="mb-6">
          <CardContent className="space-y-4 pt-6">
            <div className="grid gap-3 sm:grid-cols-2">
              <Input type="date" placeholder="Date" />
              <Input placeholder="Reference" />
            </div>
            <Input placeholder="Description" />
            {lines.map((line, idx) => (
              <div key={line.id} className="grid gap-2 sm:grid-cols-5">
                <Input placeholder="Account Code" value={line.accountCode} onChange={(e) => {
                  const updated = [...lines]; updated[idx] = { ...line, accountCode: e.target.value }; setLines(updated)
                }} />
                <Input placeholder="Account Name" value={line.accountName} onChange={(e) => {
                  const updated = [...lines]; updated[idx] = { ...line, accountName: e.target.value }; setLines(updated)
                }} />
                <Input type="number" placeholder="Debit" className="text-right tabular-nums" value={line.debit || ''} onChange={(e) => {
                  const updated = [...lines]; updated[idx] = { ...line, debit: Number(e.target.value) }; setLines(updated)
                }} />
                <Input type="number" placeholder="Credit" className="text-right tabular-nums" value={line.credit || ''} onChange={(e) => {
                  const updated = [...lines]; updated[idx] = { ...line, credit: Number(e.target.value) }; setLines(updated)
                }} />
              </div>
            ))}
            <Button variant="outline" size="sm" onClick={() => setLines([...lines, { id: `jl-${Date.now()}`, accountCode: '', accountName: '', debit: 0, credit: 0 }])}>
              Add Line
            </Button>
            <div className="flex items-center justify-between border-t border-border pt-4">
              <div className="text-sm tabular-nums">
                <span>Debit: {formatCurrency(totalDebit, 'KES')}</span>
                <span className="mx-3">|</span>
                <span>Credit: {formatCurrency(totalCredit, 'KES')}</span>
                {!isBalanced && totalDebit + totalCredit > 0 && <span className="ml-3 text-danger">Unbalanced</span>}
              </div>
              <Button disabled={!isBalanced}>Post Entry</Button>
            </div>
          </CardContent>
        </Card>
      )}

      <DataTable data={mockJournalEntries} columns={columns} searchKey="reference" exportable />
    </div>
  )
}
