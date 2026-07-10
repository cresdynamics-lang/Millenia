-- Millenia BOS Phase 2 — Module 7: Sales Agent Management

ALTER TABLE agents ADD COLUMN IF NOT EXISTS territory TEXT;
ALTER TABLE agents ADD COLUMN IF NOT EXISTS status VARCHAR(20) DEFAULT 'onboarding';
ALTER TABLE agents ADD COLUMN IF NOT EXISTS contract_url TEXT;
ALTER TABLE agents ADD COLUMN IF NOT EXISTS onboarded_at TIMESTAMPTZ;

DO $$ BEGIN
  ALTER TABLE agents DROP CONSTRAINT IF EXISTS agents_agent_type_check;
  ALTER TABLE agents ADD CONSTRAINT agents_agent_type_check
    CHECK (agent_type IN ('full_time', 'part_time', 'independent', 'reseller'));
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS commission_structures (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id UUID REFERENCES agents(id),
  product_category VARCHAR(100),
  model_type VARCHAR(30) NOT NULL CHECK (model_type IN (
    'flat_percentage', 'tiered_percentage', 'fixed_per_deal',
    'split', 'recurring', 'bonus_multiplier', 'team_pool'
  )),
  config JSONB NOT NULL DEFAULT '{}',
  effective_from DATE NOT NULL DEFAULT CURRENT_DATE,
  effective_to DATE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES users(id),
  deleted_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS commissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id UUID NOT NULL REFERENCES agents(id),
  opportunity_id UUID NOT NULL REFERENCES opportunities(id),
  commission_structure_id UUID NOT NULL REFERENCES commission_structures(id),
  base_amount DECIMAL(18, 2) NOT NULL,
  commission_amount DECIMAL(18, 2) NOT NULL,
  currency VARCHAR(3) NOT NULL DEFAULT 'KES',
  calculation_detail JSONB NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'calculated'
    CHECK (status IN ('calculated', 'disputed', 'approved', 'paid')),
  calculated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES users(id),
  deleted_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS commission_disputes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  commission_id UUID NOT NULL REFERENCES commissions(id),
  raised_by UUID NOT NULL REFERENCES users(id),
  reason TEXT NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved')),
  resolution_note TEXT,
  resolved_by UUID REFERENCES users(id),
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES users(id),
  deleted_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS commission_payouts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id UUID NOT NULL REFERENCES agents(id),
  period_start DATE NOT NULL,
  period_end DATE NOT NULL,
  total_amount DECIMAL(18, 2) NOT NULL,
  currency VARCHAR(3) NOT NULL DEFAULT 'KES',
  commission_ids UUID[] NOT NULL DEFAULT '{}',
  status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processed')),
  payment_id UUID REFERENCES payments(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES users(id),
  deleted_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS agent_targets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id UUID NOT NULL REFERENCES agents(id),
  period VARCHAR(20) NOT NULL,
  target_amount DECIMAL(18, 2) NOT NULL,
  currency VARCHAR(3) NOT NULL DEFAULT 'KES',
  achieved_amount DECIMAL(18, 2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES users(id),
  deleted_at TIMESTAMPTZ,
  UNIQUE (agent_id, period)
);

CREATE TABLE IF NOT EXISTS lead_assignment_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_unit_id UUID NOT NULL REFERENCES business_units(id),
  rule_type VARCHAR(30) NOT NULL CHECK (rule_type IN (
    'territory', 'round_robin', 'workload_balance', 'product_expertise'
  )),
  config JSONB NOT NULL DEFAULT '{}',
  priority_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES users(id),
  deleted_at TIMESTAMPTZ
);

CREATE INDEX idx_commissions_agent ON commissions(agent_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_commissions_opportunity ON commissions(opportunity_id);
