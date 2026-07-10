import { useState } from 'react'
import { PageHeader } from '@/components/shared/PageHeader'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useAgents, useCommissionStructures, useCreateCommissionStructure } from '@/hooks/useSalesAgents'
import { StatusBadge } from '@/components/shared/StatusBadge'

const MODEL_TYPES = [
  'flat_percentage', 'tiered_percentage', 'fixed_per_deal',
  'split', 'recurring', 'bonus_multiplier', 'team_pool',
] as const

const MODEL_LABELS: Record<string, string> = {
  flat_percentage: 'Flat %',
  tiered_percentage: 'Tiered %',
  fixed_per_deal: 'Fixed per Deal',
  split: 'Split',
  recurring: 'Recurring',
  bonus_multiplier: 'Bonus Multiplier',
  team_pool: 'Team Pool',
}

export function CommissionStructurePage() {
  const { data: agentsData } = useAgents()
  const [agentId, setAgentId] = useState('')
  const { data: structuresData } = useCommissionStructures(agentId || undefined)
  const create = useCreateCommissionStructure()

  const [modelType, setModelType] = useState<string>('flat_percentage')
  const [rate, setRate] = useState('5')
  const [fixedAmount, setFixedAmount] = useState('5000')
  const [productCategory, setProductCategory] = useState('')

  const agents = (agentsData?.data ?? []) as Record<string, unknown>[]
  const structures = (structuresData?.data ?? []) as Record<string, unknown>[]

  const buildConfig = (): Record<string, unknown> => {
    switch (modelType) {
      case 'flat_percentage': return { rate: parseFloat(rate) }
      case 'fixed_per_deal': return { amount: parseFloat(fixedAmount) }
      case 'tiered_percentage': return { tiers: [{ min: 0, max: 100000, rate: 5 }, { min: 100001, max: null, rate: 8 }] }
      case 'recurring': return { rate: parseFloat(rate), duration_months: 12 }
      case 'bonus_multiplier': return { base_rate: 5, multiplier: 1.5 }
      case 'split': return { splits: [{ agent_id: agentId, percent: 100 }] }
      case 'team_pool': return { pool_percent: parseFloat(rate), distribution: 'pending_formula' }
      default: return {}
    }
  }

  const handleCreate = () => {
    if (!agentId) return
    create.mutate({
      agentId,
      productCategory: productCategory || null,
      modelType,
      config: buildConfig(),
    })
  }

  return (
    <div>
      <PageHeader title="Commission Structures" description="Configure commission models per agent or product category" />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>New Structure</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="text-sm font-medium">Agent</label>
              <select className="mt-1 w-full rounded-md border border-border px-3 py-2 text-sm" value={agentId} onChange={(e) => setAgentId(e.target.value)}>
                <option value="">Select agent...</option>
                {agents.map((a) => (
                  <option key={String(a.id)} value={String(a.id)}>{String(a.name)}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-sm font-medium">Model Type</label>
              <select className="mt-1 w-full rounded-md border border-border px-3 py-2 text-sm" value={modelType} onChange={(e) => setModelType(e.target.value)}>
                {MODEL_TYPES.map((m) => (
                  <option key={m} value={m}>{MODEL_LABELS[m]}</option>
                ))}
              </select>
            </div>
            <Input placeholder="Product category (optional)" value={productCategory} onChange={(e) => setProductCategory(e.target.value)} />
            {(modelType === 'flat_percentage' || modelType === 'recurring' || modelType === 'team_pool') && (
              <Input type="number" placeholder="Rate %" value={rate} onChange={(e) => setRate(e.target.value)} />
            )}
            {modelType === 'fixed_per_deal' && (
              <Input type="number" placeholder="Fixed amount (KES)" value={fixedAmount} onChange={(e) => setFixedAmount(e.target.value)} />
            )}
            {modelType === 'team_pool' && (
              <p className="text-xs text-warning">Team pool distribution formula pending confirmation — placeholder uses pool_percent only.</p>
            )}
            <Button onClick={handleCreate} disabled={!agentId || create.isPending}>Save Structure</Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Active Structures</CardTitle></CardHeader>
          <CardContent>
            {structures.length === 0 ? (
              <p className="text-sm text-neutral-500">No structures for selected agent.</p>
            ) : (
              <ul className="space-y-3">
                {structures.map((s) => (
                  <li key={String(s.id)} className="flex items-center justify-between text-sm border-b border-border pb-2">
                    <div>
                      <p className="font-medium">{MODEL_LABELS[String(s.model_type)] ?? String(s.model_type)}</p>
                      <p className="text-xs text-neutral-400">{String(s.product_category ?? 'All products')}</p>
                    </div>
                    <StatusBadge value={s.is_active ? 'active' : 'inactive'} />
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
