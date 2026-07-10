import type { PoolClient } from 'pg'

const STAGE_PROBABILITY: Record<string, number> = {
  prospecting: 20,
  proposal_sent: 40,
  negotiation: 60,
  won: 100,
  lost: 0,
}

export function suggestProbability(stage: string): number {
  return STAGE_PROBABILITY[stage] ?? 20
}

export async function nextDocumentNumber(
  client: PoolClient,
  businessUnitId: string,
  documentType: string,
  prefix: string,
): Promise<string> {
  const { rows } = await client.query(
    `INSERT INTO document_sequences (business_unit_id, document_type, prefix, last_number)
     VALUES ($1, $2, $3, 1)
     ON CONFLICT (business_unit_id, document_type)
     DO UPDATE SET last_number = document_sequences.last_number + 1
     RETURNING prefix, last_number`,
    [businessUnitId, documentType, prefix],
  )
  const { prefix: p, last_number } = rows[0]
  return `${p}-${String(last_number).padStart(4, '0')}`
}

export async function nextTicketNumber(client: PoolClient): Promise<string> {
  const { rows } = await client.query(
    `SELECT COUNT(*)::int + 1 AS n FROM tickets WHERE deleted_at IS NULL`,
  )
  const year = new Date().getFullYear()
  return `HD-${year}-${String(rows[0].n).padStart(4, '0')}`
}

export async function nextJournalNumber(client: PoolClient): Promise<string> {
  const { rows } = await client.query(
    `SELECT COUNT(*)::int + 1 AS n FROM journal_entries WHERE deleted_at IS NULL`,
  )
  const year = new Date().getFullYear()
  return `JE-${year}-${String(rows[0].n).padStart(4, '0')}`
}

export async function nextRequisitionNumber(client: PoolClient): Promise<string> {
  const { rows } = await client.query(
    `SELECT COUNT(*)::int + 1 AS n FROM requisitions WHERE deleted_at IS NULL`,
  )
  const year = new Date().getFullYear()
  return `REQ-${year}-${String(rows[0].n).padStart(4, '0')}`
}

export async function nextPONumber(client: PoolClient): Promise<string> {
  const { rows } = await client.query(
    `SELECT COUNT(*)::int + 1 AS n FROM purchase_orders WHERE deleted_at IS NULL`,
  )
  const year = new Date().getFullYear()
  return `PO-${year}-${String(rows[0].n).padStart(4, '0')}`
}
