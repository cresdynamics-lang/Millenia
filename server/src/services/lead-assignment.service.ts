import type { PoolClient } from 'pg'

export async function assignLeadByRules(client: PoolClient, leadId: string, businessUnitId: string): Promise<string | null> {
  const { rows: rules } = await client.query(
    `SELECT * FROM lead_assignment_rules WHERE business_unit_id = $1 AND is_active = TRUE AND deleted_at IS NULL ORDER BY priority_order ASC`,
    [businessUnitId],
  )

  for (const rule of rules) {
    const config = rule.config as Record<string, unknown>
    switch (rule.rule_type as string) {
      case 'round_robin': {
        const { rows: agents } = await client.query(
          `SELECT a.user_id FROM agents a WHERE a.business_unit_id = $1 AND a.is_active = TRUE ORDER BY a.created_at`,
          [businessUnitId],
        )
        if (agents.length === 0) break
        const idx = Math.floor(Math.random() * agents.length)
        const agentId = agents[idx].user_id
        await client.query(`UPDATE leads SET assigned_agent_id = $1, updated_at = NOW() WHERE id = $2`, [agentId, leadId])
        return agentId
      }
      case 'workload_balance': {
        const { rows: agents } = await client.query(
          `SELECT a.user_id, COUNT(l.id)::int AS lead_count
           FROM agents a LEFT JOIN leads l ON l.assigned_agent_id = a.user_id AND l.status NOT IN ('unqualified')
           WHERE a.business_unit_id = $1 AND a.is_active = TRUE
           GROUP BY a.user_id ORDER BY lead_count ASC LIMIT 1`,
          [businessUnitId],
        )
        if (agents[0]) {
          await client.query(`UPDATE leads SET assigned_agent_id = $1, updated_at = NOW() WHERE id = $2`, [agents[0].user_id, leadId])
          return agents[0].user_id
        }
        break
      }
      case 'territory': {
        const territory = config.territory as string
        const { rows: agents } = await client.query(
          `SELECT user_id FROM agents WHERE business_unit_id = $1 AND territory ILIKE $2 AND is_active = TRUE LIMIT 1`,
          [businessUnitId, `%${territory}%`],
        )
        if (agents[0]) {
          await client.query(`UPDATE leads SET assigned_agent_id = $1, updated_at = NOW() WHERE id = $2`, [agents[0].user_id, leadId])
          return agents[0].user_id
        }
        break
      }
      case 'product_expertise': {
        const category = config.category as string
        const { rows: agents } = await client.query(
          `SELECT a.user_id FROM agents a
           JOIN commission_structures cs ON cs.agent_id = a.id
           WHERE a.business_unit_id = $1 AND cs.product_category = $2 AND a.is_active = TRUE LIMIT 1`,
          [businessUnitId, category],
        )
        if (agents[0]) {
          await client.query(`UPDATE leads SET assigned_agent_id = $1, updated_at = NOW() WHERE id = $2`, [agents[0].user_id, leadId])
          return agents[0].user_id
        }
        break
      }
    }
  }
  return null
}
