import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { PageHeader } from '@/components/shared/PageHeader'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { api } from '@/lib/api'
import { formatDate } from '@/lib/utils'
import { Link } from 'react-router-dom'

function durationSince(iso: string): string {
  const ms = Date.now() - new Date(iso).getTime()
  const h = Math.floor(ms / 3600000)
  const m = Math.floor((ms % 3600000) / 60000)
  return h > 0 ? `${h}h ${m}m` : `${m}m`
}

export function NetworkAlertsPage() {
  const qc = useQueryClient()
  const { data, isError } = useQuery({ queryKey: ['network-alerts'], queryFn: () => api.getNetworkAlerts({ resolved: 'false' }) })
  const resolve = useMutation({
    mutationFn: (id: string) => api.resolveNetworkAlert(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['network-alerts'] }),
  })

  const alerts = (data?.data ?? []) as Record<string, unknown>[]

  return (
    <div>
      <PageHeader title="Active Alerts Queue" description="Network faults — critical/major auto-create Help Desk tickets" />
      {isError && <p className="mb-4 text-sm text-warning">Connect API for live data.</p>}
      <div className="space-y-3">
        {alerts.map((a) => (
          <Card key={String(a.id)}>
            <CardContent className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="font-medium">{String(a.site_name)}</p>
                <div className="flex gap-2 mt-1">
                  <StatusBadge value={String(a.severity)} />
                  <span className="text-xs text-neutral-500 capitalize">{String(a.alert_type).replace('_', ' ')}</span>
                </div>
                <p className="text-xs text-neutral-400 mt-1">Triggered {formatDate(String(a.triggered_at))} · Duration {durationSince(String(a.triggered_at))}</p>
                {a.ticket_number != null && (
                  <Link to={`/helpdesk/tickets/${a.auto_created_ticket_id}`} className="text-xs text-primary mt-1 inline-block">
                    Ticket #{String(a.ticket_number)}
                  </Link>
                )}
              </div>
              <Button size="sm" onClick={() => resolve.mutate(String(a.id))}>Resolve</Button>
            </CardContent>
          </Card>
        ))}
        {alerts.length === 0 && <p className="text-sm text-neutral-500">No unresolved alerts.</p>}
      </div>
    </div>
  )
}
