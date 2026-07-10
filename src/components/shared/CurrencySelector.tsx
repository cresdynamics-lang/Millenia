import { useCurrency } from '@/store/currency'
import { Select } from '@/components/ui/select'

interface CurrencySelectorProps {
  value: string
  onChange: (code: string) => void
  disabled?: boolean
  label?: string
}

export function CurrencySelector({ value, onChange, disabled, label = 'Currency' }: CurrencySelectorProps) {
  const { currencies } = useCurrency()
  const active = currencies.filter((c) => c.isActive)

  return (
    <Select label={label} value={value} onChange={(e) => onChange(e.target.value)} disabled={disabled}>
      {active.map((c) => (
        <option key={c.code} value={c.code}>
          {c.code} — {c.name}
        </option>
      ))}
    </Select>
  )
}
