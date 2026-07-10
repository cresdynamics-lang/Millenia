-- Millenia BOS Phase 2 — Module 5: Supply Chain
-- Acceptance-based asset tracking, requisitions, inventory (no RFID/QR/GPS)

CREATE TABLE IF NOT EXISTS budget_holders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  department_id UUID NOT NULL REFERENCES departments(id),
  budget_category VARCHAR(100) NOT NULL,
  budgeted_amount DECIMAL(18, 2) NOT NULL,
  currency VARCHAR(3) NOT NULL DEFAULT 'KES',
  available_balance DECIMAL(18, 2) NOT NULL,
  fiscal_period VARCHAR(20) NOT NULL,
  gl_account_id UUID REFERENCES chart_of_accounts(id),
  set_by UUID NOT NULL REFERENCES users(id),
  approved_by_director UUID REFERENCES users(id),
  pending_director_approval BOOLEAN NOT NULL DEFAULT FALSE,
  proposed_budgeted_amount DECIMAL(18, 2),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES users(id),
  deleted_at TIMESTAMPTZ,
  UNIQUE (department_id, budget_category, fiscal_period)
);

CREATE TABLE IF NOT EXISTS suppliers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(200) NOT NULL,
  contact_person VARCHAR(200),
  phone VARCHAR(50),
  email VARCHAR(255),
  address TEXT,
  category VARCHAR(100),
  payment_terms VARCHAR(100),
  performance_rating SMALLINT CHECK (performance_rating BETWEEN 1 AND 5),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES users(id),
  deleted_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS requisitions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  requisition_number VARCHAR(50) NOT NULL UNIQUE,
  requested_by UUID NOT NULL REFERENCES users(id),
  department_id UUID NOT NULL REFERENCES departments(id),
  budget_holder_id UUID NOT NULL REFERENCES budget_holders(id),
  items JSONB NOT NULL DEFAULT '[]',
  total_estimated_amount DECIMAL(18, 2) NOT NULL,
  currency VARCHAR(3) NOT NULL DEFAULT 'KES',
  status VARCHAR(30) NOT NULL DEFAULT 'pending_hod'
    CHECK (status IN ('pending_hod', 'approved', 'rejected', 'expired', 'po_generated')),
  hod_id UUID REFERENCES users(id),
  hod_action_at TIMESTAMPTZ,
  hod_action_deadline TIMESTAMPTZ NOT NULL,
  rejection_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES users(id),
  deleted_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS purchase_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  po_number VARCHAR(50) NOT NULL UNIQUE,
  requisition_id UUID NOT NULL REFERENCES requisitions(id),
  supplier_id UUID NOT NULL REFERENCES suppliers(id),
  line_items JSONB NOT NULL DEFAULT '[]',
  total_amount DECIMAL(18, 2) NOT NULL,
  currency VARCHAR(3) NOT NULL DEFAULT 'KES',
  status VARCHAR(30) NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'sent', 'partially_received', 'received', 'cancelled')),
  expected_delivery_date DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES users(id),
  deleted_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS inventory_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sku VARCHAR(50) NOT NULL UNIQUE,
  name VARCHAR(200) NOT NULL,
  category VARCHAR(100),
  quantity_on_hand DECIMAL(18, 2) NOT NULL DEFAULT 0,
  reorder_level DECIMAL(18, 2) NOT NULL DEFAULT 0,
  unit_cost DECIMAL(18, 2) NOT NULL DEFAULT 0,
  currency VARCHAR(3) NOT NULL DEFAULT 'KES',
  valuation_method VARCHAR(20) NOT NULL DEFAULT 'weighted_average'
    CHECK (valuation_method IN ('fifo', 'weighted_average')),
  business_unit_id UUID REFERENCES business_units(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES users(id),
  deleted_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS inventory_movements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  inventory_item_id UUID NOT NULL REFERENCES inventory_items(id),
  movement_type VARCHAR(20) NOT NULL CHECK (movement_type IN ('receipt', 'issue', 'adjustment')),
  quantity DECIMAL(18, 2) NOT NULL,
  reference_type VARCHAR(30),
  reference_id UUID,
  moved_by UUID NOT NULL REFERENCES users(id),
  moved_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES users(id),
  deleted_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  asset_tag VARCHAR(50) NOT NULL UNIQUE,
  name VARCHAR(200) NOT NULL,
  category VARCHAR(100),
  purchase_value DECIMAL(18, 2),
  currency VARCHAR(3) DEFAULT 'KES',
  purchase_date DATE,
  depreciation_method VARCHAR(50),
  current_value DECIMAL(18, 2),
  status VARCHAR(30) NOT NULL DEFAULT 'in_stock'
    CHECK (status IN ('in_stock', 'issued', 'under_maintenance', 'disposed')),
  current_holder_id UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES users(id),
  deleted_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS asset_transfers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  asset_id UUID NOT NULL REFERENCES assets(id),
  from_user_id UUID REFERENCES users(id),
  to_user_id UUID NOT NULL REFERENCES users(id),
  transfer_status VARCHAR(30) NOT NULL DEFAULT 'pending_acceptance'
    CHECK (transfer_status IN ('pending_acceptance', 'accepted', 'disputed')),
  initiated_by UUID NOT NULL REFERENCES users(id),
  initiated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  accepted_at TIMESTAMPTZ,
  dispute_reason TEXT,
  resolution_note TEXT,
  resolved_by UUID REFERENCES users(id),
  resolved_at TIMESTAMPTZ,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES users(id),
  deleted_at TIMESTAMPTZ
);

CREATE INDEX idx_requisitions_status ON requisitions(status) WHERE deleted_at IS NULL;
CREATE INDEX idx_requisitions_hod_deadline ON requisitions(hod_action_deadline) WHERE status = 'pending_hod';
CREATE INDEX idx_asset_transfers_to_user ON asset_transfers(to_user_id) WHERE transfer_status = 'pending_acceptance';
CREATE INDEX idx_inventory_low_stock ON inventory_items(quantity_on_hand, reorder_level) WHERE deleted_at IS NULL;
