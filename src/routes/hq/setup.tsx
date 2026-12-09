import { useState } from 'react'
import { createFileRoute, Link, useRouter } from '@tanstack/react-router'
import { AuthError, confirmLandsOn, confirmSignUp, resendCode, signIn, signInIfConfirmed, signUp } from '@/lib/auth'
import { requireGuestForStaff } from '@/lib/guards'
import { TextField } from '@/components/auth/TextField'
import { Button } from '@/components/ui'

/**
 * A partner sets up their login here (Paul, 9 Dec 2026: "the logins are given
 * to partners"). The team adds the partner's email in Partner logins, and the
 * email they get links here. They choose a password, confirm the code we
 * email, and land on their desk, which takes the access the team added for
 * that email (claim_partner_invites, docs/supabase-partner-logins.sql).
 *
 * Anyone can open this page, but a login nobody added opens nothing: the desk
 * says it isn't linked yet. It never asks what the person is or offers a
 * choice: the team decides that.
 */
export const Route = createFileRoute('/hq/setup')({
  beforeLoad: requireGuestForStaff,
  component: PartnerSetupPage,
})

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const SPECIAL_RE = /[\^$*.[\]{}()?"!@#%&/\\,><':;|_~`+=-]/
const LANDS = () => confirmLandsOn('/hq/partner')

type Errors = { name?: string; email?: string; password?: string; code?: string }

function PartnerSetupPage() {
  const router = useRouter()
  const [phase, setPhase] = useState<'form' | 'confirm'>('form')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [errors, setErrors] = useState<Errors>({})
  const [formError, setFormError] = useState<string>()
  const [notice, setNotice] = useState<string>()
  const [busy, setBusy] = useState(false)

  function applyError(err: unknown) {
    if (err instanceof AuthError && err.field) setErrors((p) => ({ ...p, [err.field!]: err.message }))
    else setFormError(err instanceof Error ? err.message : 'Something went wrong.')
  }

  async function handleSetUp(e: React.FormEvent) {
    e.preventDefault()
    setFormError(undefined)
    const next: Errors = {}
    if (!name.trim()) next.name = 'Enter your name.'
    if (!EMAIL_RE.test(email)) next.email = 'Enter the email the MySkills team used.'
    if (password.length < 8) next.password = 'Use at least 8 characters.'
    else if (!/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/[0-9]/.test(password) || !SPECIAL_RE.test(password))
      next.password = 'Include upper- and lower-case letters, a number, and a special character.'
    setErrors(next)
    if (Object.keys(next).length > 0) return
    setBusy(true)
    try {
      await signUp({ name, email, password, data: { partner_login: true }, redirectTo: LANDS() })
      setNotice(`We emailed ${email} a code. You can also use the link in that email.`)
      setPhase('confirm')
    } catch (err) {
      applyError(err)
    } finally {
      setBusy(false)
    }
  }

  async function handleConfirm(e: React.FormEvent) {
    e.preventDefault()
    setFormError(undefined)
    if (!/^\d{6,10}$/.test(code.trim())) {
      setErrors((p) => ({ ...p, code: 'Enter the code from your email.' }))
      return
    }
    setBusy(true)
    try {
      await confirmSignUp(email, code.trim())
      await signIn({ email, password })
      router.navigate({ to: '/hq/partner' })
    } catch (err) {
      applyError(err)
    } finally {
      setBusy(false)
    }
  }

  async function handleResend() {
    setFormError(undefined)
    setErrors((p) => ({ ...p, code: undefined }))
    try {
      if (await signInIfConfirmed(email, password)) {
        router.navigate({ to: '/hq/partner' })
        return
      }
      await resendCode(email, LANDS())
      setNotice(`New code sent to ${email}. Use the one in the newest email: earlier codes stop working.`)
      setCode('')
    } catch (err) {
      applyError(err)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-ink-50 px-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center text-center">
          <span className="font-display text-2xl font-semibold tracking-tight text-ink-900">MySkills</span>
          <h1 className="mt-3 font-display text-xl font-semibold text-ink-900">
            {phase === 'form' ? 'Set up your partner login' : 'Check your email'}
          </h1>
          <p className="mt-1 text-sm text-ink-600">
            {phase === 'form'
              ? 'Use the email address the MySkills team added for you.'
              : notice}
          </p>
        </div>

        {phase === 'form' ? (
          <form onSubmit={handleSetUp} noValidate className="card space-y-4 p-6 shadow-sm">
            <TextField label="Your name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} error={errors.name} />
            <TextField
              label="Email"
              type="email"
              autoComplete="email"
              placeholder="you@yourcompany.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              error={errors.email}
            />
            <TextField
              label="Choose a password"
              passwordToggle
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              error={errors.password}
            />
            {formError && <p className="text-sm text-red-500">{formError}</p>}
            <Button type="submit" disabled={busy} size="lg" full>
              {busy ? 'Setting up…' : 'Set up my login'}
            </Button>
          </form>
        ) : (
          <form onSubmit={handleConfirm} noValidate className="card space-y-4 p-6 shadow-sm">
            <TextField
              label="Code from the email"
              inputMode="numeric"
              autoComplete="one-time-code"
              placeholder="123456"
              maxLength={10}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
              error={errors.code}
            />
            {formError && <p className="text-sm text-red-500">{formError}</p>}
            <Button type="submit" disabled={busy} size="lg" full>
              {busy ? 'Checking…' : 'Open my desk'}
            </Button>
            <p className="text-center text-sm text-ink-600">
              Didn’t get it? Check Spam, then{' '}
              <button type="button" onClick={handleResend} className="font-semibold text-brand-700 hover:text-brand-800">
                send it again
              </button>
            </p>
          </form>
        )}

        <p className="mt-6 text-center text-sm text-ink-600">
          Already set up?{' '}
          <Link to="/hq/login" className="font-semibold text-brand-700 hover:text-brand-800">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  )
}
