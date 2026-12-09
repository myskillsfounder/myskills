import { useState } from 'react'
import { createFileRoute, Link, useRouter } from '@tanstack/react-router'
import { AuthError, signIn } from '@/lib/auth'
import { requireGuestForStaff } from '@/lib/guards'
import { TextField } from '@/components/auth/TextField'
import { ShieldCheck } from 'lucide-react'
import { Button } from '@/components/ui'

/**
 * Headquarters' own sign-in, deliberately not the main site's /login: the
 * team's accounts never need the student sign-up, Google OAuth or
 * onboarding. This page only does email + password; /hq then sends each
 * person to their desk.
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
    <div className="flex min-h-screen flex-col bg-ink-50">
      <header className="mx-auto flex w-full max-w-6xl items-center gap-2.5 px-6 py-5">
        <span className="font-display text-xl font-semibold tracking-tight text-ink-900">MySkills</span>
        <span className="rounded-full bg-ink-900 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-white">Headquarters</span>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 pb-16 pt-4">
        <div className="w-full max-w-md">
          <section className="card p-8 shadow-e2 sm:p-10">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
              <ShieldCheck size={22} />
            </span>
            <h1 className="mt-5 font-display text-3xl font-semibold tracking-tight text-ink-900">Sign in to Headquarters</h1>
            <p className="mt-2 text-sm leading-relaxed text-ink-600">For the MySkills team. Use your @myskills.org.in email.</p>

            <form onSubmit={handleSubmit} noValidate className="mt-8 space-y-5">
              <TextField
                label="Work email"
                type="email"
                autoComplete="email"
                placeholder="name@myskills.org.in"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                error={errors.email}
              />
              <div>
                <TextField
                  label="Password"
                  passwordToggle
                  autoComplete="current-password"
                  placeholder="Your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  error={errors.password}
                />
                <div className="mt-2 text-right">
                  <Link to="/forgot-password" className="text-sm font-medium text-brand-700 hover:text-brand-800">
                    Forgot your password?
                  </Link>
                </div>
              </div>

              {formError && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{formError}</p>}

              <Button type="submit" disabled={submitting} size="lg" full>
                {submitting ? 'Signing in…' : 'Sign in'}
              </Button>
            </form>
          </section>

          <p className="mt-6 text-center text-sm text-ink-500">
            Not on the MySkills team?{' '}
            <Link to="/" className="font-medium text-ink-700 hover:text-ink-900">
              Go to myskills.org.in
            </Link>
          </p>
        </div>
      </main>
    </div>
  )
}
