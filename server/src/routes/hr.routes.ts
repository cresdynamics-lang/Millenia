import { Router } from 'express'
import { query, withTransaction } from '../db/pool.js'
import { authenticate, requireHrAccess, requireRoles } from '../middleware/auth.js'
import { asyncHandler } from '../middleware/errorHandler.js'
import { canViewSensitiveHrFields, stripSensitiveEmployeeFields } from '../services/hr-access.service.js'
import { calculatePayslip, loadStatutoryRates } from '../services/payroll.service.js'
import { writeAuditLog } from '../services/audit.service.js'

const router = Router()
router.use(authenticate)

async function nextEmployeeNumber(client: { query: (sql: string, params?: unknown[]) => Promise<{ rows: { n: number }[] }> }): Promise<string> {
  const { rows } = await client.query(`SELECT COUNT(*)::int + 1 AS n FROM employees`)
  return `EMP-${String(rows[0].n).padStart(5, '0')}`
}

async function getEmployeeByUserId(userId: string) {
  const { rows } = await query(`SELECT * FROM employees WHERE user_id = $1 AND deleted_at IS NULL`, [userId])
  return rows[0]
}

// ─── 6A Employees ───────────────────────────────────────────────────────────

router.post('/hr/employees', requireHrAccess, asyncHandler(async (req, res) => {
  const body = req.body
  const result = await withTransaction(async (client) => {
    const empNum = await nextEmployeeNumber(client)
    const { rows } = await client.query(
      `INSERT INTO employees (user_id, employee_number, first_name, last_name, national_id, kra_pin, nssf_number, sha_number,
       date_of_birth, gender, phone, personal_email, physical_address, department_id, business_unit_id, job_title,
       reports_to_id, employment_type, hire_date, bank_name, bank_account_number, bank_branch,
       next_of_kin_name, next_of_kin_phone, next_of_kin_relationship, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26) RETURNING *`,
      [body.userId, empNum, body.firstName, body.lastName, body.nationalId, body.kraPin, body.nssfNumber, body.shaNumber,
        body.dateOfBirth, body.gender, body.phone, body.personalEmail, body.physicalAddress, body.departmentId, body.businessUnitId,
        body.jobTitle, body.reportsToId, body.employmentType ?? 'permanent', body.hireDate ?? new Date().toISOString().slice(0, 10),
        body.bankName, body.bankAccountNumber, body.bankBranch, body.nextOfKinName, body.nextOfKinPhone, body.nextOfKinRelationship, req.user!.id],
    )
    if (body.basicSalary) {
      await client.query(
        `INSERT INTO employment_contracts (employee_id, contract_type, start_date, basic_salary, currency, allowances, status, created_by)
         VALUES ($1,$2,$3,$4,$5,$6,'active',$7)`,
        [rows[0].id, body.contractType ?? 'permanent', body.hireDate ?? new Date().toISOString().slice(0, 10),
          body.basicSalary, body.currency ?? 'KES', JSON.stringify(body.allowances ?? []), req.user!.id],
      )
    }
    const { rows: ltRows } = await client.query(`SELECT id, default_days_per_year FROM leave_types`)
    const year = new Date().getFullYear()
    for (const lt of ltRows) {
      await client.query(
        `INSERT INTO leave_balances (employee_id, leave_type_id, year, allocated_days) VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING`,
        [rows[0].id, lt.id, year, lt.default_days_per_year],
      )
    }
    return rows[0]
  })
  res.status(201).json(result)
}))

router.get('/hr/employees', asyncHandler(async (req, res) => {
  const { department, business_unit, status, employment_type } = req.query
  let sql = `SELECT e.*, d.name AS department_name, m.first_name || ' ' || m.last_name AS manager_name
             FROM employees e LEFT JOIN departments d ON d.id = e.department_id
             LEFT JOIN employees m ON m.id = e.reports_to_id WHERE e.deleted_at IS NULL`
  const params: string[] = []
  if (department) { sql += ` AND e.department_id = $${params.length + 1}`; params.push(String(department)) }
  if (business_unit) { sql += ` AND e.business_unit_id = $${params.length + 1}`; params.push(String(business_unit)) }
  if (status) { sql += ` AND e.employment_status = $${params.length + 1}`; params.push(String(status)) }
  if (employment_type) { sql += ` AND e.employment_type = $${params.length + 1}`; params.push(String(employment_type)) }
  const { rows } = await query(sql, params)
  res.json({ data: rows.map((r) => stripSensitiveEmployeeFields(r, req.user!)) })
}))

router.get('/hr/employees/:id', asyncHandler(async (req, res) => {
  const { rows } = await query(`SELECT e.*, d.name AS department_name FROM employees e LEFT JOIN departments d ON d.id = e.department_id WHERE e.id = $1`, [req.params.id])
  if (!rows[0]) { res.status(404).json({ error: 'Not found' }); return }
  const { rows: contracts } = await query(`SELECT * FROM employment_contracts WHERE employee_id = $1 AND deleted_at IS NULL ORDER BY start_date DESC`, [req.params.id])
  const { rows: docs } = await query(`SELECT * FROM employee_documents WHERE employee_id = $1 AND deleted_at IS NULL`, [req.params.id])
  const { rows: assets } = await query(
    `SELECT asset_tag, name, category, status FROM assets WHERE current_holder_id = (SELECT user_id FROM employees WHERE id = $1) AND deleted_at IS NULL`,
    [req.params.id],
  )
  const { rows: leaveBal } = await query(
    `SELECT lb.*, lt.name AS leave_type_name FROM leave_balances lb JOIN leave_types lt ON lt.id = lb.leave_type_id WHERE lb.employee_id = $1`,
    [req.params.id],
  )
  let profile: Record<string, unknown> = { ...rows[0], contracts, documents: docs, assignedAssets: assets, leaveBalances: leaveBal }
  if (canViewSensitiveHrFields(req.user!)) {
    profile.contract = contracts[0]
  } else {
    profile = stripSensitiveEmployeeFields(profile, req.user!)
  }
  res.json(profile)
}))

router.patch('/hr/employees/:id', requireHrAccess, asyncHandler(async (req, res) => {
  const { jobTitle, departmentId, reportsToId, employmentStatus } = req.body
  const { rows } = await query(
    `UPDATE employees SET job_title = COALESCE($1,job_title), department_id = COALESCE($2,department_id),
     reports_to_id = COALESCE($3,reports_to_id), employment_status = COALESCE($4,employment_status), updated_at = NOW()
     WHERE id = $5 RETURNING *`,
    [jobTitle, departmentId, reportsToId, employmentStatus, req.params.id],
  )
  res.json(rows[0])
}))

router.post('/hr/employees/:id/documents', asyncHandler(async (req, res) => {
  const { documentType, fileUrl } = req.body
  const { rows } = await query(
    `INSERT INTO employee_documents (employee_id, document_type, file_url, uploaded_by) VALUES ($1,$2,$3,$4) RETURNING *`,
    [req.params.id, documentType, fileUrl, req.user!.id],
  )
  res.status(201).json(rows[0])
}))

router.post('/hr/employees/:id/offboard', requireHrAccess, asyncHandler(async (req, res) => {
  const { terminationType, lastWorkingDate, exitInterviewNotes } = req.body
  const checklist = [
    { item: 'Asset return (Supply Chain)', cleared: false },
    { item: 'IT access revocation', cleared: false },
    { item: 'Final settlement calculated', cleared: false },
  ]
  const { rows } = await query(
    `INSERT INTO offboarding_records (employee_id, termination_type, last_working_date, exit_interview_notes, clearance_checklist, created_by)
     VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
    [req.params.id, terminationType, lastWorkingDate, exitInterviewNotes, JSON.stringify(checklist), req.user!.id],
  )
  res.status(201).json(rows[0])
}))

router.patch('/hr/offboarding/:id/clearance-item', requireHrAccess, asyncHandler(async (req, res) => {
  const { itemIndex, clearedBy } = req.body
  const { rows: ob } = await query(`SELECT * FROM offboarding_records WHERE id = $1`, [req.params.id])
  const checklist = ob[0].clearance_checklist as { item: string; cleared: boolean; cleared_by?: string; cleared_at?: string }[]
  if (checklist[itemIndex]) {
    checklist[itemIndex].cleared = true
    checklist[itemIndex].cleared_by = clearedBy ?? req.user!.id
    checklist[itemIndex].cleared_at = new Date().toISOString()
  }
  const { rows } = await query(
    `UPDATE offboarding_records SET clearance_checklist = $1, updated_at = NOW() WHERE id = $2 RETURNING *`,
    [JSON.stringify(checklist), req.params.id],
  )
  res.json(rows[0])
}))

router.patch('/hr/offboarding/:id/finalize', requireRoles('admin', 'director'), asyncHandler(async (req, res) => {
  const { rows: ob } = await query(`SELECT * FROM offboarding_records WHERE id = $1`, [req.params.id])
  const checklist = ob[0].clearance_checklist as { cleared: boolean }[]
  if (!checklist.every((c) => c.cleared)) {
    res.status(400).json({ error: 'All clearance items must be signed off before finalizing' })
    return
  }
  await query(`UPDATE employees SET employment_status = 'terminated', termination_date = $1, updated_at = NOW() WHERE id = $2`, [ob[0].last_working_date, ob[0].employee_id])
  const { rows } = await query(`UPDATE offboarding_records SET updated_at = NOW() WHERE id = $1 RETURNING *`, [req.params.id])
  res.json(rows[0])
}))

// ─── 6B Payroll ─────────────────────────────────────────────────────────────

router.get('/hr/statutory-rates', requireRoles('admin', 'director'), asyncHandler(async (req, res) => {
  const date = String(req.query.date ?? new Date().toISOString().slice(0, 10))
  const rates = await loadStatutoryRates(date)
  res.json(rates)
}))

router.post('/hr/statutory-rates', requireRoles('admin', 'director'), asyncHandler(async (req, res) => {
  const { rateType, config, effectiveFrom, effectiveTo } = req.body
  const { rows } = await query(
    `INSERT INTO statutory_rate_tables (rate_type, config, effective_from, effective_to, set_by) VALUES ($1,$2,$3,$4,$5) RETURNING *`,
    [rateType, JSON.stringify(config), effectiveFrom, effectiveTo, req.user!.id],
  )
  res.status(201).json(rows[0])
}))

router.get('/hr/payroll-runs', requireRoles('admin', 'director'), asyncHandler(async (_req, res) => {
  const { rows } = await query(`SELECT * FROM payroll_runs WHERE deleted_at IS NULL ORDER BY period DESC`)
  res.json({ data: rows })
}))

router.post('/hr/payroll-runs', requireRoles('admin', 'director'), asyncHandler(async (req, res) => {
  const { period } = req.body
  const { rows } = await query(
    `INSERT INTO payroll_runs (period, created_by) VALUES ($1,$2) RETURNING *`,
    [period, req.user!.id],
  )
  res.status(201).json(rows[0])
}))

router.post('/hr/payroll-runs/:id/calculate', requireRoles('admin', 'director'), asyncHandler(async (req, res) => {
  const { rows: runRows } = await query(`SELECT * FROM payroll_runs WHERE id = $1`, [req.params.id])
  const run = runRows[0]
  if (!run || run.status === 'approved' || run.status === 'disbursed') {
    res.status(400).json({ error: 'Payroll run not eligible for calculation' })
    return
  }
  const periodDate = `${run.period}-01`
  const rates = await loadStatutoryRates(periodDate)

  await query(`DELETE FROM payslips WHERE payroll_run_id = $1`, [run.id])

  const { rows: employees } = await query(
    `SELECT e.*, ec.basic_salary, ec.allowances, ec.currency FROM employees e
     JOIN employment_contracts ec ON ec.employee_id = e.id AND ec.status = 'active' AND ec.deleted_at IS NULL
     WHERE e.employment_status = 'active' AND e.deleted_at IS NULL`,
  )

  let totals = { gross: 0, net: 0, paye: 0, nssf: 0, shif: 0, ahl: 0, nita: 0 }

  for (const emp of employees) {
    let casualPay = 0
    if (emp.employment_type === 'casual') {
      const { rows: casual } = await query(
        `SELECT SUM(hours_worked * hourly_rate) AS pay FROM casual_worker_hours
         WHERE employee_id = $1 AND approved_by IS NOT NULL`,
        [emp.id],
      )
      casualPay = parseFloat(String(casual[0]?.pay ?? 0))
    }

    const { rows: expenses } = await query(
      `SELECT SUM(amount) AS total FROM expense_claims WHERE employee_id = $1 AND status = 'approved' AND reimbursed_via_payroll = TRUE`,
      [emp.id],
    )
    const expenseBonus = parseFloat(String(expenses[0]?.total ?? 0))

    const allowances = (emp.allowances ?? []) as { type: string; amount: number; is_taxable?: boolean }[]
    const result = calculatePayslip({
      basicSalary: parseFloat(String(emp.basic_salary)) + expenseBonus,
      allowances,
      casualPay,
    }, rates)

    await query(
      `INSERT INTO payslips (payroll_run_id, employee_id, gross_pay, basic_salary, allowances, nssf_employee, nssf_employer,
       shif_employee, ahl_employee, ahl_employer, paye_before_relief, personal_relief, insurance_relief, paye_final,
       other_deductions, net_pay, currency, calculation_snapshot)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18)`,
      [run.id, emp.id, result.grossPay, result.basicSalary, JSON.stringify(result.allowances),
        result.nssfEmployee, result.nssfEmployer, result.shifEmployee, result.ahlEmployee, result.ahlEmployer,
        result.payeBeforeRelief, result.personalRelief, result.insuranceRelief, result.payeFinal,
        JSON.stringify(result.otherDeductions), result.netPay, emp.currency ?? 'KES', JSON.stringify(result.calculationSnapshot)],
    )

    totals.gross += result.grossPay
    totals.net += result.netPay
    totals.paye += result.payeFinal
    totals.nssf += result.nssfEmployee + result.nssfEmployer
    totals.shif += result.shifEmployee
    totals.ahl += result.ahlEmployee + result.ahlEmployer
    totals.nita += result.nitaEmployer
  }

  const [y, m] = run.period.split('-').map(Number)
  const dueDay = 9
  const dueDate = new Date(y, m, dueDay).toISOString().slice(0, 10)

  await query(`DELETE FROM statutory_remittances WHERE payroll_run_id = $1`, [run.id])
  for (const [type, amount] of [['paye', totals.paye], ['nssf', totals.nssf], ['shif', totals.shif], ['ahl', totals.ahl], ['nita', totals.nita]] as const) {
    await query(
      `INSERT INTO statutory_remittances (payroll_run_id, remittance_type, amount, due_date) VALUES ($1,$2,$3,$4)`,
      [run.id, type, amount, dueDate],
    )
  }

  const { rows: updated } = await query(
    `UPDATE payroll_runs SET status = 'calculated', total_gross = $1, total_net = $2, total_paye = $3,
     total_nssf = $4, total_shif = $5, total_ahl = $6, total_nita = $7, updated_at = NOW() WHERE id = $8 RETURNING *`,
    [totals.gross, totals.net, totals.paye, totals.nssf, totals.shif, totals.ahl, totals.nita, run.id],
  )
  res.json(updated[0])
}))

router.get('/hr/payroll-runs/:id', requireRoles('admin', 'director'), asyncHandler(async (req, res) => {
  const { rows: run } = await query(`SELECT * FROM payroll_runs WHERE id = $1`, [req.params.id])
  const { rows: payslips } = await query(
    `SELECT p.*, e.first_name, e.last_name, e.employee_number FROM payslips p JOIN employees e ON e.id = p.employee_id WHERE p.payroll_run_id = $1`,
    [req.params.id],
  )
  const { rows: remittances } = await query(`SELECT * FROM statutory_remittances WHERE payroll_run_id = $1`, [req.params.id])
  res.json({ ...run[0], payslips, remittances })
}))

router.patch('/hr/payroll-runs/:id/approve', requireRoles('admin', 'director'), asyncHandler(async (req, res) => {
  const { rows } = await query(
    `UPDATE payroll_runs SET status = 'approved', approved_by = $1, approved_at = NOW(), updated_at = NOW()
     WHERE id = $2 AND status = 'calculated' RETURNING *`,
    [req.user!.id, req.params.id],
  )
  if (!rows[0]) { res.status(400).json({ error: 'Run must be calculated first' }); return }
  res.json(rows[0])
}))

router.post('/hr/payroll-runs/:id/disburse', requireRoles('admin', 'director'), asyncHandler(async (req, res) => {
  const { rows: payslips } = await query(
    `SELECT p.net_pay, e.bank_name, e.bank_account_number, e.first_name, e.last_name FROM payslips p
     JOIN employees e ON e.id = p.employee_id WHERE p.payroll_run_id = $1`,
    [req.params.id],
  )
  const csv = ['Account Number,Bank,Name,Amount', ...payslips.map((p) =>
    `${p.bank_account_number ?? ''},${p.bank_name ?? ''},${p.first_name} ${p.last_name},${p.net_pay}`,
  )].join('\n')
  await query(
    `INSERT INTO payroll_bank_batch (payroll_run_id, bank_name, batch_reference, file_content) VALUES ($1,'Bulk CSV',$2,$3)`,
    [req.params.id, `BATCH-${Date.now()}`, csv],
  )
  const { rows } = await query(
    `UPDATE payroll_runs SET status = 'disbursed', disbursed_at = NOW(), updated_at = NOW() WHERE id = $1 AND status = 'approved' RETURNING *`,
    [req.params.id],
  )
  res.json({ run: rows[0], csvNote: 'Confirm bank batch format with Daniel/Lucky before production use', csvPreview: csv.split('\n').slice(0, 3) })
}))

router.get('/hr/payslips/employee/:employeeId', asyncHandler(async (req, res) => {
  const emp = await getEmployeeByUserId(req.user!.id)
  if (req.user!.role === 'staff' && emp?.id !== req.params.employeeId) {
    res.status(403).json({ error: 'Forbidden' })
    return
  }
  const { rows } = await query(
    `SELECT p.*, pr.period FROM payslips p JOIN payroll_runs pr ON pr.id = p.payroll_run_id
     WHERE p.employee_id = $1 ORDER BY pr.period DESC`,
    [req.params.employeeId],
  )
  res.json({ data: rows })
}))

router.get('/hr/statutory-remittances', requireRoles('admin', 'director'), asyncHandler(async (req, res) => {
  const { status } = req.query
  let sql = `SELECT sr.*, pr.period FROM statutory_remittances sr JOIN payroll_runs pr ON pr.id = sr.payroll_run_id WHERE 1=1`
  const params: string[] = []
  if (status) { sql += ` AND sr.status = $${params.length + 1}`; params.push(String(status)) }
  sql += ` ORDER BY sr.due_date`
  const { rows } = await query(sql, params)
  res.json({ data: rows })
}))

router.patch('/hr/statutory-remittances/:id/mark-remitted', requireRoles('admin', 'director'), asyncHandler(async (req, res) => {
  const { referenceNumber } = req.body
  const { rows } = await query(
    `UPDATE statutory_remittances SET status = 'remitted', remitted_at = NOW(), reference_number = $1 WHERE id = $2 RETURNING *`,
    [referenceNumber, req.params.id],
  )
  res.json(rows[0])
}))

// ─── 6C Leave ───────────────────────────────────────────────────────────────

router.get('/hr/leave-types', asyncHandler(async (_req, res) => {
  const { rows } = await query(`SELECT * FROM leave_types`)
  res.json({ data: rows })
}))

router.get('/hr/leave-balances/:employeeId', asyncHandler(async (req, res) => {
  const { rows } = await query(
    `SELECT lb.*, lt.name, (lb.allocated_days + lb.carried_forward_days - lb.used_days) AS balance_days
     FROM leave_balances lb JOIN leave_types lt ON lt.id = lb.leave_type_id WHERE lb.employee_id = $1`,
    [req.params.employeeId],
  )
  res.json({ data: rows })
}))

router.post('/hr/leave-applications', asyncHandler(async (req, res) => {
  const emp = await getEmployeeByUserId(req.user!.id)
  const employeeId = req.body.employeeId ?? emp?.id
  const { rows } = await query(
    `INSERT INTO leave_applications (employee_id, leave_type_id, start_date, end_date, days_requested, reason, supporting_document_url, created_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
    [employeeId, req.body.leaveTypeId, req.body.startDate, req.body.endDate, req.body.daysRequested, req.body.reason, req.body.supportingDocumentUrl, req.user!.id],
  )
  res.status(201).json(rows[0])
}))

router.get('/hr/leave-applications', asyncHandler(async (req, res) => {
  const { status, employee } = req.query
  let sql = `SELECT la.*, e.first_name, e.last_name, lt.name AS leave_type_name FROM leave_applications la
             JOIN employees e ON e.id = la.employee_id JOIN leave_types lt ON lt.id = la.leave_type_id WHERE 1=1`
  const params: string[] = []
  if (status) { sql += ` AND la.status = $${params.length + 1}`; params.push(String(status)) }
  if (employee) { sql += ` AND la.employee_id = $${params.length + 1}`; params.push(String(employee)) }
  const { rows } = await query(sql, params)
  res.json({ data: rows })
}))

router.patch('/hr/leave-applications/:id/approve', asyncHandler(async (req, res) => {
  const manager = await getEmployeeByUserId(req.user!.id)
  const { rows: app } = await query(`SELECT la.*, e.reports_to_id FROM leave_applications la JOIN employees e ON e.id = la.employee_id WHERE la.id = $1`, [req.params.id])
  if (manager && app[0].reports_to_id !== manager.id && req.user!.role !== 'director' && req.user!.role !== 'admin') {
    res.status(403).json({ error: 'Only direct manager can approve' })
    return
  }
  const { rows } = await query(
    `UPDATE leave_applications SET status = 'approved', approved_by = $1, action_at = NOW(), updated_at = NOW() WHERE id = $2 RETURNING *`,
    [manager?.id, req.params.id],
  )
  await query(
    `UPDATE leave_balances SET used_days = used_days + $1 WHERE employee_id = $2 AND leave_type_id = $3 AND year = EXTRACT(YEAR FROM CURRENT_DATE)::int`,
    [app[0].days_requested, app[0].employee_id, app[0].leave_type_id],
  )
  res.json(rows[0])
}))

router.patch('/hr/leave-applications/:id/reject', asyncHandler(async (req, res) => {
  const { rows } = await query(
    `UPDATE leave_applications SET status = 'rejected', action_at = NOW(), updated_at = NOW() WHERE id = $1 RETURNING *`,
    [req.params.id],
  )
  res.json(rows[0])
}))

router.get('/hr/leave-calendar', asyncHandler(async (req, res) => {
  const { department, from, to } = req.query
  let sql = `SELECT la.*, e.first_name, e.last_name, lt.name AS leave_type_name FROM leave_applications la
             JOIN employees e ON e.id = la.employee_id JOIN leave_types lt ON lt.id = la.leave_type_id
             WHERE la.status = 'approved'`
  const params: string[] = []
  if (department) { sql += ` AND e.department_id = $${params.length + 1}`; params.push(String(department)) }
  if (from) { sql += ` AND la.end_date >= $${params.length + 1}`; params.push(String(from)) }
  if (to) { sql += ` AND la.start_date <= $${params.length + 1}`; params.push(String(to)) }
  const { rows } = await query(sql, params)
  res.json({ data: rows })
}))

// ─── 6D Attendance ──────────────────────────────────────────────────────────

router.post('/hr/attendance/clock-in', asyncHandler(async (req, res) => {
  const emp = await getEmployeeByUserId(req.user!.id)
  if (!emp) { res.status(400).json({ error: 'No employee record' }); return }
  const today = new Date().toISOString().slice(0, 10)
  const { rows } = await query(
    `INSERT INTO attendance_records (employee_id, date, clock_in_time, status, method)
     VALUES ($1,$2,NOW(),'present',$3)
     ON CONFLICT (employee_id, date) DO UPDATE SET clock_in_time = NOW() RETURNING *`,
    [emp.id, today, req.body.method ?? 'web'],
  )
  res.json(rows[0])
}))

router.post('/hr/attendance/clock-out', asyncHandler(async (req, res) => {
  const emp = await getEmployeeByUserId(req.user!.id)
  const today = new Date().toISOString().slice(0, 10)
  const { rows } = await query(
    `UPDATE attendance_records SET clock_out_time = NOW(),
     hours_worked = EXTRACT(EPOCH FROM (NOW() - clock_in_time))/3600
     WHERE employee_id = $1 AND date = $2 RETURNING *`,
    [emp.id, today],
  )
  res.json(rows[0])
}))

router.get('/hr/attendance', asyncHandler(async (req, res) => {
  const { employee, department, from, to } = req.query
  let sql = `SELECT ar.*, e.first_name, e.last_name FROM attendance_records ar JOIN employees e ON e.id = ar.employee_id WHERE 1=1`
  const params: string[] = []
  if (employee) { sql += ` AND ar.employee_id = $${params.length + 1}`; params.push(String(employee)) }
  if (from) { sql += ` AND ar.date >= $${params.length + 1}`; params.push(String(from)) }
  if (to) { sql += ` AND ar.date <= $${params.length + 1}`; params.push(String(to)) }
  const { rows } = await query(sql, params)
  res.json({ data: rows })
}))

router.post('/hr/casual-hours', asyncHandler(async (req, res) => {
  const { employeeId, weekEndingDate, hoursWorked, hourlyRate } = req.body
  const { rows } = await query(
    `INSERT INTO casual_worker_hours (employee_id, week_ending_date, hours_worked, hourly_rate, created_by) VALUES ($1,$2,$3,$4,$5) RETURNING *`,
    [employeeId, weekEndingDate, hoursWorked, hourlyRate, req.user!.id],
  )
  res.status(201).json(rows[0])
}))

router.patch('/hr/casual-hours/:id/approve', requireRoles('admin', 'director', 'hod'), asyncHandler(async (req, res) => {
  const manager = await getEmployeeByUserId(req.user!.id)
  const { rows } = await query(
    `UPDATE casual_worker_hours SET approved_by = $1, approved_at = NOW() WHERE id = $2 RETURNING *`,
    [manager?.id, req.params.id],
  )
  res.json(rows[0])
}))

router.get('/hr/public-holidays', asyncHandler(async (_req, res) => {
  const { rows } = await query(`SELECT * FROM public_holidays ORDER BY date`)
  res.json({ data: rows })
}))

router.post('/hr/public-holidays', requireHrAccess, asyncHandler(async (req, res) => {
  const { name, date, appliesTo, businessUnitId } = req.body
  const { rows } = await query(
    `INSERT INTO public_holidays (name, date, applies_to, business_unit_id) VALUES ($1,$2,$3,$4) RETURNING *`,
    [name, date, appliesTo ?? 'all', businessUnitId],
  )
  res.status(201).json(rows[0])
}))

// ─── 6E Recruitment ─────────────────────────────────────────────────────────

router.get('/hr/job-postings', asyncHandler(async (req, res) => {
  const { status } = req.query
  let sql = `SELECT jp.*, (SELECT COUNT(*)::int FROM applicants a WHERE a.job_posting_id = jp.id) AS applicant_count
             FROM job_postings jp WHERE jp.deleted_at IS NULL`
  if (status) sql += ` AND jp.status = '${String(status)}'`
  const { rows } = await query(sql)
  res.json({ data: rows })
}))

router.post('/hr/job-postings', requireHrAccess, asyncHandler(async (req, res) => {
  const b = req.body
  const { rows } = await query(
    `INSERT INTO job_postings (title, department_id, business_unit_id, description, requirements, employment_type, status, posted_date, closing_date, created_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
    [b.title, b.departmentId, b.businessUnitId, b.description, b.requirements, b.employmentType, b.status ?? 'open', b.postedDate, b.closingDate, req.user!.id],
  )
  res.status(201).json(rows[0])
}))

router.get('/hr/applicants', asyncHandler(async (req, res) => {
  const { job_posting } = req.query
  let sql = `SELECT * FROM applicants WHERE 1=1`
  if (job_posting) sql += ` AND job_posting_id = '${String(job_posting)}'`
  const { rows } = await query(sql)
  res.json({ data: rows })
}))

router.patch('/hr/applicants/:id/stage', requireHrAccess, asyncHandler(async (req, res) => {
  const { rows } = await query(`UPDATE applicants SET stage = $1, updated_at = NOW() WHERE id = $2 RETURNING *`, [req.body.stage, req.params.id])
  res.json(rows[0])
}))

router.post('/hr/applicants/:id/hire', requireHrAccess, asyncHandler(async (req, res) => {
  const { rows: app } = await query(`SELECT * FROM applicants WHERE id = $1`, [req.params.id])
  const a = app[0]
  res.json({
    prefilled: { firstName: a.name.split(' ')[0], lastName: a.name.split(' ').slice(1).join(' '), phone: a.phone, personalEmail: a.email },
    message: 'Use POST /hr/employees with prefilled data to complete onboarding',
  })
}))

// ─── 6F Training ────────────────────────────────────────────────────────────

router.get('/hr/training-programs', asyncHandler(async (_req, res) => {
  const { rows } = await query(`SELECT * FROM training_programs ORDER BY title`)
  res.json({ data: rows })
}))

router.post('/hr/training-enrollments', requireHrAccess, asyncHandler(async (req, res) => {
  const { rows } = await query(
    `INSERT INTO training_enrollments (training_program_id, employee_id) VALUES ($1,$2) RETURNING *`,
    [req.body.trainingProgramId, req.body.employeeId],
  )
  res.status(201).json(rows[0])
}))

router.patch('/hr/training-enrollments/:id/complete', requireHrAccess, asyncHandler(async (req, res) => {
  const { rows } = await query(
    `UPDATE training_enrollments SET status = 'completed', completion_date = CURRENT_DATE, certificate_url = $1 WHERE id = $2 RETURNING *`,
    [req.body.certificateUrl, req.params.id],
  )
  res.json(rows[0])
}))

// ─── 6G Performance ─────────────────────────────────────────────────────────

router.post('/hr/appraisal-cycles', requireHrAccess, asyncHandler(async (req, res) => {
  const { rows } = await query(
    `INSERT INTO appraisal_cycles (name, start_date, end_date) VALUES ($1,$2,$3) RETURNING *`,
    [req.body.name, req.body.startDate, req.body.endDate],
  )
  res.status(201).json(rows[0])
}))

router.post('/hr/appraisals', asyncHandler(async (req, res) => {
  const manager = await getEmployeeByUserId(req.user!.id)
  const { rows: emp } = await query(`SELECT reports_to_id FROM employees WHERE id = $1`, [req.body.employeeId])
  const { rows } = await query(
    `INSERT INTO performance_appraisals (appraisal_cycle_id, employee_id, appraiser_id, goals)
     VALUES ($1,$2,$3,$4) RETURNING *`,
    [req.body.appraisalCycleId, req.body.employeeId, emp[0]?.reports_to_id ?? manager?.id, JSON.stringify(req.body.goals ?? [])],
  )
  res.status(201).json(rows[0])
}))

router.patch('/hr/appraisals/:id/submit', asyncHandler(async (req, res) => {
  const { rows } = await query(
    `UPDATE performance_appraisals SET status = 'submitted', overall_rating = $1, strengths = $2, areas_for_improvement = $3, bonus_recommendation = $4, updated_at = NOW()
     WHERE id = $5 RETURNING *`,
    [req.body.overallRating, req.body.strengths, req.body.areasForImprovement, JSON.stringify(req.body.bonusRecommendation), req.params.id],
  )
  res.json(rows[0])
}))

// ─── 6H Expense Claims ──────────────────────────────────────────────────────

router.post('/hr/expense-claims', asyncHandler(async (req, res) => {
  const emp = await getEmployeeByUserId(req.user!.id)
  const { rows } = await query(
    `INSERT INTO expense_claims (employee_id, category, amount, currency, description, receipt_url, reimbursed_via_payroll, created_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
    [emp.id, req.body.category, req.body.amount, req.body.currency ?? 'KES', req.body.description, req.body.receiptUrl, req.body.reimbursedViaPayroll ?? true, req.user!.id],
  )
  res.status(201).json(rows[0])
}))

router.get('/hr/expense-claims', asyncHandler(async (req, res) => {
  const { status } = req.query
  let sql = `SELECT ec.*, e.first_name, e.last_name FROM expense_claims ec JOIN employees e ON e.id = ec.employee_id WHERE 1=1`
  if (status) sql += ` AND ec.status = '${String(status)}'`
  const { rows } = await query(sql)
  res.json({ data: rows })
}))

router.patch('/hr/expense-claims/:id/approve', asyncHandler(async (req, res) => {
  const manager = await getEmployeeByUserId(req.user!.id)
  const result = await withTransaction(async (client) => {
    const { rows } = await client.query(
      `UPDATE expense_claims SET status = 'approved', approved_by = $1, approved_at = NOW() WHERE id = $2 RETURNING *`,
      [manager?.id, req.params.id],
    )
    const claim = rows[0]
    const { rows: emp } = await client.query(`SELECT user_id, department_id, business_unit_id FROM employees WHERE id = $1`, [claim.employee_id])
    const { rows: fin } = await client.query(
      `INSERT INTO expenses (description, amount, currency, amount_in_kes, category, business_unit_id, department_id, submitted_by, status, receipt_url, created_by)
       VALUES ($1,$2,$3,$2,$4,$5,$6,$7,'approved',$8,$7) RETURNING id`,
      [claim.description ?? claim.category, claim.amount, claim.currency, claim.category, emp[0].business_unit_id, emp[0].department_id, emp[0].user_id, claim.receipt_url],
    )
    await client.query(`UPDATE expense_claims SET finance_expense_id = $1 WHERE id = $2`, [fin[0].id, claim.id])
    return rows[0]
  })
  res.json(result)
}))

// ─── 6I Disciplinary ────────────────────────────────────────────────────────

router.post('/hr/disciplinary-records', requireHrAccess, asyncHandler(async (req, res) => {
  const issuer = await getEmployeeByUserId(req.user!.id)
  const result = await withTransaction(async (client) => {
    const { rows } = await client.query(
      `INSERT INTO disciplinary_records (employee_id, incident_date, category, description, action_taken, issued_by, document_url, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [req.body.employeeId, req.body.incidentDate, req.body.category, req.body.description, req.body.actionTaken, issuer?.id, req.body.documentUrl, req.user!.id],
    )
    await writeAuditLog(client, { tableName: 'disciplinary_records', recordId: rows[0].id, action: 'create', changedBy: req.user!.id, newValues: rows[0], ipAddress: req.ip })
    return rows[0]
  })
  res.status(201).json(result)
}))

router.get('/hr/disciplinary-records/:employeeId', requireHrAccess, asyncHandler(async (req, res) => {
  const { rows } = await query(`SELECT * FROM disciplinary_records WHERE employee_id = $1 AND deleted_at IS NULL`, [req.params.employeeId])
  res.json({ data: rows })
}))

// ─── HR Dashboard widget data ───────────────────────────────────────────────

router.get('/hr/dashboard', requireRoles('admin', 'director', 'hod'), asyncHandler(async (_req, res) => {
  const { rows: headcount } = await query(
    `SELECT d.name, COUNT(e.id)::int AS count FROM employees e JOIN departments d ON d.id = e.department_id
     WHERE e.employment_status = 'active' AND e.deleted_at IS NULL GROUP BY d.name`,
  )
  const { rows: payroll } = await query(`SELECT period, total_net, status FROM payroll_runs ORDER BY period DESC LIMIT 1`)
  const { rows: pendingLeave } = await query(`SELECT COUNT(*)::int AS count FROM leave_applications WHERE status = 'pending'`)
  const { rows: overdueRemit } = await query(
    `SELECT COUNT(*)::int AS count FROM statutory_remittances WHERE status = 'pending' AND due_date < CURRENT_DATE`,
  )
  const { rows: openDisciplinary } = await query(
    `SELECT COUNT(*)::int AS count FROM disciplinary_records WHERE status = 'active' AND deleted_at IS NULL`,
  )
  res.json({ headcount, latestPayroll: payroll[0], pendingLeaveApprovals: pendingLeave[0].count, overdueRemittances: overdueRemit[0].count, openDisciplinaryCases: openDisciplinary[0].count })
}))

export default router
