import { create } from 'zustand'
import type { Currency } from '@/types'
import { formatCurrency as fmt, convertToBase as toBase } from '@/lib/currency'

const DEFAULT_CURRENCIES: Currency[] = [
  { code: 'KES', name: 'Kenyan Shilling', symbol: 'KES', exchangeRateToBase: 1, isActive: true, updatedAt: '2026-01-01' },
  { code: 'USD', name: 'US Dollar', symbol: '$', exchangeRateToBase: 129.5, isActive: true, updatedAt: '2026-07-01' },
  { code: 'EUR', name: 'Euro', symbol: '€', exchangeRateToBase: 140.2, isActive: true, updatedAt: '2026-07-01' },
  { code: 'GBP', name: 'British Pound', symbol: '£', exchangeRateToBase: 163.8, isActive: true, updatedAt: '2026-07-01' },
]

interface CurrencyState {
  currencies: Currency[]
  baseCurrency: string
  addCurrency: (currency: Currency) => void
  formatCurrency: (amount: number, code: string) => string
  convertToBase: (amount: number, code: string) => number
}

export const useCurrencyStore = create<CurrencyState>((set, get) => ({
  currencies: DEFAULT_CURRENCIES,
  baseCurrency: 'KES',
  addCurrency: (currency) =>
    set((state) => ({ currencies: [...state.currencies, currency] })),
  formatCurrency: (amount, code) => fmt(amount, code, get().currencies),
  convertToBase: (amount, code) => toBase(amount, code, get().currencies, get().baseCurrency),
}))

export function useCurrency() {
  const currencies = useCurrencyStore((s) => s.currencies)
  const baseCurrency = useCurrencyStore((s) => s.baseCurrency)
  const formatCurrency = useCurrencyStore((s) => s.formatCurrency)
  const convertToBase = useCurrencyStore((s) => s.convertToBase)
  const addCurrency = useCurrencyStore((s) => s.addCurrency)
  return { currencies, baseCurrency, formatCurrency, convertToBase, addCurrency }
}
