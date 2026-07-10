-- Millenia BOS Phase 3 — Module 10: Network Monitoring (native, polling-based)

CREATE TABLE IF NOT EXISTS monitored_sites (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(200) NOT NULL,
  site_type VARCHAR(30) NOT NULL CHECK (site_type IN ('client_connection', 'core_infrastructure', 'access_point')),
  isp_client_id UUID REFERENCES isp_clients(id),
  ip_address VARCHAR(45),
  location_description TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES users(id),
  deleted_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS uptime_checks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  monitored_site_id UUID NOT NULL REFERENCES monitored_sites(id) ON DELETE CASCADE,
  check_timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  status VARCHAR(20) NOT NULL CHECK (status IN ('up', 'down', 'degraded')),
  latency_ms INTEGER,
  packet_loss_percent DECIMAL(5, 2)
);

CREATE TABLE IF NOT EXISTS network_alerts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  monitored_site_id UUID NOT NULL REFERENCES monitored_sites(id),
  severity VARCHAR(20) NOT NULL CHECK (severity IN ('critical', 'major', 'minor', 'warning')),
  alert_type VARCHAR(30) NOT NULL CHECK (alert_type IN ('down', 'degraded', 'high_latency', 'packet_loss')),
  triggered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at TIMESTAMPTZ,
  auto_created_ticket_id UUID REFERENCES tickets(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES users(id),
  deleted_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS maintenance_windows (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  monitored_site_id UUID REFERENCES monitored_sites(id),
  start_time TIMESTAMPTZ NOT NULL,
  end_time TIMESTAMPTZ NOT NULL,
  reason TEXT,
  suppress_alerts BOOLEAN NOT NULL DEFAULT TRUE,
  created_by UUID NOT NULL REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS client_outage_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  network_alert_id UUID NOT NULL REFERENCES network_alerts(id),
  isp_client_id UUID NOT NULL REFERENCES isp_clients(id),
  notification_method VARCHAR(20) NOT NULL CHECK (notification_method IN ('sms', 'whatsapp', 'email')),
  sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  message TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS external_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient VARCHAR(255) NOT NULL,
  channel VARCHAR(20) NOT NULL CHECK (channel IN ('sms', 'whatsapp', 'email')),
  message TEXT NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'sent', 'failed')),
  related_table VARCHAR(100),
  related_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_uptime_checks_site ON uptime_checks(monitored_site_id, check_timestamp DESC);
CREATE INDEX idx_network_alerts_open ON network_alerts(monitored_site_id) WHERE resolved_at IS NULL;
