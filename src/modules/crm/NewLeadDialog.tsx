import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { api } from '@/lib/api'

interface NewLeadDialogProps {
  open: boolean
  onClose: () => void
}

export function NewLeadDialog({ open, onClose }: NewLeadDialogProps) {
  const qc = useQueryClient()
  const [name, setName] = useState('')
  const [company, setCompany] = useState('')
  const [source, setSource] = useState('other')
  const [campaignId, setCampaignId] = useState('')
  const [businessUnitId, setBusinessUnitId] = useState('')

  const { data: campaigns } = useQuery({
    queryKey: ['campaigns-active'],
    queryFn: () => api.getCampaigns({ status: 'active' }),
    enabled: open && source === 'campaign',
  })

  const create = useMutation({
    mutationFn: () => api.createLead({
      name, company, source, businessUnitId,
      sourceCampaignId: source === 'campaign' ? campaignId : undefined,
    }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['leads'] })
      onClose()
      setName('')
      setCompany('')
    },
  })

  if (!open) return null

  const campaignList = (campaigns?.data ?? []) as Record<string, unknown>[]

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-md rounded-lg bg-surface p-6 shadow-lg">
        <h2 className="text-lg font-semibold mb-4">New Lead</h2>
        <div className="space-y-3">
          <Input placeholder="Lead name" value={name} onChange={(e) => setName(e.target.value)} />
          <Input placeholder="Company" value={company} onChange={(e) => setCompany(e.target.value)} />
          <Input placeholder="Business Unit ID (UUID from seed)" value={businessUnitId} onChange={(e) => setBusinessUnitId(e.target.value)} />
          <Select value={source} onChange={(e) => setSource(e.target.value)} label="Source">
            {['referral', 'website', 'cold_call', 'campaign', 'other'].map((s) => (
              <option key={s} value={s}>{s.replace('_', ' ')}</option>
            ))}
          </Select>
          {source === 'campaign' && (
            <Select value={campaignId} onChange={(e) => setCampaignId(e.target.value)} label="Campaign">
              <option value="">Select campaign...</option>
              {campaignList.map((c) => (
                <option key={String(c.id)} value={String(c.id)}>{String(c.name)}</option>
              ))}
            </Select>
          )}
        </div>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={() => create.mutate()} disabled={!name || !businessUnitId}>Create</Button>
        </div>
      </div>
    </div>
  )
}
