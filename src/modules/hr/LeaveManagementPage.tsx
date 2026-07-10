import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { PageHeader } from '@/components/shared/PageHeader'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { api } from '@/lib/api'
import { formatDate } from '@/lib/utils'

export function LeaveManagementPage() {
  const qc = useQueryClient()
  const { data: pending } = useQuery({ queryKey: ['leave-pending'], queryFn: () => api.getLeaveApplications({ status: 'pending' }) })
  const approve = useMutation({
    mutationFn: (id: string) => api.approveLeaveApplication(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['leave-pending'] }),
  })

  const apps = (pending?.data ?? []) as Record<string, unknown>[]

  return (
    <div>
      <PageHeader title="Leave Management" description="Approver auto-derived from reports_to_id — no manual manager selection" />
      <h3 className="font-semibold mb-4">Pending Approvals</h3>
      <div className="space-y-2">
        {apps.map((a) => (
          <Card key={String(a.id)}><CardContent className="py-4 flex justify-between">
            <div>
              <p className="font-medium">{String(a.first_name)} {String(a.last_name)} — {String(a.leave_type_name)}</p>
              <p className="text-sm text-neutral-500">{formatDate(String(a.start_date))} to {formatDate(String(a.end_date))} ({String(a.days_requested)} days)</p>
            </div>
            <div className="flex gap-2 items-center">
              <StatusBadge value={String(a.status)} />
              <Button size="sm" onClick={() => approve.mutate(String(a.id))}>Approve</Button>
            </div>
          </CardContent></Card>
        ))}
        {apps.length === 0 && <p className="text-sm text-neutral-500">No pending leave applications.</p>}
      </div>
    </div>
  )
}
