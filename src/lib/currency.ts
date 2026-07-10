import type { Currency } from '@/types'

export function formatCurrency(
  amount: number,
  currencyCode: string,
  currencies: Currency[],
): string {
  const currency = currencies.find((c) => c.code === currencyCode)
  const symbol = currency?.symbol ?? currencyCode
  const formatted = new Intl.NumberFormat('en-KE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount)
  return `${symbol} ${formatted}`
}

export function convertToBase(
  amount: number,
  currencyCode: string,
  currencies: Currency[],
  baseCurrency = 'KES',
): number {
  if (currencyCode === baseCurrency) return amount
  const currency = currencies.find((c) => c.code === currencyCode)
  if (!currency) return amount
  return amount * currency.exchangeRateToBase
}

export function calculateLineTotal(quantity: number, unitPrice: number): number {
  return Math.round(quantity * unitPrice * 100) / 100
}

export function calculateDocumentTotals(
  lineItems: { lineTotal: number }[],
  taxRate: number,
) {
  const subtotal = lineItems.reduce((sum, item) => sum + item.lineTotal, 0)
  const taxAmount = Math.round(subtotal * taxRate * 100) / 100
  const total = Math.round((subtotal + taxAmount) * 100) / 100
  return { subtotal, taxAmount, total }
}
