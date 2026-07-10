import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { PageHeader } from '@/components/shared/PageHeader'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { api } from '@/lib/api'

const RAG: Record<string, string> = {
  green: 'bg-success text-white', amber: 'bg-warning text-white', red: 'bg-destructive text-white', maintenance: 'bg-neutral-500 text-white',
}

export function NetworkStatusPage() {
  const navigate = useNavigate()
  const [typeFilter, setTypeFilter] = useState('')
  const { data, isError } = useQuery({ queryKey: ['network-status'], queryFn: () => api.getNetworkStatus() })
  const sites = (data?.data ?? []).filter((s) => !typeFilter || s.site_type === typeFilter) as Record<string, unknown>[]

  return (
    <div>
      <PageHeader title="Network Status Board" description="RAG status per monitored site — feeds Operations Dashboard in Phase 4">
        <select className="rounded-md border px-3 py-2 text-sm" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
          <option value="">All Types</option>
          {['client_connection', 'core_infrastructure', 'access_point'].map((t) => <option key={t} value={t}>{t.replace('_', ' ')}</option>)}
        </select>
      </PageHeader>
      {isError && <p className="mb-4 text-sm text-warning">Connect API for live data.</p>}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {sites.map((s) => (
          <Card key={String(s.id)} className="cursor-pointer" onClick={() => navigate(`/network/sites/${s.id}`)}>
            <CardContent className="pt-6 flex items-start justify-between">
              <div>
                <p className="font-semibold">{String(s.name)}</p>
                <p className="text-xs text-neutral-500 capitalize mt-1">{String(s.site_type).replace('_', ' ')}</p>
                {Boolean(s.underMaintenance) && <Badge variant="neutral" className="mt-2">Under Maintenance</Badge>}
                {Number(s.openAlerts) > 0 && <p className="text-xs text-destructive mt-1">{Number(s.openAlerts)} open alert(s)</p>}
              </div>
              <span className={`inline-flex h-10 w-10 items-center justify-center rounded-full text-xs font-bold uppercase ${RAG[String(s.rag)] ?? RAG.green}`}>
                {s.underMaintenance ? 'M' : String(s.rag).slice(0, 1)}
              </span>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}
