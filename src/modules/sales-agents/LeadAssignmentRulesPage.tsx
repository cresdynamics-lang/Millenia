import { useState } from 'react'
import { PageHeader } from '@/components/shared/PageHeader'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useLeadAssignmentRules, useCreateLeadAssignmentRule } from '@/hooks/useSalesAgents'
import { StatusBadge } from '@/components/shared/StatusBadge'

const RULE_TYPES = ['territory', 'round_robin', 'workload_balance', 'product_expertise'] as const

export function LeadAssignmentRulesPage() {
  const { data, isError } = useLeadAssignmentRules()
  const create = useCreateLeadAssignmentRule()
  const [ruleType, setRuleType] = useState<string>('round_robin')
  const [businessUnitId, setBusinessUnitId] = useState('')
  const [territory, setTerritory] = useState('Nairobi')

  const rules = (data?.data ?? []) as Record<string, unknown>[]

  const handleCreate = () => {
    if (!businessUnitId) {
      alert('Enter a business unit UUID (from seed data)')
      return
    }
    const config = ruleType === 'territory' ? { territory } : ruleType === 'product_expertise' ? { category: 'Telecom' } : {}
    create.mutate({ businessUnitId, ruleType, config, priorityOrder: rules.length })
  }

  return (
    <div>
      <PageHeader title="Lead Assignment Rules" description="Configure automatic lead routing by territory, workload, or round-robin" />
      {isError && <p className="mb-4 text-sm text-warning">Connect API for live data.</p>}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Add Rule</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <Input placeholder="Business Unit ID (UUID)" value={businessUnitId} onChange={(e) => setBusinessUnitId(e.target.value)} />
            <select className="w-full rounded-md border border-border px-3 py-2 text-sm" value={ruleType} onChange={(e) => setRuleType(e.target.value)}>
              {RULE_TYPES.map((r) => (
                <option key={r} value={r}>{r.replace('_', ' ')}</option>
              ))}
            </select>
            {ruleType === 'territory' && (
              <Input placeholder="Territory" value={territory} onChange={(e) => setTerritory(e.target.value)} />
            )}
            <Button onClick={handleCreate}>Add Rule</Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Active Rules</CardTitle></CardHeader>
          <CardContent>
            {rules.length === 0 ? (
              <p className="text-sm text-neutral-500">No rules configured.</p>
            ) : (
              <ul className="space-y-3">
                {rules.map((r) => (
                  <li key={String(r.id)} className="flex items-center justify-between text-sm">
                    <div>
                      <p className="font-medium capitalize">{String(r.rule_type).replace('_', ' ')}</p>
                      <p className="text-xs text-neutral-400">Priority: {Number(r.priority_order)}</p>
                    </div>
                    <StatusBadge value={r.is_active ? 'active' : 'inactive'} />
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
