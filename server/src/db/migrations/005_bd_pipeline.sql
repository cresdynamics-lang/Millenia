-- Millenia BOS Phase 3 — Module 8: BD Pipeline (isolated from CRM)

ALTER TABLE users ADD COLUMN IF NOT EXISTS bd_access BOOLEAN NOT NULL DEFAULT FALSE;

CREATE TABLE IF NOT EXISTS partners (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(200) NOT NULL,
  type VARCHAR(30) NOT NULL CHECK (type IN ('jv', 'distribution', 'reseller', 'supplier')),
  contact_person VARCHAR(200),
  phone VARCHAR(50),
  email VARCHAR(255),
  business_unit_id UUID NOT NULL REFERENCES business_units(id),
  status VARCHAR(30) NOT NULL DEFAULT 'identification' CHECK (status IN (
    'identification', 'initial_engagement', 'due_diligence', 'term_sheet',
    'negotiation', 'signed', 'active', 'dormant'
  )),
  potential_revenue DECIMAL(18, 2),
  potential_revenue_currency VARCHAR(3) DEFAULT 'KES',
  investment_required DECIMAL(18, 2),
  investment_currency VARCHAR(3) DEFAULT 'KES',
  owner_id UUID NOT NULL REFERENCES users(id),
  status_changed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES users(id),
  deleted_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS partnership_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id UUID NOT NULL REFERENCES partners(id) ON DELETE CASCADE,
  document_type VARCHAR(30) NOT NULL CHECK (document_type IN ('term_sheet', 'heads_of_agreement', 'nda', 'other')),
  file_url TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  approval_status VARCHAR(20) NOT NULL DEFAULT 'draft' CHECK (approval_status IN ('draft', 'under_review', 'approved')),
  uploaded_by UUID NOT NULL REFERENCES users(id),
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES users(id),
  deleted_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS equity_structures (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id UUID NOT NULL REFERENCES partners(id) ON DELETE CASCADE,
  partner_equity_percent DECIMAL(5, 2),
  millenia_equity_percent DECIMAL(5, 2),
  investment_amount DECIMAL(18, 2),
  currency VARCHAR(3) DEFAULT 'KES',
  governance_board_seats JSONB NOT NULL DEFAULT '[]',
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES users(id),
  deleted_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS jv_tracking (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id UUID NOT NULL REFERENCES partners(id) ON DELETE CASCADE,
  initiative_type VARCHAR(40) NOT NULL CHECK (initiative_type IN (
    'depot_discussion', 'reseller_arrangement', 'manufacturing_plant', 'land_acquisition'
  )),
  status VARCHAR(30) NOT NULL DEFAULT 'pending',
  target_date DATE,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES users(id),
  deleted_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS partner_communications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id UUID NOT NULL REFERENCES partners(id) ON DELETE CASCADE,
  type VARCHAR(20) NOT NULL CHECK (type IN ('meeting', 'call', 'email', 'site_visit')),
  summary TEXT NOT NULL,
  logged_by UUID NOT NULL REFERENCES users(id),
  communication_date DATE NOT NULL DEFAULT CURRENT_DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES users(id),
  deleted_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS partnership_renewals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id UUID NOT NULL REFERENCES partners(id) ON DELETE CASCADE,
  agreement_expiry_date DATE NOT NULL,
  renewal_status VARCHAR(20) NOT NULL DEFAULT 'upcoming' CHECK (renewal_status IN ('upcoming', 'notified', 'renewed', 'lapsed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES users(id),
  deleted_at TIMESTAMPTZ
);

CREATE INDEX idx_partners_status ON partners(status) WHERE deleted_at IS NULL;
CREATE INDEX idx_partners_owner ON partners(owner_id) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX idx_partnership_docs_version ON partnership_documents(partner_id, document_type, version) WHERE deleted_at IS NULL;
