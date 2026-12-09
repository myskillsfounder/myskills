import { useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import {
  ArrowRight,
  Briefcase,
  Building2,
  Check,
  CheckCircle2,
  Compass,
  Globe,
  GraduationCap,
  HeartHandshake,
  Landmark,
  Loader2,
  Users,
  type LucideIcon,
} from 'lucide-react'
import { isPortalRole, PORTAL_ROLES, type PartnerDestination, type PortalRole } from '@/lib/portalAccess'
import { submitPartnerRequest } from '@/lib/partnerRequests'
import { errorMessage } from '@/lib/errors'
import { Input, Textarea } from '@/components/ui'

/**
 * Partner with MySkills: a request, not an account (Paul, 8 Dec 2026:
 * "Everything is handled by us … They can send us a request to partner with
 * us initially"). The partner says who they are, and the request goes to the
 * desk that works with them (Paul, 9 Dec: with Study in India and Study abroad,
 * colleges and education consultants are partners too): a college picks
 * whether it is in India or abroad, which decides the desk
 * (docs/supabase-partner-desks.sql).
 *
 * `?role=` only presets the choice; nothing personal is ever put in the address.
 */
export const Route = createFileRoute('/partner-with-us')({
  validateSearch: (s: Record<string, unknown>): { role?: PortalRole } => ({
    role: isPortalRole(s.role) ? s.role : undefined,
  }),
  component: PartnerRequestPage,
})

const ROLE_ICONS: Record<PortalRole, LucideIcon> = {
  college: Landmark,
  consultant: Globe,
  mentor: GraduationCap,
  wellness: HeartHandshake,
  guidance: Compass,
  internships: Briefcase,
  institutions: Building2,
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

// What partnering gives them, before they pick a kind (Paul, 9 Dec 2026).
const WHY = [
  'Your brand in front of students',
  'Listed alongside other edtech brands',
  'One MySkills team handles the rest',
]

const NEXT_STEPS = [
  'The MySkills team reads your request.',
  'We call or email you to talk it through.',
  'If it’s a fit, we work with you directly and handle the rest.',
]

const WHERE: { value: PartnerDestination; label: string }[] = [
  { value: 'india', label: 'In India' },
  { value: 'abroad', label: 'Outside India' },
]

type Errors = Partial<Record<'role' | 'destination' | 'name' | 'organisation' | 'email' | 'phone', string>>

function PartnerRequestPage() {
  const preset = Route.useSearch().role
  const [role, setRole] = useState<PortalRole | ''>(preset ?? '')
  const [destination, setDestination] = useState<PartnerDestination | null>(null)
  const [name, setName] = useState('')
  const [organisation, setOrganisation] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [message, setMessage] = useState('')
  const [errors, setErrors] = useState<Errors>({})
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)

  const info = PORTAL_ROLES.find((r) => r.value === role)
  // A field's message goes as soon as it is typed in.
  const clear = (k: keyof Errors) => setErrors((x) => (x[k] ? { ...x, [k]: undefined } : x))

  async function send(e: React.FormEvent) {
    e.preventDefault()
    const next: Errors = {}
    if (!role) next.role = 'Choose how you would like to work with us.'
    if (role === 'college' && !destination) next.destination = 'Choose where your college is.'
    if (!name.trim()) next.name = 'Enter your name.'
    if (info?.organisation && !organisation.trim()) next.organisation = `Enter the ${info.organisation.toLowerCase()}.`
    if (!EMAIL_RE.test(email.trim())) next.email = 'Enter a valid email address.'
    if (phone.replace(/\D/g, '').length < 7) next.phone = 'Enter a phone number, so the team can reach you.'
    setErrors(next)
    setFormError('')
    if (Object.keys(next).length > 0 || !role) return
    setBusy(true)
    try {
      await submitPartnerRequest({ role, destination: role === 'college' ? destination : null, name, organisation: info?.organisation ? organisation : '', email, phone, message })
      setSent(true)
      window.scrollTo({ top: 0 })
    } catch (err) {
      setFormError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="min-h-screen bg-ink-50 lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      {/* Who we work with, and what happens after sending. On a phone it shrinks to a heading. */}
      <aside className="bg-ink-900 px-6 py-6 text-white sm:px-10 lg:flex lg:min-h-screen lg:flex-col lg:justify-between lg:px-14 lg:py-12">
        <div>
          <Link to="/community" search={{ partners: true }} className="inline-flex items-center gap-2.5">
            <span className="font-display text-lg font-semibold">MySkills</span>
          </Link>
          <p className="mt-5 text-xs font-semibold uppercase tracking-[0.14em] text-brand-300 lg:mt-8">Partner with MySkills</p>
          <h1 className="mt-2 font-display text-2xl font-semibold leading-tight sm:text-4xl">
            {info ? `Partner with us as ${info.label.replace(/^An? /, 'a ')}` : 'Connect with students on MySkills'}
          </h1>
          <p className="mt-3 hidden max-w-md text-sm leading-relaxed text-ink-300 sm:block">
            {info
              ? info.blurb
              : 'For colleges, education consultants, companies and mentors.'}
          </p>
          <ul className="mt-6 hidden space-y-2.5 sm:block">
            {(info?.perks ?? WHY).map((p) => (
              <li key={p} className="flex items-start gap-2.5 text-sm text-white/85">
                <CheckCircle2 size={17} className="mt-0.5 shrink-0 text-emerald-400" />
                {p}
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-8 hidden rounded-2xl bg-white/[0.06] p-5 lg:mt-12 lg:block">
          <p className="flex items-center gap-2 text-sm font-semibold">
            <Users size={16} className="text-brand-300" />
            What happens next
          </p>
          <ol className="mt-3 space-y-2.5">
            {NEXT_STEPS.map((s, i) => (
              <li key={s} className="flex items-start gap-3 text-xs leading-relaxed text-ink-200">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-500/25 text-[11px] font-semibold text-brand-200">
                  {i + 1}
                </span>
                {s}
              </li>
            ))}
          </ol>
        </div>
      </aside>

      <main className="flex items-start justify-center px-4 py-8 sm:px-8 lg:items-center lg:py-12">
        <div className="w-full max-w-lg">
          {sent ? (
            <section className="card p-8 text-center shadow-sm" aria-live="polite">
              <CheckCircle2 size={44} className="mx-auto text-emerald-600" />
              <h2 className="mt-4 font-display text-2xl font-semibold text-ink-900">Request sent</h2>
              <p className="mt-2 text-sm leading-relaxed text-ink-600">
                Thank you, {name.trim().split(/\s+/)[0]}. The MySkills team will contact you at {email.trim()} or by phone.
              </p>
              <Link
                to="/"
                className="press mt-6 inline-flex h-11 items-center gap-2 rounded-xl bg-brand-600 px-5 text-sm font-semibold text-white hover:bg-brand-700"
              >
                Back to MySkills <ArrowRight size={16} />
              </Link>
            </section>
          ) : (
            <form noValidate onSubmit={(e) => void send(e)} className="card space-y-5 p-6 shadow-sm sm:p-7">
              <div>
                <h2 className="font-display text-2xl font-semibold text-ink-900">Request to partner</h2>
                <p className="mt-1 text-sm text-ink-600">Tell us who you are. The team will get in touch.</p>
              </div>

              <fieldset>
                <legend className="mb-2 text-sm font-medium text-ink-800">I am…</legend>
                <div className="grid gap-2 sm:grid-cols-2">
                  {PORTAL_ROLES.map((r) => {
                    const RoleIcon = ROLE_ICONS[r.value]
                    const chosen = role === r.value
                    return (
                      <button
                        key={r.value}
                        type="button"
                        aria-pressed={chosen}
                        onClick={() => {
                          setRole(r.value)
                          clear('role')
                        }}
                        className={`flex min-h-12 items-center gap-3 rounded-xl border px-3 py-2.5 text-left text-sm font-medium transition-colors ${
                          chosen ? 'border-brand-500 bg-brand-50 text-brand-800 ring-2 ring-brand-500/20' : 'border-ink-200 bg-white text-ink-800 hover:border-brand-300'
                        }`}
                      >
                        <RoleIcon size={18} className="shrink-0" />
                        <span className="min-w-0 flex-1">{r.label}</span>
                        {chosen && <Check size={16} strokeWidth={3} className="shrink-0" />}
                      </button>
                    )
                  })}
                </div>
                {errors.role && <p className="mt-1.5 text-xs font-medium text-red-600">{errors.role}</p>}
              </fieldset>

              {/* A college's place decides its desk: Study in India or Study abroad. */}
              {role === 'college' && (
                <fieldset>
                  <legend className="mb-2 text-sm font-medium text-ink-800">Where is your college?</legend>
                  <div className="grid grid-cols-2 gap-2">
                    {WHERE.map((w) => {
                      const chosen = destination === w.value
                      return (
                        <button
                          key={w.value}
                          type="button"
                          aria-pressed={chosen}
                          onClick={() => {
                            setDestination(w.value)
                            clear('destination')
                          }}
                          className={`flex min-h-11 items-center justify-center gap-2 rounded-xl border px-3 py-2 text-sm font-medium transition-colors ${
                            chosen ? 'border-brand-500 bg-brand-50 text-brand-800 ring-2 ring-brand-500/20' : 'border-ink-200 bg-white text-ink-800 hover:border-brand-300'
                          }`}
                        >
                          {w.label}
                          {chosen && <Check size={16} strokeWidth={3} className="shrink-0" />}
                        </button>
                      )
                    })}
                  </div>
                  {errors.destination && <p className="mt-1.5 text-xs font-medium text-red-600">{errors.destination}</p>}
                </fieldset>
              )}

              <Input label="Your name" required value={name} onChange={(e) => (setName(e.target.value), clear('name'))} error={errors.name} autoComplete="name" />
              {info?.organisation && (
                <Input
                  label={info.organisation}
                  required
                  value={organisation}
                  onChange={(e) => (setOrganisation(e.target.value), clear('organisation'))}
                  error={errors.organisation}
                  autoComplete="organization"
                />
              )}
              <Input
                label="Email"
                type="email"
                required
                value={email}
                onChange={(e) => (setEmail(e.target.value), clear('email'))}
                error={errors.email}
                autoComplete="email"
              />
              <Input
                label="Phone"
                type="tel"
                required
                value={phone}
                onChange={(e) => (setPhone(e.target.value), clear('phone'))}
                error={errors.phone}
                autoComplete="tel"
                hint="So the team can call you."
              />
              <Textarea
                label="A few words about you"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                maxLength={1000}
                rows={4}
                hint={info?.introHint ?? 'What you do, and how you would like to work with students.'}
              />

              {formError && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{formError}</p>}

              <button
                type="submit"
                disabled={busy}
                className="press inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-5 text-sm font-semibold text-white shadow-e1 transition-colors hover:bg-brand-700 disabled:opacity-60"
              >
                {busy ? <Loader2 size={17} className="animate-spin" /> : null} Send Request
              </button>
              <p className="text-center text-xs text-ink-500">
                We use these details only to contact you about partnering. See our{' '}
                <Link to="/privacy" className="font-medium text-brand-700 hover:underline">
                  privacy policy
                </Link>
                .
              </p>
            </form>
          )}
        </div>
      </main>
    </div>
  )
}
