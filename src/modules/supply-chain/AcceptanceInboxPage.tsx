import { PageHeader } from '@/components/shared/PageHeader'
import { PendingAcceptanceInbox, type PendingAcceptanceItem } from '@/components/shared/PendingAcceptanceInbox'
import { usePendingTransfers, useAcceptTransfer, useDisputeTransfer } from '@/hooks/useSupplyChain'
import { usePendingTaskHandoffs, useAcceptTaskHandoff } from '@/hooks/useProjects'

export function AcceptanceInboxPage() {
  const { data: transferData, isLoading: loadingTransfers, isError: errTransfers } = usePendingTransfers()
  const { data: handoffData, isLoading: loadingHandoffs, isError: errHandoffs } = usePendingTaskHandoffs()
  const acceptTransfer = useAcceptTransfer()
  const disputeTransfer = useDisputeTransfer()
  const acceptHandoff = useAcceptTaskHandoff()

  const assetItems: PendingAcceptanceItem[] = (transferData?.data ?? []).map((t) => ({
    id: String(t.id),
    type: 'asset_transfer' as const,
    title: String(t.asset_name ?? t.asset_tag),
    subtitle: `Tag: ${t.asset_tag}`,
    fromLabel: String(t.from_user_name ?? 'Stock'),
    initiatedAt: String(t.initiated_at),
  }))

  const handoffItems: PendingAcceptanceItem[] = (handoffData?.data ?? []).map((h) => ({
    id: String(h.task_id),
    type: 'task_handoff' as const,
    title: String(h.task_title),
    subtitle: h.handoff_note ? String(h.handoff_note) : undefined,
    fromLabel: String(h.from_department_name ?? 'Department'),
    initiatedAt: String(h.handed_off_at ?? h.created_at),
  }))

  const items = [...assetItems, ...handoffItems]

  const handleAccept = (id: string, type: PendingAcceptanceItem['type']) => {
    if (type === 'task_handoff') acceptHandoff.mutate(id)
    else acceptTransfer.mutate(id)
  }

  const handleDispute = (id: string, type: PendingAcceptanceItem['type'], reason: string) => {
    if (type === 'asset_transfer') disputeTransfer.mutate({ id, reason })
  }

  return (
    <div>
      <PageHeader
        title="Pending Acceptance"
        description="Assets and task handoffs awaiting your confirmation — accept timestamps the accountability record"
      />
      {(errTransfers || errHandoffs) && <p className="mb-4 text-sm text-warning">Connect API for live data.</p>}
      <PendingAcceptanceInbox
        items={items}
        loading={loadingTransfers || loadingHandoffs}
        onAccept={handleAccept}
        onDispute={handleDispute}
        emptyMessage="No pending asset transfers or task handoffs."
      />
    </div>
  )
}
