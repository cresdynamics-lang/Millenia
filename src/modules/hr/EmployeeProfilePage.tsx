import { useParams, Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { PageHeader } from '@/components/shared/PageHeader'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { api } from '@/lib/api'

export function EmployeeProfilePage() {
  const { id = '' } = useParams()
  const { data, isError } = useQuery({ queryKey: ['hr-employee', id], queryFn: () => api.getHrEmployee(id) })
  const e = data as Record<string, unknown> | undefined
  const assets = (e?.assignedAssets ?? []) as Record<string, unknown>[]

  return (
    <div>
      <PageHeader title={e ? `${e.first_name} ${e.last_name}` : 'Employee'} description={String(e?.job_title ?? '')}>
        <Link to="/hr/employees"><Button variant="outline" size="sm">Back</Button></Link>
      </PageHeader>
      {isError && <p className="mb-4 text-sm text-warning">Unable to load profile.</p>}
      {e && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card><CardContent className="pt-6 space-y-2 text-sm">
            <div className="flex justify-between"><span className="text-neutral-500">Status</span><StatusBadge value={String(e.employment_status)} /></div>
            <div className="flex justify-between"><span className="text-neutral-500">Department</span><span>{String(e.department_name)}</span></div>
            <div className="flex justify-between"><span className="text-neutral-500">KRA PIN</span><span>{String(e.kra_pin ?? '—')}</span></div>
            <p className="text-xs text-neutral-400 pt-2">Salary/bank visible to HR/Director only (field-level ACL)</p>
          </CardContent></Card>
          <Card><CardContent className="pt-6">
            <h3 className="font-semibold mb-2">Assigned Assets (Supply Chain)</h3>
            {assets.length === 0 ? <p className="text-sm text-neutral-500">No assets assigned.</p> : assets.map((a) => (
              <p key={String(a.asset_tag)} className="text-sm">{String(a.asset_tag)} — {String(a.name)}</p>
            ))}
          </CardContent></Card>
        </div>
      )}
    </div>
  )
}
