import type { PoolClient } from 'pg'

export async function getExchangeRate(
  client: PoolClient,
  currencyCode: string,
  asOfDate?: string,
): Promise<number> {
  if (currencyCode === 'KES') return 1
  const date = asOfDate ?? new Date().toISOString().slice(0, 10)
  const { rows } = await client.query(
    `SELECT rate_to_kes FROM exchange_rates
     WHERE currency_code = $1 AND effective_date <= $2 AND deleted_at IS NULL
     ORDER BY effective_date DESC LIMIT 1`,
    [currencyCode, date],
  )
  if (!rows[0]) throw new Error(`No exchange rate for ${currencyCode}`)
  return parseFloat(rows[0].rate_to_kes)
}

export function toKes(amount: number, rate: number): number {
  return Math.round(amount * rate * 100) / 100
}
