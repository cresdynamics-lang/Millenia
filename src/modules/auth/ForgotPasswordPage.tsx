import { Link } from 'react-router-dom'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'

export function ForgotPasswordPage() {
  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden p-4">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_30%_20%,rgba(27,42,107,0.08),transparent_50%)]" />
      <Card className="relative w-full max-w-md neu-raised-lg border-0">
        <CardHeader>
          <CardTitle className="text-xl font-bold">Reset Password</CardTitle>
          <p className="text-sm text-neutral-500">Enter your email to receive a reset link.</p>
        </CardHeader>
        <CardContent className="space-y-4">
          <Input type="email" placeholder="you@millenia.co.ke" />
          <Button className="w-full" size="lg">Send Reset Link</Button>
          <Link to="/login" className="block text-center text-sm font-medium text-primary hover:underline">
            Back to login
          </Link>
        </CardContent>
      </Card>
    </div>
  )
}
