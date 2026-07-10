import { PageHeader } from '@/components/shared/PageHeader'
import { AgingTable } from '@/components/shared/AgingTable'
import { mockAgingAR, mockAgingAP } from '@/lib/mock-data'

export function APARPage() {
  return (
    <div>
      <PageHeader title="Accounts Payable / Receivable" description="Aging analysis for AP and AR" />
      <div className="space-y-6">
        <AgingTable records={mockAgingAR} title="Accounts Receivable" />
        <AgingTable records={mockAgingAP} title="Accounts Payable" />
      </div>
    </div>
  )
}
