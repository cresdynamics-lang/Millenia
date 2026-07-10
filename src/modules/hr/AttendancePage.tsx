import { useMutation, useQueryClient } from '@tanstack/react-query'
import { PageHeader } from '@/components/shared/PageHeader'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { api } from '@/lib/api'

export function AttendancePage() {
  const qc = useQueryClient()
  const clockIn = useMutation({ mutationFn: () => api.clockIn(), onSuccess: () => qc.invalidateQueries({ queryKey: ['attendance'] }) })
  const clockOut = useMutation({ mutationFn: () => api.clockOut(), onSuccess: () => qc.invalidateQueries({ queryKey: ['attendance'] }) })

  return (
    <div>
      <PageHeader title="Attendance" description="Web/mobile clock-in — no biometric hardware" />
      <Card className="max-w-md mx-auto">
        <CardContent className="pt-8 pb-8 text-center space-y-4">
          <p className="text-lg font-medium">{new Date().toLocaleDateString('en-KE', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
          <div className="flex gap-4 justify-center">
            <Button size="lg" onClick={() => clockIn.mutate()} disabled={clockIn.isPending}>Clock In</Button>
            <Button size="lg" variant="outline" onClick={() => clockOut.mutate()} disabled={clockOut.isPending}>Clock Out</Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
