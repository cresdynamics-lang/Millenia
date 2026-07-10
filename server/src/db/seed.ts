import bcrypt from 'bcryptjs'
import { query, withTransaction } from './pool.js'

const BUSINESS_UNITS = [
  { name: 'Telecom', code: 'TC' },
  { name: 'Power', code: 'PW' },
  { name: 'ICT', code: 'ICT' },
  { name: 'Civil Works', code: 'CW' },
  { name: 'Security & Safety', code: 'SS' },
  { name: 'Ebeneza Fiber', code: 'EF' },
]

const EXCHANGE_RATES = [
  { code: 'KES', rate: 1 },
  { code: 'USD', rate: 129.5 },
  { code: 'EUR', rate: 140.2 },
  { code: 'GBP', rate: 163.8 },
]

const SLA_POLICIES = [
  { priority: 'low', response: 48, resolution: 72 },
  { priority: 'medium', response: 24, resolution: 48 },
  { priority: 'high', response: 8, resolution: 24 },
  { priority: 'critical', response: 4, resolution: 8 },
]

const CHART_OF_ACCOUNTS = [
  { code: '1000', name: 'Cash', type: 'asset' },
  { code: '1100', name: 'Accounts Receivable', type: 'asset' },
  { code: '2200', name: 'VAT Payable', type: 'liability' },
  { code: '4000', name: 'Revenue', type: 'revenue' },
  { code: '5100', name: 'Office Expenses', type: 'expense' },
]

async function seed() {
  const passwordHash = await bcrypt.hash('demo', 10)

  await withTransaction(async (client) => {
    for (const bu of BUSINESS_UNITS) {
      await client.query(
        `INSERT INTO business_units (name, code) VALUES ($1, $2) ON CONFLICT (code) DO NOTHING`,
        [bu.name, bu.code],
      )
    }

    const { rows: buRows } = await client.query(`SELECT id, code FROM business_units`)
    const buMap = Object.fromEntries(buRows.map((r) => [r.code, r.id]))

    for (const dept of [
      { name: 'Telecom Operations', code: 'TC' },
      { name: 'Ebeneza Fiber ISP', code: 'EF' },
      { name: 'ICT Services', code: 'ICT' },
    ]) {
      await client.query(
        `INSERT INTO departments (name, business_unit_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
        [dept.name, buMap[dept.code]],
      )
    }

    const { rows: deptRows } = await client.query(`SELECT id, name FROM departments`)
    const telecomDept = deptRows.find((d) => d.name.includes('Telecom'))?.id
    const ispDept = deptRows.find((d) => d.name.includes('Ebeneza'))?.id

    const users = [
      { name: 'Daniel Ngobia', email: 'daniel@millenia.co.ke', role: 'director', dept: null },
      { name: 'Jane Wanjiku', email: 'hod@millenia.co.ke', role: 'hod', dept: telecomDept },
      { name: 'Peter Ochieng', email: 'staff@millenia.co.ke', role: 'staff', dept: ispDept },
    ]

    const userIds: Record<string, string> = {}
    for (const u of users) {
      const { rows } = await client.query(
        `INSERT INTO users (name, email, role, department_id, password_hash)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (email) DO UPDATE SET
           name = EXCLUDED.name,
           role = EXCLUDED.role,
           department_id = EXCLUDED.department_id,
           password_hash = EXCLUDED.password_hash,
           is_active = TRUE,
           deleted_at = NULL
         RETURNING id, email`,
        [u.name, u.email, u.role, u.dept, passwordHash],
      )
      userIds[u.email] = rows[0].id
    }

    for (const rate of EXCHANGE_RATES) {
      await client.query(
        `INSERT INTO exchange_rates (currency_code, rate_to_kes, source, effective_date, created_by)
         VALUES ($1, $2, 'manual', CURRENT_DATE, $3) ON CONFLICT (currency_code, effective_date) DO NOTHING`,
        [rate.code, rate.rate, userIds['daniel@millenia.co.ke']],
      )
    }

    for (const acc of CHART_OF_ACCOUNTS) {
      await client.query(
        `INSERT INTO chart_of_accounts (account_code, account_name, account_type, created_by)
         VALUES ($1, $2, $3, $4) ON CONFLICT (account_code) DO NOTHING`,
        [acc.code, acc.name, acc.type, userIds['daniel@millenia.co.ke']],
      )
    }

    for (const sla of SLA_POLICIES) {
      await client.query(
        `INSERT INTO sla_policies (priority, response_time_hours, resolution_time_hours, created_by)
         VALUES ($1, $2, $3, $4) ON CONFLICT (priority, business_unit_id) DO NOTHING`,
        [sla.priority, sla.response, sla.resolution, userIds['daniel@millenia.co.ke']],
      )
    }

    const { rows: planRows } = await client.query(
      `INSERT INTO service_plans (name, bandwidth_mbps, price, currency, created_by)
       VALUES ('Home Basic', 10, 2500, 'KES', $1),
              ('Business Standard', 50, 15000, 'KES', $1),
              ('Enterprise Premium', 200, 45000, 'KES', $1)
       ON CONFLICT DO NOTHING RETURNING id, name`,
      [userIds['daniel@millenia.co.ke']],
    )

    const { rows: customerRows } = await client.query(
      `INSERT INTO customers (name, type, phone, email, business_unit_id, department_id, created_by)
       VALUES ('Nairobi Tech Park', 'business', '254712345678', 'admin@ntp.co.ke', $1, $2, $3)
       ON CONFLICT DO NOTHING RETURNING id`,
      [buMap['EF'], ispDept, userIds['daniel@millenia.co.ke']],
    )

    if (customerRows[0] && planRows[1]) {
      const { rows: ispClientRows } = await client.query(
        `INSERT INTO isp_clients (name, phone, email, customer_id, account_number, installation_date, department_id, created_by)
         VALUES ('Nairobi Tech Park', '254712345678', 'admin@ntp.co.ke', $1, 'EF-00000001', CURRENT_DATE, $2, $3)
         ON CONFLICT (account_number) DO NOTHING RETURNING id`,
        [customerRows[0].id, ispDept, userIds['staff@millenia.co.ke']],
      )
      if (ispClientRows[0]) {
        await client.query(
          `INSERT INTO subscriptions (isp_client_id, service_plan_id, next_billing_date, created_by)
           VALUES ($1, $2, CURRENT_DATE + INTERVAL '1 month', $3) ON CONFLICT DO NOTHING`,
          [ispClientRows[0].id, planRows[1].id, userIds['daniel@millenia.co.ke']],
        )
      }
    }

    await client.query(
      `INSERT INTO knowledge_base_articles (title, content, category, is_published, created_by)
       VALUES ('How to reset your ISP router', '## Router Reset\n\n1. Press reset for 10 seconds.', 'ISP Support', TRUE, $1)
       ON CONFLICT DO NOTHING`,
      [userIds['staff@millenia.co.ke']],
    )

    // Phase 2 — Supply Chain sample data
    if (telecomDept) {
      await client.query(
        `INSERT INTO budget_holders (department_id, budget_category, budgeted_amount, currency, available_balance, fiscal_period, set_by, created_by)
         VALUES ($1, 'Office Supplies', 500000, 'KES', 500000, '2026-Q3', $2, $2),
                ($1, 'Field Equipment', 2000000, 'KES', 2000000, '2026-Q3', $2, $2)
         ON CONFLICT (department_id, budget_category, fiscal_period) DO NOTHING`,
        [telecomDept, userIds['daniel@millenia.co.ke']],
      )
      await client.query(
        `INSERT INTO suppliers (name, contact_person, phone, category, payment_terms, created_by)
         VALUES ('Huawei Kenya', 'Sales Team', '+254700000100', 'Telecom Equipment', 'Net 30', $1)
         ON CONFLICT DO NOTHING`,
        [userIds['daniel@millenia.co.ke']],
      )
      await client.query(
        `INSERT INTO inventory_items (sku, name, category, quantity_on_hand, reorder_level, unit_cost, currency, business_unit_id, created_by)
         VALUES ('INV-001', 'Fiber Patch Cable 10m', 'Cables', 45, 20, 2500, 'KES', $1, $2),
                ('INV-002', 'Router TP-Link AC1200', 'Networking', 8, 10, 8500, 'KES', $1, $2)
         ON CONFLICT (sku) DO NOTHING`,
        [buMap['TC'], userIds['daniel@millenia.co.ke']],
      )
      await client.query(
        `INSERT INTO assets (asset_tag, name, category, purchase_value, currency, purchase_date, status, created_by)
         VALUES ('AST-TC-001', 'Fluke Network Tester', 'Test Equipment', 85000, 'KES', CURRENT_DATE, 'in_stock', $1)
         ON CONFLICT (asset_tag) DO NOTHING`,
        [userIds['daniel@millenia.co.ke']],
      )
    }

    // Phase 2 — Projects sample data
    const { rows: projectRows } = await client.query(
      `INSERT INTO projects (name, description, business_unit_id, department_id, status, start_date, target_end_date, budget_amount, currency, project_manager_id, created_by)
       VALUES ('Nairobi Fiber Rollout', 'Metro fiber deployment Phase 1', $1, $2, 'active', CURRENT_DATE, CURRENT_DATE + INTERVAL '90 days', 5000000, 'KES', $3, $3)
       ON CONFLICT DO NOTHING RETURNING id`,
      [buMap['TC'], telecomDept, userIds['hod@millenia.co.ke']],
    )
    if (projectRows[0]) {
      const pid = projectRows[0].id
      await client.query(
        `INSERT INTO project_milestones (project_id, name, target_date, status, created_by)
         VALUES ($1, 'Site Survey Complete', CURRENT_DATE + INTERVAL '14 days', 'pending', $2),
                ($1, 'Cable Installation', CURRENT_DATE + INTERVAL '45 days', 'pending', $2)
         ON CONFLICT DO NOTHING`,
        [pid, userIds['hod@millenia.co.ke']],
      )
      await client.query(
        `INSERT INTO tasks (project_id, title, assigned_to, status, priority, due_date, department_id, created_by)
         VALUES ($1, 'Conduct site survey', $2, 'in_progress', 'high', CURRENT_DATE + INTERVAL '7 days', $3, $2),
                ($1, 'Procure fiber cables', $2, 'todo', 'medium', CURRENT_DATE + INTERVAL '21 days', $3, $2),
                ($1, 'Install junction boxes', $2, 'todo', 'medium', CURRENT_DATE + INTERVAL '30 days', $3, $2)
         ON CONFLICT DO NOTHING`,
        [pid, userIds['staff@millenia.co.ke'], telecomDept],
      )
    }

    // Phase 2 — Sales Agents
    const { rows: agentUserRows } = await client.query(
      `INSERT INTO users (name, email, role, department_id, password_hash)
       VALUES ('James Kamau', 'agent@millenia.co.ke', 'staff', $1, $2)
       ON CONFLICT (email) DO UPDATE SET
         name = EXCLUDED.name,
         password_hash = EXCLUDED.password_hash,
         is_active = TRUE,
         deleted_at = NULL
       RETURNING id`,
      [telecomDept, passwordHash],
    )
    const agentUserId = agentUserRows[0]?.id
    if (agentUserId && buMap['TC']) {
      const { rows: agentRows } = await client.query(
        `INSERT INTO agents (user_id, business_unit_id, agent_type, territory, status, onboarded_at, created_by)
         VALUES ($1, $2, 'full_time', 'Nairobi Metro', 'active', NOW(), $3)
         ON CONFLICT DO NOTHING RETURNING id`,
        [agentUserId, buMap['TC'], userIds['daniel@millenia.co.ke']],
      )
      if (agentRows[0]) {
        await client.query(
          `INSERT INTO commission_structures (agent_id, product_category, model_type, config, created_by)
           VALUES ($1, 'Telecom', 'flat_percentage', '{"rate": 5}', $2)
           ON CONFLICT DO NOTHING`,
          [agentRows[0].id, userIds['daniel@millenia.co.ke']],
        )
        await client.query(
          `INSERT INTO agent_targets (agent_id, period, target_amount, achieved_amount, created_by)
           VALUES ($1, '2026-Q3', 2000000, 0, $2)
           ON CONFLICT (agent_id, period) DO NOTHING`,
          [agentRows[0].id, userIds['daniel@millenia.co.ke']],
        )
      }
      await client.query(
        `INSERT INTO lead_assignment_rules (business_unit_id, rule_type, config, priority_order, created_by)
         VALUES ($1, 'round_robin', '{}', 0, $2)
         ON CONFLICT DO NOTHING`,
        [buMap['TC'], userIds['daniel@millenia.co.ke']],
      )
    }

    // Phase 4 — Native HR
    await client.query(
      `UPDATE users SET hr_access = TRUE, bd_access = TRUE WHERE email IN ('daniel@millenia.co.ke', 'hod@millenia.co.ke')`,
    )
    if (telecomDept) {
      await client.query(`UPDATE departments SET hod_user_id = $1 WHERE id = $2`, [userIds['hod@millenia.co.ke'], telecomDept])
    }
    if (ispDept) {
      await client.query(`UPDATE departments SET hod_user_id = $1 WHERE id = $2`, [userIds['hod@millenia.co.ke'], ispDept])
    }

    let dirEmpId: string | null = null
    let hodEmpId: string | null = null
    let staffEmpId: string | null = null
    let agentEmpId: string | null = null

    if (telecomDept && buMap['TC']) {
      const { rows: dirEmp } = await client.query(
        `INSERT INTO employees (user_id, employee_number, first_name, last_name, department_id, business_unit_id, job_title, employment_status, employment_type, hire_date, kra_pin, nssf_number, sha_number, bank_name, bank_account_number, phone, created_by)
         VALUES ($1, 'EMP-0001', 'Daniel', 'Ngobia', NULL, $2, 'Managing Director', 'active', 'permanent', '2020-01-15', 'A001234567B', 'NSSF-DIR', 'SHA-DIR', 'KCB Bank', '1111222233', '+254700000001', $1)
         ON CONFLICT (employee_number) DO UPDATE SET first_name = EXCLUDED.first_name RETURNING id`,
        [userIds['daniel@millenia.co.ke'], buMap['TC']],
      )
      dirEmpId = dirEmp[0]?.id
      const { rows: hodEmp } = await client.query(
        `INSERT INTO employees (user_id, employee_number, first_name, last_name, department_id, business_unit_id, job_title, reports_to_id, employment_status, employment_type, hire_date, kra_pin, nssf_number, sha_number, bank_name, bank_account_number, phone, created_by)
         VALUES ($1, 'EMP-0002', 'Jane', 'Wanjiku', $2, $3, 'Head of Telecom', $4, 'active', 'permanent', '2021-03-01', 'A000000000A', 'NSSF001', 'SHA001', 'Equity Bank', '0123456789', '+254700000002', $1)
         ON CONFLICT (employee_number) DO UPDATE SET first_name = EXCLUDED.first_name RETURNING id`,
        [userIds['hod@millenia.co.ke'], telecomDept, buMap['TC'], dirEmpId],
      )
      hodEmpId = hodEmp[0]?.id
      const { rows: staffEmp } = await client.query(
        `INSERT INTO employees (user_id, employee_number, first_name, last_name, department_id, business_unit_id, job_title, reports_to_id, employment_status, employment_type, hire_date, kra_pin, bank_name, bank_account_number, phone, created_by)
         VALUES ($1, 'EMP-0003', 'Peter', 'Ochieng', $2, $3, 'ISP Technician', $4, 'active', 'permanent', '2022-06-15', 'A009876543C', 'Co-op Bank', '9988776655', '+254700000003', $1)
         ON CONFLICT (employee_number) DO UPDATE SET first_name = EXCLUDED.first_name RETURNING id`,
        [userIds['staff@millenia.co.ke'], ispDept, buMap['EF'], hodEmpId],
      )
      staffEmpId = staffEmp[0]?.id
      if (agentUserId) {
        const { rows: agEmp } = await client.query(
          `INSERT INTO employees (user_id, employee_number, first_name, last_name, department_id, business_unit_id, job_title, reports_to_id, employment_status, employment_type, hire_date, phone, created_by)
           VALUES ($1, 'EMP-0004', 'James', 'Kamau', $2, $3, 'Sales Agent', $4, 'active', 'permanent', '2023-01-10', '+254700000004', $5)
           ON CONFLICT (employee_number) DO UPDATE SET first_name = EXCLUDED.first_name RETURNING id`,
          [agentUserId, telecomDept, buMap['TC'], hodEmpId, userIds['daniel@millenia.co.ke']],
        )
        agentEmpId = agEmp[0]?.id
      }
      const salaryMap: Record<string, number> = {
        [dirEmpId ?? '']: 450000,
        [hodEmpId ?? '']: 180000,
        [staffEmpId ?? '']: 85000,
        [agentEmpId ?? '']: 65000,
      }
      for (const empId of [dirEmpId, hodEmpId, staffEmpId, agentEmpId].filter(Boolean)) {
        await client.query(
          `INSERT INTO employment_contracts (employee_id, contract_type, start_date, basic_salary, currency, allowances, status, created_by)
           VALUES ($1, 'permanent', CURRENT_DATE - INTERVAL '1 year', $2, 'KES', '[{"type":"Transport","amount":5000,"is_taxable":true}]', 'active', $3)
           ON CONFLICT DO NOTHING`,
          [empId, salaryMap[empId!], userIds['daniel@millenia.co.ke']],
        )
        const year = new Date().getFullYear()
        const { rows: ltRows } = await client.query(`SELECT id, default_days_per_year FROM leave_types`)
        for (const lt of ltRows) {
          if (lt.default_days_per_year > 0) {
            await client.query(
              `INSERT INTO leave_balances (employee_id, leave_type_id, year, allocated_days, used_days, carried_forward_days)
               VALUES ($1, $2, $3, $4, 0, 0) ON CONFLICT (employee_id, leave_type_id, year) DO NOTHING`,
              [empId, lt.id, year, lt.default_days_per_year],
            )
          }
        }
      }
    }

    // CRM — leads & opportunities for agent
    const { rows: leadRows } = await client.query(
      `INSERT INTO leads (name, phone, email, company, source, status, assigned_agent_id, business_unit_id, department_id, score, created_by)
       VALUES ('Safaricom Enterprise', '+254722000001', 'procurement@safaricom.co.ke', 'Safaricom PLC', 'referral', 'qualified', $1, $2, $3, 85, $4),
              ('Westlands Mall', '+254733000002', 'ops@westlandsmall.co.ke', 'Westlands Mall Ltd', 'website', 'contacted', $1, $2, $3, 60, $4),
              ('County Govt ICT', '+254711000003', 'ict@county.go.ke', 'County Government', 'cold_call', 'new', NULL, $2, $3, 40, $4)
       ON CONFLICT DO NOTHING RETURNING id`,
      [agentUserId ?? userIds['daniel@millenia.co.ke'], buMap['TC'], telecomDept, userIds['daniel@millenia.co.ke']],
    )
    if (leadRows[0]) {
      const { rows: oppRows } = await client.query(
        `INSERT INTO opportunities (lead_id, stage, value, currency, probability, expected_close_date, assigned_agent_id, business_unit_id, department_id, created_by)
         VALUES ($1, 'negotiation', 2500000, 'KES', 70, CURRENT_DATE + INTERVAL '30 days', $2, $3, $4, $5)
         RETURNING id`,
        [leadRows[0].id, agentUserId ?? userIds['daniel@millenia.co.ke'], buMap['TC'], telecomDept, userIds['daniel@millenia.co.ke']],
      )
      if (oppRows[0]) {
        await client.query(
          `INSERT INTO quotes (opportunity_id, quote_number, line_items, total_amount, currency, status, business_unit_id, department_id, created_by)
           VALUES ($1, 'QT-2026-0001', '[{"description":"Metro Fiber Link 1Gbps","qty":1,"unitPrice":2500000}]', 2500000, 'KES', 'sent', $2, $3, $4)
           ON CONFLICT (quote_number) DO NOTHING`,
          [oppRows[0].id, buMap['TC'], telecomDept, userIds['daniel@millenia.co.ke']],
        )
      }
    }

    // Finance — invoice for Nairobi Tech Park
    if (customerRows[0]) {
      await client.query(
        `INSERT INTO invoices (invoice_number, customer_id, business_unit_id, department_id, line_items, subtotal, tax_amount, total_amount, currency, amount_in_kes, status, due_date, created_by)
         VALUES ('INV-2026-0001', $1, $2, $3, '[{"description":"Business Standard — July 2026","qty":1,"unitPrice":15000}]', 15000, 2400, 17400, 'KES', 17400, 'sent', CURRENT_DATE + INTERVAL '14 days', $4)
         ON CONFLICT (invoice_number) DO NOTHING`,
        [customerRows[0].id, buMap['EF'], ispDept, userIds['daniel@millenia.co.ke']],
      )
    }

    // Helpdesk — tickets for Peter
    if (customerRows[0]) {
      await client.query(
        `INSERT INTO tickets (ticket_number, subject, description, category, priority, status, raised_by_customer_id, assigned_to, business_unit_id, department_id, created_by)
         VALUES ('TKT-2026-0001', 'Intermittent connectivity at NTP', 'Client reports drops every 2 hours during peak.', 'technical', 'high', 'in_progress', $1, $2, $3, $4, $2),
                ('TKT-2026-0002', 'Billing query — duplicate charge', 'Customer queried July statement.', 'billing', 'medium', 'open', $1, $2, $3, $4, $2)
         ON CONFLICT (ticket_number) DO NOTHING`,
        [customerRows[0].id, userIds['staff@millenia.co.ke'], buMap['EF'], ispDept],
      )
    }

    // Supply chain — requisition from Peter pending Jane approval
    const { rows: bhRows } = await client.query(
      `SELECT id FROM budget_holders WHERE department_id = $1 LIMIT 1`, [telecomDept],
    )
    if (bhRows[0] && telecomDept) {
      await client.query(
        `INSERT INTO requisitions (requisition_number, requested_by, department_id, budget_holder_id, items, total_estimated_amount, currency, status, hod_id, hod_action_deadline, created_by)
         VALUES ('REQ-2026-0001', $1, $2, $3, '[{"item":"Fiber splice kit","qty":2,"unitPrice":15000}]', 30000, 'KES', 'pending_hod', $4, NOW() + INTERVAL '2 days', $1)
         ON CONFLICT (requisition_number) DO NOTHING`,
        [userIds['staff@millenia.co.ke'], telecomDept, bhRows[0].id, userIds['hod@millenia.co.ke']],
      )
      await client.query(
        `UPDATE assets SET status = 'issued', current_holder_id = $1 WHERE asset_tag = 'AST-TC-001'`,
        [userIds['staff@millenia.co.ke']],
      )
    }

    // Projects — timesheet for Peter
    if (projectRows[0]) {
      await client.query(
        `INSERT INTO timesheets (user_id, project_id, date, hours_logged, description, status, created_by)
         VALUES ($1, $2, CURRENT_DATE - INTERVAL '1 day', 8, 'Site survey support', 'submitted', $1),
                ($1, $2, CURRENT_DATE - INTERVAL '2 days', 6, 'Cable routing planning', 'approved', $1)
         ON CONFLICT DO NOTHING`,
        [userIds['staff@millenia.co.ke'], projectRows[0].id],
      )
      await client.query(
        `UPDATE timesheets SET approved_by = $1, approved_at = NOW() WHERE status = 'approved' AND user_id = $2`,
        [userIds['hod@millenia.co.ke'], userIds['staff@millenia.co.ke']],
      )
    }

    // HR — leave application pending HOD approval
    const { rows: annualLt } = await client.query(`SELECT id FROM leave_types WHERE name = 'Annual' LIMIT 1`)
    if (staffEmpId && annualLt[0] && hodEmpId) {
      await client.query(
        `INSERT INTO leave_applications (employee_id, leave_type_id, start_date, end_date, days_requested, reason, status, created_by)
         VALUES ($1, $2, CURRENT_DATE + INTERVAL '14 days', CURRENT_DATE + INTERVAL '18 days', 5, 'Family event', 'pending', $3)
         ON CONFLICT DO NOTHING`,
        [staffEmpId, annualLt[0].id, userIds['staff@millenia.co.ke']],
      )
      await client.query(
        `INSERT INTO attendance_records (employee_id, date, clock_in_time, clock_out_time, hours_worked, status, method)
         VALUES ($1, CURRENT_DATE, CURRENT_DATE + TIME '08:00', CURRENT_DATE + TIME '17:00', 8, 'present', 'web'),
                ($1, CURRENT_DATE - 1, CURRENT_DATE - 1 + TIME '08:15', CURRENT_DATE - 1 + TIME '17:30', 8.25, 'present', 'web')
         ON CONFLICT (employee_id, date) DO NOTHING`,
        [staffEmpId],
      )
    }

    // HR — payroll run (calculated)
    const payrollPeriod = `2026-${String(new Date().getMonth() + 1).padStart(2, '0')}`
    const { rows: prRows } = await client.query(
      `INSERT INTO payroll_runs (period, status, total_gross, total_net, total_paye, total_nssf, total_shif, total_ahl, total_nita, currency, created_by)
       VALUES ($1, 'calculated', 780000, 620000, 95000, 46800, 21450, 23400, 150, 'KES', $2)
       ON CONFLICT (period) DO UPDATE SET status = EXCLUDED.status RETURNING id`,
      [payrollPeriod, userIds['daniel@millenia.co.ke']],
    )
    if (prRows[0] && hodEmpId) {
      await client.query(
        `INSERT INTO payslips (payroll_run_id, employee_id, gross_pay, basic_salary, nssf_employee, nssf_employer, shif_employee, ahl_employee, ahl_employer, paye_before_relief, personal_relief, paye_final, net_pay, currency, calculation_snapshot)
         VALUES ($1, $2, 185000, 180000, 10800, 10800, 5087, 2775, 2775, 42000, 2400, 39600, 127538, 'KES', '{"ratesVersion":"seed-2026"}')
         ON CONFLICT (payroll_run_id, employee_id) DO NOTHING`,
        [prRows[0].id, hodEmpId],
      )
      await client.query(
        `INSERT INTO statutory_remittances (payroll_run_id, remittance_type, amount, currency, due_date, status)
         VALUES ($1, 'paye', 95000, 'KES', DATE_TRUNC('month', CURRENT_DATE) + INTERVAL '1 month' + INTERVAL '8 days', 'pending'),
                ($1, 'nssf', 46800, 'KES', DATE_TRUNC('month', CURRENT_DATE) + INTERVAL '1 month' + INTERVAL '14 days', 'pending'),
                ($1, 'nita', 150, 'KES', DATE_TRUNC('month', CURRENT_DATE) + INTERVAL '1 month' + INTERVAL '8 days', 'pending')
         ON CONFLICT DO NOTHING`,
        [prRows[0].id],
      )
    }

    // HR — recruitment & expense claim
    const { rows: jpRows } = await client.query(
      `INSERT INTO job_postings (title, department_id, business_unit_id, description, employment_type, status, posted_date, closing_date, created_by)
       VALUES ('Senior Network Engineer', $1, $2, 'Design and deploy metro fiber networks.', 'permanent', 'open', CURRENT_DATE, CURRENT_DATE + INTERVAL '30 days', $3)
       RETURNING id`,
      [telecomDept, buMap['TC'], userIds['daniel@millenia.co.ke']],
    )
    if (jpRows[0]) {
      await client.query(
        `INSERT INTO applicants (job_posting_id, name, phone, email, stage, rating, notes)
         VALUES ($1, 'Grace Muthoni', '+254722111222', 'grace@email.com', 'interview', 4, 'Strong CCNA, 5 yrs fiber experience')`,
        [jpRows[0].id],
      )
    }
    if (staffEmpId && hodEmpId) {
      await client.query(
        `INSERT INTO expense_claims (employee_id, category, amount, currency, description, claim_date, status, approved_by, reimbursed_via_payroll, created_by)
         VALUES ($1, 'Transport', 3500, 'KES', 'Client site visit — NTP troubleshooting', CURRENT_DATE - 3, 'approved', $2, TRUE, $3)
         ON CONFLICT DO NOTHING`,
        [staffEmpId, hodEmpId, userIds['staff@millenia.co.ke']],
      )
    }

    // Phase 3 — BD Pipeline
    if (buMap['TC']) {
      await client.query(
        `INSERT INTO partners (name, type, contact_person, business_unit_id, status, potential_revenue, potential_revenue_currency, investment_required, owner_id, created_by)
         VALUES ('East Africa Fiber JV Partners', 'jv', 'Dr. Kamau', $1, 'due_diligence', 15000000, 'KES', 5000000, $2, $2)
         ON CONFLICT DO NOTHING`,
        [buMap['TC'], userIds['daniel@millenia.co.ke']],
      )
    }

    // Phase 3 — Marketing
    const { rows: campaignRows } = await client.query(
      `INSERT INTO campaigns (name, business_unit_id, channel, status, start_date, budget_amount, created_by)
       VALUES ('Telecom Q3 Push', $1, 'linkedin', 'active', CURRENT_DATE, 200000, $2),
              ('Ebeneza Fiber Growth', $3, 'google_ads', 'active', CURRENT_DATE, 500000, $2)
       RETURNING id, business_unit_id`,
      [buMap['TC'], userIds['daniel@millenia.co.ke'], buMap['EF']],
    )
    for (const c of campaignRows) {
      await client.query(
        `INSERT INTO content_calendar_items (campaign_id, business_unit_id, title, content_type, scheduled_date, status, created_by)
         VALUES ($1, $2, 'Sample published post', 'post', CURRENT_DATE, 'published', $3)`,
        [c.id, c.business_unit_id, userIds['daniel@millenia.co.ke']],
      )
    }
    const period = `2026-M${String(new Date().getMonth() + 1).padStart(2, '0')}`
    for (const [code, target] of [['EF', 40], ['TC', 30], ['ICT', 15], ['PW', 8], ['CW', 4], ['SS', 3]] as const) {
      if (buMap[code]) {
        await client.query(
          `INSERT INTO marketing_effort_allocation (business_unit_id, period, effort_percent, target_percent, created_by)
           VALUES ($1, $2, 0, $3, $4) ON CONFLICT (business_unit_id, period) DO UPDATE SET target_percent = EXCLUDED.target_percent`,
          [buMap[code], period, target, userIds['daniel@millenia.co.ke']],
        )
      }
    }

    // Phase 3 — Network Monitoring
    const { rows: ispRows } = await client.query(`SELECT id, phone FROM isp_clients LIMIT 1`)
    await client.query(
      `INSERT INTO monitored_sites (name, site_type, isp_client_id, ip_address, location_description, is_active, created_by)
       VALUES ('NTP Core Router', 'client_connection', $1, '8.8.8.8', 'Nairobi Tech Park', TRUE, $2),
              ('EF Metro POP-1', 'core_infrastructure', NULL, '1.1.1.1', 'Westlands POP', TRUE, $2)
       ON CONFLICT DO NOTHING`,
      [ispRows[0]?.id ?? null, userIds['daniel@millenia.co.ke']],
    )

    console.log('\n═══════════════════════════════════════════════════════════')
    console.log('  MILLENIA BOS — SEED COMPLETE (password: demo for all)')
    console.log('═══════════════════════════════════════════════════════════')
    console.log('  daniel@millenia.co.ke  Director   — Operations, HR, BD, Finance, Settings')
    console.log('  hod@millenia.co.ke     HOD        — Team approvals, projects, supply chain, HR')
    console.log('  staff@millenia.co.ke   Staff      — ISP tickets, timesheets, leave, assets')
    console.log('  agent@millenia.co.ke   Agent      — Leads, commissions, sales dashboard')
    console.log('───────────────────────────────────────────────────────────')
    console.log('  Seeded: 4 employees, CRM leads/opps, invoice, 2 tickets, requisition,')
    console.log('  timesheets, leave app, payroll run, job posting, expense claim, assets')
    console.log('═══════════════════════════════════════════════════════════\n')
  })
}

seed().catch((err) => {
  console.error('Seed failed:', err)
  process.exit(1)
})
