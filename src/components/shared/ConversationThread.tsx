import type { TicketMessage } from '@/types'
import { formatDate } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

interface ConversationThreadProps {
  messages: TicketMessage[]
  onReply?: (body: string, isInternal: boolean) => void
}

export function ConversationThread({ messages, onReply }: ConversationThreadProps) {
  return (
    <div className="space-y-4">
      {messages.map((msg) => (
        <div
          key={msg.id}
          className={cn(
            'rounded-2xl p-4',
            msg.isInternal ? 'neu-alert-warning' : 'neu-list-row',
          )}
        >
          <div className="mb-2 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold">{msg.authorName}</span>
              {msg.isInternal && <Badge variant="warning">Internal</Badge>}
            </div>
            <span className="text-xs text-neutral-400">{formatDate(msg.createdAt, 'dd MMM yyyy HH:mm')}</span>
          </div>
          <p className="text-sm text-neutral-700 whitespace-pre-wrap">{msg.body}</p>
        </div>
      ))}
      {onReply && <ReplyForm onSubmit={onReply} />}
    </div>
  )
}

function ReplyForm({ onSubmit }: { onSubmit: (body: string, isInternal: boolean) => void }) {
  return (
    <form
      className="neu-inset space-y-3 rounded-2xl p-4"
      onSubmit={(e) => {
        e.preventDefault()
        const form = e.target as HTMLFormElement
        const body = (form.elements.namedItem('body') as HTMLTextAreaElement).value
        const isInternal = (form.elements.namedItem('internal') as HTMLInputElement).checked
        if (body.trim()) {
          onSubmit(body, isInternal)
          form.reset()
        }
      }}
    >
      <textarea
        name="body"
        rows={3}
        placeholder="Write a reply..."
        className="w-full rounded-xl border-0 bg-surface px-3 py-2 text-sm neu-inset-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25"
      />
      <div className="flex items-center justify-between">
        <label className="flex items-center gap-2 text-sm text-neutral-600">
          <input type="checkbox" name="internal" className="rounded" />
          Internal note
        </label>
        <Button type="submit" size="sm">Send Reply</Button>
      </div>
    </form>
  )
}
