-- Millenia BOS Phase 4 — Module 6: Native HR (replaces FaidiHR integration)

ALTER TABLE users ADD COLUMN IF NOT EXISTS hr_access BOOLEAN NOT NULL DEFAULT FALSE;

CREATE TABLE IF NOT EXISTS employees (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id),
  employee_number VARCHAR(20) NOT NULL UNIQUE,
  first_name VARCHAR(100) NOT NULL,
  last_name VARCHAR(100) NOT NULL,
  national_id VARCHAR(20),
  kra_pin VARCHAR(20),
  nssf_number VARCHAR(30),
  sha_number VARCHAR(30),
  date_of_birth DATE,
  gender VARCHAR(20),
  phone VARCHAR(50),
  personal_email VARCHAR(255),
  physical_address TEXT,
  department_id UUID REFERENCES departments(id),
  business_unit_id UUID REFERENCES business_units(id),
  job_title VARCHAR(200),
  reports_to_id UUID REFERENCES employees(id),
  employment_status VARCHAR(20) NOT NULL DEFAULT 'active'
    CHECK (employment_status IN ('active', 'on_leave', 'suspended', 'terminated')),
  employment_type VARCHAR(20) NOT NULL DEFAULT 'permanent'
    CHECK (employment_type IN ('permanent', 'contract', 'casual', 'intern')),
  hire_date DATE NOT NULL DEFAULT CURRENT_DATE,
  termination_date DATE,
  bank_name VARCHAR(100),
  bank_account_number VARCHAR(50),
  bank_branch VARCHAR(100),
  next_of_kin_name VARCHAR(200),
  next_of_kin_phone VARCHAR(50),
  next_of_kin_relationship VARCHAR(50),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES users(id),
  deleted_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS employment_contracts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  contract_type VARCHAR(20) NOT NULL CHECK (contract_type IN ('permanent', 'fixed_term', 'casual')),
  start_date DATE NOT NULL,
  end_date DATE,
  basic_salary DECIMAL(18, 2) NOT NULL DEFAULT 0,
  currency VARCHAR(3) NOT NULL DEFAULT 'KES',
  allowances JSONB NOT NULL DEFAULT '[]',
  probation_end_date DATE,
  document_url TEXT,
  status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('draft', 'active', 'expired', 'terminated')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES users(id),
  deleted_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS employee_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  document_type VARCHAR(30) NOT NULL CHECK (document_type IN ('id_copy', 'certificate', 'contract', 'disciplinary_letter', 'other')),
  file_url TEXT NOT NULL,
  uploaded_by UUID NOT NULL REFERENCES users(id),
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS offboarding_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID NOT NULL REFERENCES employees(id),
  termination_type VARCHAR(30) NOT NULL CHECK (termination_type IN ('resignation', 'dismissal', 'redundancy', 'contract_end')),
  last_working_date DATE NOT NULL,
  exit_interview_notes TEXT,
  clearance_checklist JSONB NOT NULL DEFAULT '[]',
  final_settlement_amount DECIMAL(18, 2),
  final_settlement_currency VARCHAR(3) DEFAULT 'KES',
  final_settlement_status VARCHAR(20) DEFAULT 'pending' CHECK (final_settlement_status IN ('pending', 'paid')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES users(id),
  deleted_at TIMESTAMPTZ
);

-- Statutory rates (never hardcode in app logic)
CREATE TABLE IF NOT EXISTS statutory_rate_tables (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  rate_type VARCHAR(30) NOT NULL CHECK (rate_type IN (
    'paye_band', 'nssf', 'shif', 'ahl', 'nita', 'personal_relief', 'insurance_relief'
  )),
  config JSONB NOT NULL,
  effective_from DATE NOT NULL,
  effective_to DATE,
  set_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS payroll_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  period VARCHAR(10) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'calculated', 'approved', 'disbursed')),
  run_date DATE NOT NULL DEFAULT CURRENT_DATE,
  approved_by UUID REFERENCES users(id),
  approved_at TIMESTAMPTZ,
  disbursed_at TIMESTAMPTZ,
  total_gross DECIMAL(18, 2) DEFAULT 0,
  total_net DECIMAL(18, 2) DEFAULT 0,
  total_paye DECIMAL(18, 2) DEFAULT 0,
  total_nssf DECIMAL(18, 2) DEFAULT 0,
  total_shif DECIMAL(18, 2) DEFAULT 0,
  total_ahl DECIMAL(18, 2) DEFAULT 0,
  total_nita DECIMAL(18, 2) DEFAULT 0,
  currency VARCHAR(3) DEFAULT 'KES',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES users(id),
  deleted_at TIMESTAMPTZ,
  UNIQUE (period)
);

CREATE TABLE IF NOT EXISTS payslips (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payroll_run_id UUID NOT NULL REFERENCES payroll_runs(id),
  employee_id UUID NOT NULL REFERENCES employees(id),
  gross_pay DECIMAL(18, 2) NOT NULL,
  basic_salary DECIMAL(18, 2) NOT NULL,
  allowances JSONB NOT NULL DEFAULT '[]',
  nssf_employee DECIMAL(18, 2) NOT NULL DEFAULT 0,
  nssf_employer DECIMAL(18, 2) NOT NULL DEFAULT 0,
  shif_employee DECIMAL(18, 2) NOT NULL DEFAULT 0,
  ahl_employee DECIMAL(18, 2) NOT NULL DEFAULT 0,
  ahl_employer DECIMAL(18, 2) NOT NULL DEFAULT 0,
  paye_before_relief DECIMAL(18, 2) NOT NULL DEFAULT 0,
  personal_relief DECIMAL(18, 2) NOT NULL DEFAULT 0,
  insurance_relief DECIMAL(18, 2) NOT NULL DEFAULT 0,
  paye_final DECIMAL(18, 2) NOT NULL DEFAULT 0,
  other_deductions JSONB NOT NULL DEFAULT '[]',
  net_pay DECIMAL(18, 2) NOT NULL,
  currency VARCHAR(3) DEFAULT 'KES',
  pdf_url TEXT,
  calculation_snapshot JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (payroll_run_id, employee_id)
);

CREATE TABLE IF NOT EXISTS statutory_remittances (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payroll_run_id UUID NOT NULL REFERENCES payroll_runs(id),
  remittance_type VARCHAR(20) NOT NULL CHECK (remittance_type IN ('paye', 'nssf', 'shif', 'ahl', 'nita')),
  amount DECIMAL(18, 2) NOT NULL,
  currency VARCHAR(3) DEFAULT 'KES',
  due_date DATE NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'remitted')),
  remitted_at TIMESTAMPTZ,
  reference_number VARCHAR(100),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS payroll_bank_batch (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payroll_run_id UUID NOT NULL REFERENCES payroll_runs(id),
  bank_name VARCHAR(100),
  batch_reference VARCHAR(100),
  status VARCHAR(20) DEFAULT 'generated' CHECK (status IN ('generated', 'submitted', 'confirmed')),
  generated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  file_content TEXT
);

CREATE TABLE IF NOT EXISTS leave_types (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(50) NOT NULL UNIQUE,
  default_days_per_year INTEGER NOT NULL DEFAULT 0,
  is_paid BOOLEAN NOT NULL DEFAULT TRUE,
  requires_document BOOLEAN NOT NULL DEFAULT FALSE,
  carry_forward_allowed BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS leave_balances (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID NOT NULL REFERENCES employees(id),
  leave_type_id UUID NOT NULL REFERENCES leave_types(id),
  year INTEGER NOT NULL,
  allocated_days DECIMAL(5, 1) NOT NULL DEFAULT 0,
  used_days DECIMAL(5, 1) NOT NULL DEFAULT 0,
  carried_forward_days DECIMAL(5, 1) NOT NULL DEFAULT 0,
  UNIQUE (employee_id, leave_type_id, year)
);

CREATE TABLE IF NOT EXISTS leave_applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID NOT NULL REFERENCES employees(id),
  leave_type_id UUID NOT NULL REFERENCES leave_types(id),
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  days_requested DECIMAL(5, 1) NOT NULL,
  reason TEXT,
  supporting_document_url TEXT,
  status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'cancelled')),
  approved_by UUID REFERENCES employees(id),
  action_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS public_holidays (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(200) NOT NULL,
  date DATE NOT NULL,
  applies_to VARCHAR(20) NOT NULL DEFAULT 'all' CHECK (applies_to IN ('all', 'specific_business_unit')),
  business_unit_id UUID REFERENCES business_units(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (date, name)
);

CREATE TABLE IF NOT EXISTS attendance_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID NOT NULL REFERENCES employees(id),
  date DATE NOT NULL,
  clock_in_time TIMESTAMPTZ,
  clock_out_time TIMESTAMPTZ,
  hours_worked DECIMAL(5, 2),
  status VARCHAR(20) NOT NULL DEFAULT 'present'
    CHECK (status IN ('present', 'absent', 'half_day', 'on_leave', 'holiday')),
  method VARCHAR(30) DEFAULT 'web' CHECK (method IN ('web', 'mobile', 'manual_entry_by_hod')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (employee_id, date)
);

CREATE TABLE IF NOT EXISTS casual_worker_hours (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID NOT NULL REFERENCES employees(id),
  week_ending_date DATE NOT NULL,
  hours_worked DECIMAL(6, 2) NOT NULL,
  hourly_rate DECIMAL(18, 2) NOT NULL,
  currency VARCHAR(3) DEFAULT 'KES',
  approved_by UUID REFERENCES employees(id),
  approved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS job_postings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title VARCHAR(200) NOT NULL,
  department_id UUID REFERENCES departments(id),
  business_unit_id UUID REFERENCES business_units(id),
  description TEXT,
  requirements TEXT,
  employment_type VARCHAR(20),
  status VARCHAR(20) DEFAULT 'draft' CHECK (status IN ('draft', 'open', 'closed')),
  posted_date DATE,
  closing_date DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES users(id),
  deleted_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS applicants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_posting_id UUID NOT NULL REFERENCES job_postings(id),
  name VARCHAR(200) NOT NULL,
  phone VARCHAR(50),
  email VARCHAR(255),
  cv_url TEXT,
  cover_letter_url TEXT,
  stage VARCHAR(20) NOT NULL DEFAULT 'applied'
    CHECK (stage IN ('applied', 'screening', 'interview', 'offer', 'hired', 'rejected')),
  notes TEXT,
  rating INTEGER CHECK (rating BETWEEN 1 AND 5),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS interview_schedule (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  applicant_id UUID NOT NULL REFERENCES applicants(id),
  interview_date TIMESTAMPTZ NOT NULL,
  interviewers UUID[] NOT NULL DEFAULT '{}',
  interview_type VARCHAR(20) CHECK (interview_type IN ('phone', 'in_person', 'technical')),
  feedback JSONB NOT NULL DEFAULT '[]',
  outcome VARCHAR(20) DEFAULT 'pending' CHECK (outcome IN ('pending', 'pass', 'fail')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS training_programs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title VARCHAR(200) NOT NULL,
  provider VARCHAR(200),
  is_nita_accredited BOOLEAN NOT NULL DEFAULT FALSE,
  category VARCHAR(100),
  duration_days INTEGER,
  cost DECIMAL(18, 2),
  currency VARCHAR(3) DEFAULT 'KES',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS training_enrollments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  training_program_id UUID NOT NULL REFERENCES training_programs(id),
  employee_id UUID NOT NULL REFERENCES employees(id),
  status VARCHAR(20) DEFAULT 'enrolled' CHECK (status IN ('enrolled', 'in_progress', 'completed', 'dropped')),
  completion_date DATE,
  certificate_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS appraisal_cycles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(100) NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  status VARCHAR(20) DEFAULT 'open' CHECK (status IN ('open', 'closed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS performance_appraisals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  appraisal_cycle_id UUID NOT NULL REFERENCES appraisal_cycles(id),
  employee_id UUID NOT NULL REFERENCES employees(id),
  appraiser_id UUID REFERENCES employees(id),
  goals JSONB NOT NULL DEFAULT '[]',
  overall_rating INTEGER CHECK (overall_rating BETWEEN 1 AND 5),
  strengths TEXT,
  areas_for_improvement TEXT,
  employee_comments TEXT,
  status VARCHAR(20) DEFAULT 'draft' CHECK (status IN ('draft', 'submitted', 'acknowledged')),
  bonus_recommendation JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS expense_claims (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID NOT NULL REFERENCES employees(id),
  category VARCHAR(100) NOT NULL,
  amount DECIMAL(18, 2) NOT NULL,
  currency VARCHAR(3) DEFAULT 'KES',
  description TEXT,
  receipt_url TEXT,
  claim_date DATE NOT NULL DEFAULT CURRENT_DATE,
  status VARCHAR(20) DEFAULT 'submitted' CHECK (status IN ('submitted', 'approved', 'rejected', 'reimbursed')),
  approved_by UUID REFERENCES employees(id),
  approved_at TIMESTAMPTZ,
  reimbursed_via_payroll BOOLEAN NOT NULL DEFAULT TRUE,
  finance_expense_id UUID REFERENCES expenses(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS disciplinary_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID NOT NULL REFERENCES employees(id),
  incident_date DATE NOT NULL,
  category VARCHAR(30) NOT NULL CHECK (category IN ('misconduct', 'attendance', 'performance', 'policy_violation')),
  description TEXT NOT NULL,
  action_taken VARCHAR(30) NOT NULL CHECK (action_taken IN ('verbal_warning', 'written_warning', 'suspension', 'termination')),
  issued_by UUID NOT NULL REFERENCES employees(id),
  document_url TEXT,
  status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'resolved', 'appealed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES users(id),
  deleted_at TIMESTAMPTZ
);

CREATE INDEX idx_employees_department ON employees(department_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_employees_reports_to ON employees(reports_to_id);
CREATE INDEX idx_payslips_employee ON payslips(employee_id);
CREATE INDEX idx_leave_applications_status ON leave_applications(status);

-- Default statutory rates (Kenya mid-2026 — VERIFY against gazette before go-live)
INSERT INTO statutory_rate_tables (rate_type, config, effective_from)
SELECT 'paye_band', '{"bands":[{"min":0,"max":24000,"rate":0.10},{"min":24001,"max":32333,"rate":0.25},{"min":32334,"max":500000,"rate":0.30},{"min":500001,"max":800000,"rate":0.325},{"min":800001,"max":null,"rate":0.35}]}'::jsonb, '2026-01-01'
WHERE NOT EXISTS (SELECT 1 FROM statutory_rate_tables WHERE rate_type = 'paye_band' AND effective_from = '2026-01-01');

INSERT INTO statutory_rate_tables (rate_type, config, effective_from)
SELECT 'nssf', '{"employee_rate":0.06,"employer_rate":0.06,"pensionable_cap":108000}'::jsonb, '2026-01-01'
WHERE NOT EXISTS (SELECT 1 FROM statutory_rate_tables WHERE rate_type = 'nssf' AND effective_from = '2026-01-01');

INSERT INTO statutory_rate_tables (rate_type, config, effective_from)
SELECT 'shif', '{"rate":0.0275}'::jsonb, '2026-01-01'
WHERE NOT EXISTS (SELECT 1 FROM statutory_rate_tables WHERE rate_type = 'shif' AND effective_from = '2026-01-01');

INSERT INTO statutory_rate_tables (rate_type, config, effective_from)
SELECT 'ahl', '{"employee_rate":0.015,"employer_rate":0.015}'::jsonb, '2026-01-01'
WHERE NOT EXISTS (SELECT 1 FROM statutory_rate_tables WHERE rate_type = 'ahl' AND effective_from = '2026-01-01');

INSERT INTO statutory_rate_tables (rate_type, config, effective_from)
SELECT 'nita', '{"amount_per_employee":50}'::jsonb, '2026-01-01'
WHERE NOT EXISTS (SELECT 1 FROM statutory_rate_tables WHERE rate_type = 'nita' AND effective_from = '2026-01-01');

INSERT INTO statutory_rate_tables (rate_type, config, effective_from)
SELECT 'personal_relief', '{"amount":2400}'::jsonb, '2026-01-01'
WHERE NOT EXISTS (SELECT 1 FROM statutory_rate_tables WHERE rate_type = 'personal_relief' AND effective_from = '2026-01-01');

INSERT INTO statutory_rate_tables (rate_type, config, effective_from)
SELECT 'insurance_relief', '{"rate":0.15,"cap":5000}'::jsonb, '2026-01-01'
WHERE NOT EXISTS (SELECT 1 FROM statutory_rate_tables WHERE rate_type = 'insurance_relief' AND effective_from = '2026-01-01');

INSERT INTO leave_types (name, default_days_per_year, is_paid, requires_document, carry_forward_allowed) VALUES
  ('Annual', 21, TRUE, FALSE, TRUE),
  ('Sick', 14, TRUE, TRUE, FALSE),
  ('Maternity', 90, TRUE, TRUE, FALSE),
  ('Paternity', 14, TRUE, FALSE, FALSE),
  ('Compassionate', 5, TRUE, FALSE, FALSE),
  ('Unpaid', 0, FALSE, FALSE, FALSE),
  ('Study', 10, TRUE, FALSE, FALSE)
ON CONFLICT (name) DO NOTHING;

INSERT INTO public_holidays (name, date) VALUES
  ('New Year', '2026-01-01'),
  ('Labour Day', '2026-05-01'),
  ('Madaraka Day', '2026-06-01'),
  ('Mashujaa Day', '2026-10-20'),
  ('Jamhuri Day', '2026-12-12')
ON CONFLICT (date, name) DO NOTHING;
