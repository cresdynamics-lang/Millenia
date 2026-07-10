import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { PageHeader } from '@/components/shared/PageHeader'
import { StatusBadge, SLABadge } from '@/components/shared/StatusBadge'
import { ConversationThread } from '@/components/shared/ConversationThread'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { mockTickets, mockTicketMessages, getAgentName, getClientName } from '@/lib/mock-data'
import { formatDate } from '@/lib/utils'
import { BUSINESS_UNIT_LABELS } from '@/types'

export function TicketDetailPage() {
  const { id } = useParams()
  const [messages, setMessages] = useState(mockTicketMessages.filter((m) => m.ticketId === id))
  const ticket = mockTickets.find((t) => t.id === id)
  if (!ticket) return <p>Ticket not found</p>

  const handleReply = (body: string, isInternal: boolean) => {
    setMessages((prev) => [...prev, {
      id: `tm-${Date.now()}`,
      ticketId: ticket.id,
      authorId: 'current',
      authorName: 'You',
      body,
      isInternal,
      createdAt: new Date().toISOString(),
    }])
  }

  return (
    <div>
      <PageHeader title={ticket.subject} description={ticket.ticketNumber}>
        <div className="flex flex-wrap gap-2">
          <StatusBadge value={ticket.priority} />
          <StatusBadge value={ticket.status} />
          <SLABadge deadline={ticket.slaDeadline} />
        </div>
      </PageHeader>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <ConversationThread messages={messages} onReply={handleReply} />
        </div>
        <div className="space-y-4">
          <Card>
            <CardContent className="space-y-3 pt-6 text-sm">
              <div><p className="text-neutral-500">Status</p><StatusBadge value={ticket.status} /></div>
              <div><p className="text-neutral-500">Priority</p><StatusBadge value={ticket.priority} /></div>
              <div><p className="text-neutral-500">Assigned Agent</p><p>{getAgentName(ticket.assignedAgentId)}</p></div>
              <div><p className="text-neutral-500">SLA Deadline</p><p>{formatDate(ticket.slaDeadline, 'dd MMM yyyy HH:mm')}</p></div>
              {ticket.clientId && <div><p className="text-neutral-500">ISP Client</p><p>{getClientName(ticket.clientId)}</p></div>}
              {ticket.businessUnit && <div><p className="text-neutral-500">Business Unit</p><p>{BUSINESS_UNIT_LABELS[ticket.businessUnit]}</p></div>}
            </CardContent>
          </Card>
          <div className="flex flex-col gap-2">
            <Button size="sm" variant="outline">Change Status</Button>
            <Button size="sm" variant="outline">Reassign</Button>
            <Button size="sm" variant="accent">Escalate</Button>
          </div>
        </div>
      </div>
    </div>
  )
}
