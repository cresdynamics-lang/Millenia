-- Millenia BOS Phase 3 — Module 9: Marketing Operations

ALTER TABLE leads ADD COLUMN IF NOT EXISTS source_campaign_id UUID;

CREATE TABLE IF NOT EXISTS campaigns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(200) NOT NULL,
  business_unit_id UUID NOT NULL REFERENCES business_units(id),
  channel VARCHAR(30) NOT NULL CHECK (channel IN ('linkedin', 'email', 'whatsapp', 'google_ads', 'other')),
  status VARCHAR(20) NOT NULL DEFAULT 'planned' CHECK (status IN ('planned', 'active', 'completed')),
  start_date DATE,
  end_date DATE,
  budget_amount DECIMAL(18, 2),
  budget_currency VARCHAR(3) DEFAULT 'KES',
  actual_spend DECIMAL(18, 2) DEFAULT 0,
  actual_spend_currency VARCHAR(3) DEFAULT 'KES',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES users(id),
  deleted_at TIMESTAMPTZ
);

ALTER TABLE leads ADD CONSTRAINT fk_leads_source_campaign
  FOREIGN KEY (source_campaign_id) REFERENCES campaigns(id);

CREATE TABLE IF NOT EXISTS content_calendar_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID REFERENCES campaigns(id),
  business_unit_id UUID NOT NULL REFERENCES business_units(id),
  title VARCHAR(500) NOT NULL,
  content_type VARCHAR(20) NOT NULL CHECK (content_type IN ('post', 'email', 'article', 'ad')),
  scheduled_date DATE NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'idea' CHECK (status IN ('idea', 'draft', 'approved', 'published')),
  assigned_to UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES users(id),
  deleted_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS campaign_performance (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  metric_date DATE NOT NULL,
  impressions INTEGER DEFAULT 0,
  clicks INTEGER DEFAULT 0,
  leads_generated INTEGER DEFAULT 0,
  spend DECIMAL(18, 2) DEFAULT 0,
  currency VARCHAR(3) DEFAULT 'KES',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES users(id),
  deleted_at TIMESTAMPTZ,
  UNIQUE (campaign_id, metric_date)
);

CREATE TABLE IF NOT EXISTS brand_assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(200) NOT NULL,
  file_url TEXT NOT NULL,
  category VARCHAR(30) NOT NULL CHECK (category IN ('logo', 'template', 'imagery', 'guideline')),
  business_unit_id UUID REFERENCES business_units(id),
  uploaded_by UUID NOT NULL REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES users(id),
  deleted_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS marketing_effort_allocation (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_unit_id UUID NOT NULL REFERENCES business_units(id),
  period VARCHAR(20) NOT NULL,
  effort_percent DECIMAL(5, 2) NOT NULL DEFAULT 0,
  target_percent DECIMAL(5, 2) NOT NULL DEFAULT 0,
  actual_spend DECIMAL(18, 2) DEFAULT 0,
  currency VARCHAR(3) DEFAULT 'KES',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES users(id),
  deleted_at TIMESTAMPTZ,
  UNIQUE (business_unit_id, period)
);

CREATE INDEX idx_content_calendar_date ON content_calendar_items(scheduled_date) WHERE deleted_at IS NULL;
CREATE INDEX idx_campaigns_bu ON campaigns(business_unit_id) WHERE deleted_at IS NULL;
