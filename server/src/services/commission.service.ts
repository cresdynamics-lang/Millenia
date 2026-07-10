import type { PoolClient } from 'pg'

export type CommissionModelType =
  | 'flat_percentage'
  | 'tiered_percentage'
  | 'fixed_per_deal'
  | 'split'
  | 'recurring'
  | 'bonus_multiplier'
  | 'team_pool'

interface StructureRow {
  id: string
  model_type: CommissionModelType
  config: Record<string, unknown>
}

interface OpportunityRow {
  id: string
  value: string
  currency: string
  assigned_agent_id: string | null
  business_unit_id: string
}

function calculateAmount(modelType: CommissionModelType, config: Record<string, unknown>, baseAmount: number): { amount: number; detail: Record<string, unknown> } {
  switch (modelType) {
    case 'flat_percentage': {
      const rate = Number(config.rate ?? 0)
      return { amount: Math.round(baseAmount * rate) / 100, detail: { model: 'flat_percentage', rate, baseAmount } }
    }
    case 'tiered_percentage': {
      const tiers = (config.tiers as { min: number; max: number | null; rate: number }[]) ?? []
      let amount = 0
      const applied: unknown[] = []
      for (const tier of tiers) {
        if (baseAmount >= tier.min && (tier.max === null || baseAmount <= tier.max)) {
          amount = Math.round(baseAmount * tier.rate) / 100
          applied.push({ tier, appliedRate: tier.rate })
          break
        }
      }
      return { amount, detail: { model: 'tiered_percentage', tiers: applied, baseAmount } }
    }
    case 'fixed_per_deal': {
      const fixed = Number(config.amount ?? 0)
      return { amount: fixed, detail: { model: 'fixed_per_deal', amount: fixed } }
    }
    case 'recurring': {
      const rate = Number(config.rate ?? 0)
      return { amount: Math.round(baseAmount * rate) / 100, detail: { model: 'recurring', rate, durationMonths: config.duration_months, baseAmount } }
    }
    case 'bonus_multiplier': {
      const multiplier = Number(config.multiplier ?? 1)
      const baseRate = Number(config.base_rate ?? 5)
      const amount = Math.round(baseAmount * baseRate * multiplier) / 100
      return { amount, detail: { model: 'bonus_multiplier', multiplier, baseRate, baseAmount } }
    }
    case 'split': {
      const splits = (config.splits as { agent_id: string; percent: number }[]) ?? []
      const totalPct = splits.reduce((s, x) => s + x.percent, 0)
      if (Math.abs(totalPct - 100) > 0.01) throw new Error('Split percentages must sum to 100')
      const primary = splits[0]
      const amount = Math.round(baseAmount * (primary?.percent ?? 0)) / 100
      return { amount, detail: { model: 'split', splits, baseAmount, note: 'Primary agent portion stored; other splits handled separately' } }
    }
    case 'team_pool': {
      // OPEN QUESTION: contribution formula TBD — placeholder uses pool_percent of deal
      const poolPercent = Number(config.pool_percent ?? 5)
      const amount = Math.round(baseAmount * poolPercent) / 100
      return {
        amount,
        detail: {
          model: 'team_pool',
          poolPercent,
          distribution: config.distribution,
          baseAmount,
          note: 'Team pool distribution formula pending confirmation with Nelson/Daniel',
        },
      }
    }
    default:
      return { amount: 0, detail: { model: modelType, error: 'Unknown model' } }
  }
}

export async function calculateCommission(
  client: PoolClient,
  opportunityId: string,
): Promise<{ commissions: unknown[]; agentUserId: string | null }> {
  const { rows: oppRows } = await client.query<OpportunityRow>(
    `SELECT id, value, currency, assigned_agent_id, business_unit_id FROM opportunities WHERE id = $1`,
    [opportunityId],
  )
  const opp = oppRows[0]
  if (!opp || !opp.assigned_agent_id) return { commissions: [], agentUserId: null }

  const { rows: agentRows } = await client.query(
    `SELECT a.id, a.user_id FROM agents a WHERE a.user_id = $1 AND a.deleted_at IS NULL LIMIT 1`,
    [opp.assigned_agent_id],
  )
  const agent = agentRows[0]
  if (!agent) return { commissions: [], agentUserId: opp.assigned_agent_id }

  const { rows: structures } = await client.query<StructureRow>(
    `SELECT id, model_type, config FROM commission_structures
     WHERE (agent_id = $1 OR agent_id IS NULL) AND is_active = TRUE AND deleted_at IS NULL
       AND effective_from <= CURRENT_DATE AND (effective_to IS NULL OR effective_to >= CURRENT_DATE)
     ORDER BY agent_id NULLS LAST LIMIT 1`,
    [agent.id],
  )
  const structure = structures[0]
  if (!structure) return { commissions: [], agentUserId: agent.user_id }

  const baseAmount = parseFloat(String(opp.value))
  const { amount, detail } = calculateAmount(structure.model_type, structure.config, baseAmount)

  const { rows: existing } = await client.query(
    `SELECT id FROM commissions WHERE opportunity_id = $1 AND agent_id = $2`,
    [opportunityId, agent.id],
  )
  if (existing[0]) return { commissions: [existing[0]], agentUserId: agent.user_id }

  const { rows: commRows } = await client.query(
    `INSERT INTO commissions (agent_id, opportunity_id, commission_structure_id, base_amount, commission_amount, currency, calculation_detail, status)
     VALUES ($1,$2,$3,$4,$5,$6,$7,'calculated') RETURNING *`,
    [agent.id, opportunityId, structure.id, baseAmount, amount, opp.currency, JSON.stringify(detail)],
  )

  await client.query(
    `UPDATE agent_targets SET achieved_amount = achieved_amount + $1, updated_at = NOW()
     WHERE agent_id = $2 AND period = TO_CHAR(CURRENT_DATE, 'YYYY-"Q"Q')`,
    [baseAmount, agent.id],
  )

  return { commissions: commRows, agentUserId: agent.user_id }
}
