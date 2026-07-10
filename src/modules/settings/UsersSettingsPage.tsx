import { PageHeader } from '@/components/shared/PageHeader'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { RequireRole } from '@/components/auth/RequireRole'

const DEMO_USERS = [
  { name: 'Daniel Ngobia', email: 'daniel@millenia.co.ke', role: 'Director', department: 'All' },
  { name: 'Jane Wanjiku', email: 'hod@millenia.co.ke', role: 'HOD', department: 'Telecom' },
  { name: 'Peter Ochieng', email: 'staff@millenia.co.ke', role: 'Staff', department: 'ISP' },
]

export function UsersSettingsPage() {
  return (
    <RequireRole roles={['admin', 'director']}>
      <div>
        <PageHeader title="Users & Roles" description="Manage user accounts and role assignments" action={{ label: '+ Add User', onClick: () => {} }} />
        <div className="space-y-3">
          {DEMO_USERS.map((u) => (
            <Card key={u.email}>
              <CardContent className="flex items-center justify-between pt-6">
                <div>
                  <p className="font-medium">{u.name}</p>
                  <p className="text-sm text-neutral-500">{u.email}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="primary">{u.role}</Badge>
                  <span className="text-sm text-neutral-500">{u.department}</span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </RequireRole>
  )
}
