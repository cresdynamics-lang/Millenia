import { query } from '../db/pool.js'

export interface StatutoryRates {
  payeBands: { min: number; max: number | null; rate: number }[]
  nssf: { employeeRate: number; employerRate: number; pensionableCap: number }
  shif: { rate: number }
  ahl: { employeeRate: number; employerRate: number }
  nita: { amountPerEmployee: number }
  personalRelief: number
  insuranceRelief: { rate: number; cap: number }
  rateTableIds: Record<string, string>
}

export async function loadStatutoryRates(effectiveDate: string): Promise<StatutoryRates> {
  const { rows } = await query(
    `SELECT id, rate_type, config FROM statutory_rate_tables
     WHERE effective_from <= $1 AND (effective_to IS NULL OR effective_to >= $1)
     ORDER BY effective_from DESC`,
    [effectiveDate],
  )

  const byType: Record<string, { id: string; config: Record<string, unknown> }> = {}
  for (const r of rows) {
    if (!byType[r.rate_type]) byType[r.rate_type] = { id: r.id, config: r.config as Record<string, unknown> }
  }

  const payeCfg = byType.paye_band?.config ?? {}
  const nssfCfg = byType.nssf?.config ?? {}
  const shifCfg = byType.shif?.config ?? {}
  const ahlCfg = byType.ahl?.config ?? {}
  const nitaCfg = byType.nita?.config ?? {}
  const reliefCfg = byType.personal_relief?.config ?? {}
  const insCfg = byType.insurance_relief?.config ?? {}

  return {
    payeBands: ((payeCfg.bands as { min: number; max: number | null; rate: number }[]) ?? []),
    nssf: {
      employeeRate: Number(nssfCfg.employee_rate ?? 0.06),
      employerRate: Number(nssfCfg.employer_rate ?? 0.06),
      pensionableCap: Number(nssfCfg.pensionable_cap ?? 108000),
    },
    shif: { rate: Number(shifCfg.rate ?? 0.0275) },
    ahl: {
      employeeRate: Number(ahlCfg.employee_rate ?? 0.015),
      employerRate: Number(ahlCfg.employer_rate ?? 0.015),
    },
    nita: { amountPerEmployee: Number(nitaCfg.amount_per_employee ?? 50) },
    personalRelief: Number(reliefCfg.amount ?? 2400),
    insuranceRelief: { rate: Number(insCfg.rate ?? 0.15), cap: Number(insCfg.cap ?? 5000) },
    rateTableIds: Object.fromEntries(Object.entries(byType).map(([k, v]) => [k, v.id])),
  }
}

function round2(n: number): number {
  return Math.round(n * 100) / 100
}

function calcPaye(taxablePay: number, bands: StatutoryRates['payeBands']): number {
  let tax = 0
  for (const band of bands) {
    if (taxablePay <= band.min) continue
    const bandHigh = band.max ?? taxablePay
    const bandLow = band.min > 0 ? band.min - 1 : 0
    const inBand = Math.max(0, Math.min(taxablePay, bandHigh) - bandLow)
    tax += inBand * band.rate
    if (band.max && taxablePay <= band.max) break
  }
  return round2(tax)
}

export interface PayslipInput {
  basicSalary: number
  allowances: { type: string; amount: number; is_taxable?: boolean }[]
  insurancePremium?: number
  otherDeductions?: { type: string; amount: number }[]
  casualPay?: number
}

export interface PayslipResult {
  grossPay: number
  basicSalary: number
  allowances: PayslipInput['allowances']
  nssfEmployee: number
  nssfEmployer: number
  shifEmployee: number
  ahlEmployee: number
  ahlEmployer: number
  payeBeforeRelief: number
  personalRelief: number
  insuranceRelief: number
  payeFinal: number
  otherDeductions: { type: string; amount: number }[]
  netPay: number
  nitaEmployer: number
  calculationSnapshot: Record<string, unknown>
}

export function calculatePayslip(input: PayslipInput, rates: StatutoryRates): PayslipResult {
  const taxableAllowances = (input.allowances ?? [])
    .filter((a) => a.is_taxable !== false)
    .reduce((s, a) => s + a.amount, 0)
  const grossPay = round2(input.basicSalary + taxableAllowances + (input.casualPay ?? 0))

  const pensionable = Math.min(grossPay, rates.nssf.pensionableCap)
  const nssfEmployee = round2(pensionable * rates.nssf.employeeRate)
  const nssfEmployer = round2(pensionable * rates.nssf.employerRate)

  const shifEmployee = round2(grossPay * rates.shif.rate)
  const ahlEmployee = round2(grossPay * rates.ahl.employeeRate)
  const ahlEmployer = round2(grossPay * rates.ahl.employerRate)

  const taxablePay = round2(grossPay - nssfEmployee)
  const payeBeforeRelief = calcPaye(taxablePay, rates.payeBands)

  const insuranceRelief = input.insurancePremium
    ? round2(Math.min(input.insurancePremium * rates.insuranceRelief.rate, rates.insuranceRelief.cap))
    : 0

  const payeFinal = round2(Math.max(0, payeBeforeRelief - rates.personalRelief - insuranceRelief))
  const otherDeductions = input.otherDeductions ?? []
  const otherTotal = otherDeductions.reduce((s, d) => s + d.amount, 0)

  const netPay = round2(grossPay - nssfEmployee - shifEmployee - ahlEmployee - payeFinal - otherTotal)
  const nitaEmployer = rates.nita.amountPerEmployee

  return {
    grossPay,
    basicSalary: input.basicSalary,
    allowances: input.allowances ?? [],
    nssfEmployee,
    nssfEmployer,
    shifEmployee,
    ahlEmployee,
    ahlEmployer,
    payeBeforeRelief,
    personalRelief: rates.personalRelief,
    insuranceRelief,
    payeFinal,
    otherDeductions,
    netPay,
    nitaEmployer,
    calculationSnapshot: {
      ratesUsed: rates.rateTableIds,
      grossPay,
      taxablePay,
      steps: {
        nssfEmployee, shifEmployee, ahlEmployee, payeBeforeRelief, personalRelief: rates.personalRelief, insuranceRelief, payeFinal, netPay,
      },
      note: 'Verify against KRA calculator before live payroll — rates from statutory_rate_tables',
    },
  }
}
