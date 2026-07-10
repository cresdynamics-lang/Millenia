import { useParams, useNavigate } from 'react-router-dom'
import { PageHeader } from '@/components/shared/PageHeader'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { LeadScoreBadge } from '@/components/shared/LeadScoreBadge'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { mockLeads, mockLeadActivities, getAgentName } from '@/lib/mock-data'
import { formatDate } from '@/lib/utils'
import { BUSINESS_UNIT_LABELS } from '@/types'
import { usePermissions } from '@/hooks/usePermissions'
import { useCurrency } from '@/store/currency'
import { useState } from 'react'
import { ArrowLeft, Phone, Mail, MessageCircle } from 'lucide-react'

const TABS = ['Overview', 'Activity Timeline', 'Notes', 'Documents'] as const

export function LeadDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { canApprove } = usePermissions()
  const { formatCurrency } = useCurrency()
  const [tab, setTab] = useState<typeof TABS[number]>('Overview')

  const lead = mockLeads.find((l) => l.id === id)
  if (!lead) return <p>Lead not found</p>

  const activities = mockLeadActivities.filter((a) => a.leadId === lead.id)

  return (
    <div>
      <button onClick={() => navigate('/crm/leads')} className="mb-4 flex items-center gap-1 text-sm text-neutral-500 hover:text-primary">
        <ArrowLeft className="h-4 w-4" /> Back to Leads
      </button>
      <PageHeader title={lead.name} description={lead.company}>
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge value={lead.status} />
          <Badge variant="primary">{BUSINESS_UNIT_LABELS[lead.businessUnit]}</Badge>
          <LeadScoreBadge score={lead.score} />
          <span className="text-sm text-neutral-500">Assigned: {getAgentName(lead.assignedAgentId)}</span>
        </div>
      </PageHeader>

      <div className="mb-4 flex flex-wrap gap-2">
        {canApprove && (
          <>
            <Button size="sm">Convert to Opportunity</Button>
            <Button size="sm" variant="outline">Edit</Button>
            <Button size="sm" variant="outline">Reassign</Button>
            <Button size="sm" variant="danger">Mark Lost</Button>
          </>
        )}
      </div>

      <div className="mb-4 flex gap-1 border-b border-border">
        {TABS.map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${tab === t ? 'border-primary text-primary' : 'border-transparent text-neutral-500 hover:text-neutral-700'}`}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === 'Overview' && (
        <Card>
          <CardContent className="grid gap-4 pt-6 sm:grid-cols-2">
            <div><p className="text-xs text-neutral-500">Email</p><p className="text-sm">{lead.email ?? '—'}</p></div>
            <div><p className="text-xs text-neutral-500">Phone</p><p className="text-sm">{lead.phone ?? '—'}</p></div>
            <div><p className="text-xs text-neutral-500">Source</p><p className="text-sm capitalize">{lead.source.replace('_', ' ')}</p></div>
            <div><p className="text-xs text-neutral-500">Estimated Value</p><p className="text-sm tabular-nums">{lead.estimatedValue ? formatCurrency(lead.estimatedValue, lead.estimatedCurrency ?? 'KES') : '—'}</p></div>
            <div><p className="text-xs text-neutral-500">Created</p><p className="text-sm">{formatDate(lead.createdAt)}</p></div>
            {lead.lostReason && <div><p className="text-xs text-neutral-500">Lost Reason</p><p className="text-sm">{lead.lostReason}</p></div>}
          </CardContent>
        </Card>
      )}

      {tab === 'Activity Timeline' && (
        <div className="space-y-3">
          {activities.map((a) => (
            <Card key={a.id}>
              <CardContent className="flex items-start gap-3 pt-4">
                {a.type === 'call' && <Phone className="h-4 w-4 text-primary mt-0.5" />}
                {a.type === 'email' && <Mail className="h-4 w-4 text-primary mt-0.5" />}
                {a.type === 'whatsapp' && <MessageCircle className="h-4 w-4 text-success mt-0.5" />}
                {a.type === 'meeting' && <MessageCircle className="h-4 w-4 text-warning mt-0.5" />}
                <div>
                  <p className="text-sm">{a.summary}</p>
                  <p className="text-xs text-neutral-400">{a.createdBy} · {formatDate(a.createdAt, 'dd MMM yyyy HH:mm')}</p>
                </div>
              </CardContent>
            </Card>
          ))}
          {activities.length === 0 && <p className="text-sm text-neutral-500">No activity recorded yet.</p>}
        </div>
      )}

      {tab === 'Notes' && (
        <Card><CardContent className="pt-6"><p className="text-sm text-neutral-500">Notes will appear here.</p></CardContent></Card>
      )}

      {tab === 'Documents' && (
        <Card><CardContent className="pt-6"><p className="text-sm text-neutral-500">No documents uploaded.</p></CardContent></Card>
      )}
    </div>
  )
}
