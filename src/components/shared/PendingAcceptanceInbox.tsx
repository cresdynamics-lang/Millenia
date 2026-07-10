import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { formatDate } from '@/lib/utils'
import { Package, ArrowRight } from 'lucide-react'

export interface PendingAcceptanceItem {
  id: string
  type: 'asset_transfer' | 'task_handoff'
  title: string
  subtitle?: string
  fromLabel?: string
  initiatedAt: string
  meta?: ReactNode
}

interface PendingAcceptanceInboxProps {
  items: PendingAcceptanceItem[]
  onAccept: (id: string, type: PendingAcceptanceItem['type']) => void
  onDispute: (id: string, type: PendingAcceptanceItem['type'], reason: string) => void
  loading?: boolean
  emptyMessage?: string
}

export function PendingAcceptanceInbox({
  items,
  onAccept,
  onDispute,
  loading,
  emptyMessage = 'No pending items requiring your acceptance.',
}: PendingAcceptanceInboxProps) {
  if (loading) return <p className="text-sm text-neutral-500">Loading...</p>
  if (items.length === 0) {
    return (
      <Card>
        <CardContent className="py-12 text-center text-sm text-neutral-500">{emptyMessage}</CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-4">
      {items.map((item) => (
        <Card key={`${item.type}-${item.id}`} className="border-l-4 border-l-primary">
          <CardContent className="pt-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex gap-3">
                <div className="rounded-lg bg-primary/10 p-2">
                  <Package className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold">{item.title}</h3>
                    <Badge variant="warning">Pending Acceptance</Badge>
                  </div>
                  {item.subtitle && <p className="text-sm text-neutral-500 mt-1">{item.subtitle}</p>}
                  {item.fromLabel && (
                    <p className="text-xs text-neutral-400 mt-1 flex items-center gap-1">
                      <ArrowRight className="h-3 w-3" /> From: {item.fromLabel}
                    </p>
                  )}
                  <p className="text-xs text-neutral-400 mt-1">{formatDate(item.initiatedAt, 'dd MMM yyyy HH:mm')}</p>
                  {item.meta}
                </div>
              </div>
              <div className="flex gap-2">
                <Button size="sm" onClick={() => onAccept(item.id, item.type)}>Accept</Button>
                {item.type === 'asset_transfer' && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      const reason = prompt('Reason for dispute (required):')
                      if (reason?.trim()) onDispute(item.id, item.type, reason.trim())
                    }}
                  >
                    Dispute
                  </Button>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}
