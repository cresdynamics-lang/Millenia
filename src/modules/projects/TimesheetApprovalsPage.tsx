import { PageHeader } from '@/components/shared/PageHeader'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { useTimesheets, useApproveTimesheet } from '@/hooks/useProjects'

export function TimesheetApprovalsPage() {
  const { data, isError } = useTimesheets({ status: 'submitted' })
  const approve = useApproveTimesheet()
  const entries = (data?.data ?? []) as Record<string, unknown>[]

  return (
    <div>
      <PageHeader title="Timesheet Approvals" description="Review and approve submitted timesheets" />
      {isError && <p className="mb-4 text-sm text-warning">Connect API for live data.</p>}
      <div className="space-y-3">
        {entries.map((e) => (
          <Card key={String(e.id)}>
            <CardContent className="py-4 flex items-center justify-between">
              <div>
                <p className="font-medium">{String(e.project_name)}</p>
                <p className="text-sm text-neutral-500">{String(e.date)} — {String(e.hours_logged)} hours</p>
                {e.description != null && <p className="text-xs text-neutral-400 mt-1">{String(e.description)}</p>}
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge value={String(e.status)} />
                <Button size="sm" onClick={() => approve.mutate(String(e.id))}>Approve</Button>
              </div>
            </CardContent>
          </Card>
        ))}
        {entries.length === 0 && <p className="text-sm text-neutral-500">No timesheets awaiting approval.</p>}
      </div>
    </div>
  )
}
