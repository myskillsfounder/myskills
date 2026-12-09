import { useState } from 'react'
import { createFileRoute, Link, useRouter } from '@tanstack/react-router'
import { AuthError, signIn } from '@/lib/auth'
import { requireGuestForStaff } from '@/lib/guards'
import { TextField } from '@/components/auth/TextField'
import { Button } from '@/components/ui'

/**
 * Headquarters' own sign-in, deliberately not the main site's /login: for the
 * team (their @myskills.org.in accounts) and for partners (a login the team
 * added, set up at /hq/setup). Neither needs the student sign-up, Google
 * OAuth or onboarding; this page only does email + password. /hq then sends
 * each person to their desk: a team desk, or a partner's own.
 */
export const Route = createFileRoute('/hq/login')({
  beforeLoad: requireGuestForStaff,
  component: AdminLoginPage,
})

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function AdminLoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({})
  const [formError, setFormError] = useState<string>()
  const [submitting, setSubmitting] = useState(false)

  function validate() {
    const next: typeof errors = {}
    if (!EMAIL_RE.test(email)) next.email = 'Enter a valid email address.'
    if (!password) next.password = 'Enter your password.'
    setErrors(next)
    return Object.keys(next).length === 0
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setFormError(undefined)
    if (!validate()) return
    setSubmitting(true)
    try {
      await signIn({ email, password })
      router.navigate({ to: '/hq' })
    } catch (err) {
      if (err instanceof AuthError && err.field) {
        setErrors((prev) => ({ ...prev, [err.field!]: err.message }))
      } else {
        setFormError(err instanceof Error ? err.message : 'Something went wrong.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-ink-50 px-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center text-center">
          <span className="font-display text-2xl font-semibold tracking-tight text-ink-900">MySkills</span>
          <h1 className="mt-3 font-display text-xl font-semibold text-ink-900">Headquarters sign in</h1>
          <p className="mt-1 text-sm text-ink-600">For the MySkills team and our partners.</p>
        </div>

        <form onSubmit={handleSubmit} noValidate className="card space-y-4 p-6 shadow-sm">
          <TextField
            label="Email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={errors.email}
          />
          <TextField
            label="Password"
            passwordToggle
            autoComplete="current-password"
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={errors.password}
          />

          {formError && <p className="text-sm text-red-500">{formError}</p>}

          <Button type="submit" disabled={submitting} size="lg" full>
            {submitting ? 'Signing in…' : 'Sign in'}
          </Button>
        </form>

        <div className="mt-6 space-y-2 text-center text-sm text-ink-600">
          <p>
            <Link to="/forgot-password" className="font-semibold text-brand-700 hover:text-brand-800">
              Forgot your password?
            </Link>
          </p>
          <p>
            A partner signing in for the first time?{' '}
            <Link to="/hq/setup" className="font-semibold text-brand-700 hover:text-brand-800">
              Set up your login
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}
