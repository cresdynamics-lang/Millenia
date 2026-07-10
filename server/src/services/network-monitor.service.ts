import { exec } from 'child_process'
import { promisify } from 'util'
import { query, withTransaction } from '../db/pool.js'
import { config } from '../config.js'
import { createNetworkTicket } from './ticket.service.js'
import { notifyDirectorsCriticalAlert, sendExternalNotification } from './escalation.service.js'

const execAsync = promisify(exec)

type CheckStatus = 'up' | 'down' | 'degraded'

async function pingHost(ip: string): Promise<{ status: CheckStatus; latencyMs: number | null; packetLoss: number | null }> {
  if (!ip) return { status: 'down', latencyMs: null, packetLoss: null }
  try {
    const isWin = process.platform === 'win32'
    const cmd = isWin ? `ping -n 1 -w 2000 ${ip}` : `ping -c 1 -W 2 ${ip}`
    const { stdout } = await execAsync(cmd, { timeout: 5000 })
    const timeMatch = stdout.match(/time[=<]([\d.]+)\s*ms/i)
    const latencyMs = timeMatch ? Math.round(parseFloat(timeMatch[1])) : 50
    const { latencyWarningMs, latencyMajorMs } = config.network
    if (latencyMs >= latencyMajorMs) return { status: 'degraded', latencyMs, packetLoss: 0 }
    if (latencyMs >= latencyWarningMs) return { status: 'degraded', latencyMs, packetLoss: 0 }
    return { status: 'up', latencyMs, packetLoss: 0 }
  } catch {
    return { status: 'down', latencyMs: null, packetLoss: 100 }
  }
}

export async function isSiteInMaintenance(siteId: string): Promise<boolean> {
  const { rows } = await query(
    `SELECT 1 FROM maintenance_windows
     WHERE suppress_alerts = TRUE AND deleted_at IS NULL
       AND (monitored_site_id = $1 OR monitored_site_id IS NULL)
       AND start_time <= NOW() AND end_time >= NOW()
     LIMIT 1`,
    [siteId],
  )
  return rows.length > 0
}

async function handleAlertCreation(
  siteId: string,
  siteName: string,
  alertType: string,
  severity: 'critical' | 'major' | 'minor' | 'warning',
  ispClientId: string | null,
  ispPhone: string | null,
): Promise<void> {
  const { rows: existing } = await query(
    `SELECT id FROM network_alerts WHERE monitored_site_id = $1 AND alert_type = $2 AND resolved_at IS NULL`,
    [siteId, alertType],
  )
  if (existing[0]) return

  await withTransaction(async (client) => {
    const { rows: alertRows } = await client.query(
      `INSERT INTO network_alerts (monitored_site_id, severity, alert_type, created_by)
       VALUES ($1,$2,$3,NULL) RETURNING *`,
      [siteId, severity, alertType],
    )
    const alert = alertRows[0]

    if (severity === 'critical' || severity === 'major') {
      const ticketId = await createNetworkTicket(client, {
        siteName,
        alertType,
        severity,
        alertId: alert.id,
      })
      await client.query(
        `UPDATE network_alerts SET auto_created_ticket_id = $1, updated_at = NOW() WHERE id = $2`,
        [ticketId, alert.id],
      )
    }

    if (severity === 'critical') {
      await notifyDirectorsCriticalAlert(client, `Critical network alert: ${siteName} (${alertType})`, alert.id)
    }

    if (severity === 'critical' && ispClientId && ispPhone) {
      const msg = `Millenia Fiber: We are investigating a service issue affecting your connection. Reference: ${alert.id.slice(0, 8)}`
      await sendExternalNotification(client, {
        recipient: ispPhone,
        channel: 'sms',
        message: msg,
        relatedTable: 'network_alerts',
        relatedId: alert.id,
      })
      await client.query(
        `INSERT INTO client_outage_notifications (network_alert_id, isp_client_id, notification_method, message)
         VALUES ($1,$2,'sms',$3)`,
        [alert.id, ispClientId, msg],
      )
    }
  })
}

export async function evaluateAlertsForSite(siteId: string): Promise<void> {
  if (await isSiteInMaintenance(siteId)) return

  const { rows: siteRows } = await query(
    `SELECT ms.*, ic.phone AS client_phone FROM monitored_sites ms
     LEFT JOIN isp_clients ic ON ic.id = ms.isp_client_id
     WHERE ms.id = $1 AND ms.is_active = TRUE`,
    [siteId],
  )
  const site = siteRows[0]
  if (!site) return

  const limit = config.network.consecutiveDownForAlert
  const { rows: recent } = await query(
    `SELECT status, latency_ms, packet_loss_percent FROM uptime_checks
     WHERE monitored_site_id = $1 ORDER BY check_timestamp DESC LIMIT $2`,
    [siteId, limit],
  )

  if (recent.length >= limit && recent.every((r) => r.status === 'down')) {
    await handleAlertCreation(site.id, site.name, 'down', 'critical', site.isp_client_id, site.client_phone)
    return
  }

  const latest = recent[0]
  if (!latest) return

  if (latest.status === 'degraded') {
    const latency = latest.latency_ms ?? 0
    const loss = parseFloat(String(latest.packet_loss_percent ?? 0))
    const { latencyMajorMs, latencyWarningMs, packetLossMajorPct, packetLossWarningPct } = config.network

    if (latency >= latencyMajorMs || loss >= packetLossMajorPct) {
      await handleAlertCreation(site.id, site.name, latency >= latencyMajorMs ? 'high_latency' : 'packet_loss', 'major', site.isp_client_id, site.client_phone)
    } else if (latency >= latencyWarningMs || loss >= packetLossWarningPct) {
      await handleAlertCreation(site.id, site.name, latency >= latencyWarningMs ? 'high_latency' : 'packet_loss', 'warning', site.isp_client_id, site.client_phone)
    }
  }
}

export async function runUptimePolling(): Promise<number> {
  const { rows: sites } = await query(
    `SELECT id, ip_address FROM monitored_sites WHERE is_active = TRUE AND deleted_at IS NULL`,
  )
  let count = 0
  for (const site of sites) {
    const inMaint = await isSiteInMaintenance(site.id)
    const result = inMaint ? { status: 'up' as CheckStatus, latencyMs: null, packetLoss: null } : await pingHost(site.ip_address)
    await query(
      `INSERT INTO uptime_checks (monitored_site_id, status, latency_ms, packet_loss_percent)
       VALUES ($1,$2,$3,$4)`,
      [site.id, result.status, result.latencyMs, result.packetLoss],
    )
    if (!inMaint) await evaluateAlertsForSite(site.id)
    count++
  }
  return count
}

export async function computeUptimePercent(siteId: string, from: string, to: string): Promise<{ uptimePercent: number; incidents: unknown[] }> {
  const { rows } = await query(
    `SELECT status, check_timestamp FROM uptime_checks
     WHERE monitored_site_id = $1 AND check_timestamp >= $2 AND check_timestamp <= $3
     ORDER BY check_timestamp`,
    [siteId, from, to],
  )
  if (rows.length === 0) return { uptimePercent: 100, incidents: [] }
  const upCount = rows.filter((r) => r.status === 'up').length
  const uptimePercent = Math.round((upCount / rows.length) * 10000) / 100

  const { rows: incidents } = await query(
    `SELECT * FROM network_alerts WHERE monitored_site_id = $1
     AND triggered_at >= $2 AND triggered_at <= $3 ORDER BY triggered_at`,
    [siteId, from, to],
  )
  return { uptimePercent, incidents }
}
