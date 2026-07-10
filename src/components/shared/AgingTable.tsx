import type { AgingRecord } from '@/types'
import { useCurrency } from '@/store/currency'

interface AgingTableProps {
  records: AgingRecord[]
  title: string
  onRowClick?: (record: AgingRecord) => void
}

export function AgingTable({ records, title, onRowClick }: AgingTableProps) {
  const { formatCurrency } = useCurrency()
  const fmt = (n: number) => formatCurrency(n, 'KES')

  return (
    <div className="neu-table-wrap">
      <div className="px-4 py-3">
        <h3 className="text-sm font-semibold text-neutral-700">{title}</h3>
      </div>
      <table className="w-full text-sm">
        <thead>
          <tr>
            <th className="px-4 py-2 text-left text-xs font-semibold text-neutral-500">Name</th>
            <th className="px-4 py-2 text-right text-xs font-semibold text-neutral-500">Current</th>
            <th className="px-4 py-2 text-right text-xs font-semibold text-neutral-500">1-30</th>
            <th className="px-4 py-2 text-right text-xs font-semibold text-neutral-500">31-60</th>
            <th className="px-4 py-2 text-right text-xs font-semibold text-neutral-500">61-90</th>
            <th className="px-4 py-2 text-right text-xs font-semibold text-neutral-500">90+</th>
            <th className="px-4 py-2 text-right text-xs font-semibold text-neutral-500">Total</th>
          </tr>
        </thead>
        <tbody>
          {records.map((r) => (
            <tr key={r.id} className="cursor-pointer" onClick={() => onRowClick?.(r)}>
              <td className="px-4 py-3 font-medium">{r.name}</td>
              <td className="px-4 py-3 text-right tabular-nums">{fmt(r.current)}</td>
              <td className="px-4 py-3 text-right tabular-nums">{fmt(r.days30)}</td>
              <td className="px-4 py-3 text-right tabular-nums">{fmt(r.days60)}</td>
              <td className="px-4 py-3 text-right tabular-nums">{fmt(r.days90)}</td>
              <td className="px-4 py-3 text-right tabular-nums">{fmt(r.days90Plus)}</td>
              <td className="px-4 py-3 text-right font-semibold tabular-nums">{fmt(r.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
