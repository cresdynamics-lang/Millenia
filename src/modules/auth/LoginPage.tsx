import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useAuth } from '@/store/auth'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

const DEMO_ACCOUNTS = [
  { email: 'daniel@millenia.co.ke', role: 'Director', desc: 'Full access — Operations, HR, BD, Finance' },
  { email: 'hod@millenia.co.ke', role: 'HOD', desc: 'Team approvals, projects, supply chain' },
  { email: 'staff@millenia.co.ke', role: 'Staff', desc: 'ISP, helpdesk, tickets, timesheets' },
  { email: 'agent@millenia.co.ke', role: 'Sales Agent', desc: 'Commissions, leads, field dashboard' },
]

export function LoginPage() {
  const [email, setEmail] = useState('daniel@millenia.co.ke')
  const [password, setPassword] = useState('demo')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const { login } = useAuth()
  const navigate = useNavigate()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    const ok = await login(email, password)
    setLoading(false)
    if (ok) {
      if (email === 'agent@millenia.co.ke') navigate('/sales-agents/dashboard')
      else if (email === 'staff@millenia.co.ke') navigate('/helpdesk/tickets')
      else navigate('/operations')
    } else setError('Invalid email or password')
  }

  const fillDemo = (demoEmail: string) => {
    setEmail(demoEmail)
    setPassword('demo')
    setError('')
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden p-4">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_30%_20%,rgba(27,42,107,0.08),transparent_50%),radial-gradient(ellipse_at_70%_80%,rgba(200,30,44,0.06),transparent_45%)]" />
      <Card className="relative w-full max-w-lg neu-raised-lg border-0">
        <CardHeader className="text-center pb-2">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary text-2xl font-bold text-white shadow-[inset_3px_3px_6px_rgba(0,0,0,0.25),4px_4px_12px_rgba(27,42,107,0.35)]">
            M
          </div>
          <CardTitle className="text-2xl font-bold tracking-tight">Millenia BOS</CardTitle>
          <p className="text-sm text-neutral-500">Inspired Simplicity</p>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-neutral-700">Email</label>
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-neutral-700">Password</label>
              <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
            </div>
            {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-danger neu-inset-sm">{error}</p>}
            <Button type="submit" className="w-full" size="lg" disabled={loading}>
              {loading ? 'Signing in...' : 'Sign In'}
            </Button>
          </form>
          <div className="mt-4 text-center">
            <Link to="/forgot-password" className="text-sm font-medium text-primary hover:underline">
              Forgot password?
            </Link>
          </div>
          <div className="mt-6 neu-inset rounded-2xl p-4">
            <p className="mb-3 text-xs font-bold uppercase tracking-wider text-neutral-500">Demo accounts — password: demo</p>
            <div className="space-y-2">
              {DEMO_ACCOUNTS.map((a) => (
                <button
                  key={a.email}
                  type="button"
                  onClick={() => fillDemo(a.email)}
                  className="neu-raised-sm w-full rounded-xl px-3 py-2.5 text-left transition-all hover:neu-kpi-card"
                >
                  <p className="text-sm font-semibold text-neutral-900">{a.email}</p>
                  <p className="text-xs text-primary font-medium">{a.role}</p>
                  <p className="text-[11px] text-neutral-500 mt-0.5">{a.desc}</p>
                </button>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
