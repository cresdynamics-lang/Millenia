import { useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { PageHeader } from '@/components/shared/PageHeader'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { api } from '@/lib/api'
import { useCurrency } from '@/store/currency'
import { formatDate } from '@/lib/utils'

export function PartnerDetailPage() {
  const { id = '' } = useParams()
  const [tab, setTab] = useState<'overview' | 'documents' | 'equity' | 'jv' | 'comms'>('overview')
  const qc = useQueryClient()
  const { data, isError } = useQuery({ queryKey: ['bd-partner', id], queryFn: () => api.getBdPartner(id) })
  const { formatCurrency } = useCurrency()

  const [equityPartner, setEquityPartner] = useState('')
  const [equityMillenia, setEquityMillenia] = useState('')
  const [investment, setInvestment] = useState('')
  const [docUrl, setDocUrl] = useState('')
  const [docType, setDocType] = useState('term_sheet')

  const saveEquity = useMutation({
    mutationFn: () => api.saveEquityStructure({
      partnerId: id,
      partnerEquityPercent: parseFloat(equityPartner),
      milleniaEquityPercent: parseFloat(equityMillenia),
      investmentAmount: parseFloat(investment),
      governanceBoardSeats: [{ role: 'Millenia Director', held_by: 'Daniel Ngobia' }],
    }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['bd-partner', id] }),
  })

  const uploadDoc = useMutation({
    mutationFn: () => api.uploadPartnerDocument(id, { documentType: docType, fileUrl: docUrl }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['bd-partner', id] }); setDocUrl('') },
  })

  const p = data as Record<string, unknown> | undefined
  const documents = (p?.documents ?? []) as Record<string, unknown>[]
  const equity = ((p?.equityStructures ?? []) as Record<string, unknown>[])[0]
  const jvItems = (p?.jvTracking ?? []) as Record<string, unknown>[]
  const comms = (p?.communications ?? []) as Record<string, unknown>[]

  return (
    <div>
      <PageHeader title={String(p?.name ?? 'Partner')} description={`Type: ${String(p?.type ?? '')}`}>
        <Link to="/bd"><Button variant="outline" size="sm">Back to Pipeline</Button></Link>
      </PageHeader>
      {isError && <p className="mb-4 text-sm text-warning">Unable to load partner.</p>}

      <div className="mb-4 flex gap-2 border-b pb-2 flex-wrap">
        {(['overview', 'documents', 'equity', 'jv', 'comms'] as const).map((t) => (
          <button key={t} className={`px-3 py-1 text-sm capitalize ${tab === t ? 'border-b-2 border-primary text-primary font-medium' : 'text-neutral-500'}`} onClick={() => setTab(t)}>{t === 'jv' ? 'JV Tracking' : t}</button>
        ))}
      </div>

      {tab === 'overview' && p && (
        <Card><CardContent className="pt-6 space-y-2 text-sm">
          <div className="flex justify-between"><span className="text-neutral-500">Stage</span><StatusBadge value={String(p.status)} /></div>
          <div className="flex justify-between"><span className="text-neutral-500">Owner</span><span>{String(p.owner_name)}</span></div>
          <div className="flex justify-between"><span className="text-neutral-500">Potential Revenue</span><span>{formatCurrency(Number(p.potential_revenue ?? 0), String(p.potential_revenue_currency ?? 'KES'))}</span></div>
          <div className="flex justify-between"><span className="text-neutral-500">Investment Required</span><span>{formatCurrency(Number(p.investment_required ?? 0), String(p.investment_currency ?? 'KES'))}</span></div>
        </CardContent></Card>
      )}

      {tab === 'documents' && (
        <div className="space-y-4">
          <Card><CardHeader><CardTitle>Upload New Version</CardTitle></CardHeader>
            <CardContent className="flex gap-2 flex-wrap">
              <select className="rounded-md border px-3 py-2 text-sm" value={docType} onChange={(e) => setDocType(e.target.value)}>
                {['term_sheet', 'heads_of_agreement', 'nda', 'other'].map((t) => <option key={t} value={t}>{t.replace('_', ' ')}</option>)}
              </select>
              <Input placeholder="File URL" value={docUrl} onChange={(e) => setDocUrl(e.target.value)} className="flex-1" />
              <Button onClick={() => uploadDoc.mutate()} disabled={!docUrl}>Upload</Button>
            </CardContent>
          </Card>
          {documents.map((d) => (
            <Card key={String(d.id)}><CardContent className="py-4 flex justify-between text-sm">
              <div><p className="font-medium capitalize">{String(d.document_type).replace('_', ' ')} v{Number(d.version)}</p><p className="text-xs text-neutral-400">{formatDate(String(d.uploaded_at))}</p></div>
              <StatusBadge value={String(d.approval_status)} />
            </CardContent></Card>
          ))}
        </div>
      )}

      {tab === 'equity' && (
        <Card><CardContent className="pt-6 space-y-4">
          {equity && <p className="text-sm text-neutral-500 mb-2">Current: Partner {String(equity.partner_equity_percent)}% / Millenia {String(equity.millenia_equity_percent)}%</p>}
          <div className="grid gap-3 sm:grid-cols-3">
            <Input placeholder="Partner equity %" value={equityPartner} onChange={(e) => setEquityPartner(e.target.value)} />
            <Input placeholder="Millenia equity %" value={equityMillenia} onChange={(e) => setEquityMillenia(e.target.value)} />
            <Input placeholder="Investment (KES)" value={investment} onChange={(e) => setInvestment(e.target.value)} />
          </div>
          <Button onClick={() => saveEquity.mutate()}>Save Equity Structure</Button>
        </CardContent></Card>
      )}

      {tab === 'jv' && (
        <div className="space-y-3">
          {jvItems.length === 0 ? <p className="text-sm text-neutral-500">No JV milestones logged.</p> : jvItems.map((j) => (
            <Card key={String(j.id)}><CardContent className="py-4 flex justify-between text-sm">
              <div><p className="font-medium capitalize">{String(j.initiative_type).replace('_', ' ')}</p><p className="text-xs text-neutral-400">{j.target_date ? formatDate(String(j.target_date)) : '—'}</p></div>
              <StatusBadge value={String(j.status)} />
            </CardContent></Card>
          ))}
        </div>
      )}

      {tab === 'comms' && (
        <div className="space-y-3">
          {comms.map((c) => (
            <Card key={String(c.id)}><CardContent className="py-4 text-sm">
              <p className="font-medium capitalize">{String(c.type)} — {formatDate(String(c.communication_date))}</p>
              <p className="text-neutral-600 mt-1">{String(c.summary)}</p>
            </CardContent></Card>
          ))}
        </div>
      )}
    </div>
  )
}
