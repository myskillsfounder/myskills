import { useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import {
  ArrowLeft,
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
 * Two steps (Paul, 9 Dec 2026: "improve the whole experience"): who you are,
 * picked from grouped cards, then your details. The side panel follows the
 * choice: what that kind of partner gets, and what happens next.
 *
 * `?role=` presets the choice and opens on the details; nothing personal is
 * ever put in the address.
 */
export const Route = createFileRoute('/partner-with-us')({
  validateSearch: (s: Record<string, unknown>): { role?: PortalRole } => ({
    role: isPortalRole(s.role) && s.role !== 'consultant' ? s.role : undefined,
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

/** The kinds, grouped the way a partner thinks of themselves. */
const GROUPS: { label: string; roles: PortalRole[] }[] = [
  { label: 'Study in India and abroad', roles: ['college', 'institutions'] },
  { label: 'Internships and mentoring', roles: ['internships', 'mentor'] },
  { label: 'Student wellbeing', roles: ['wellness', 'guidance'] },
]

// What partnering gives them, before they pick a kind (Paul, 9 Dec 2026).
const WHY = ['Your brand in front of students', 'Listed alongside other edtech brands', 'The MySkills team handles the rest']

const NEXT_STEPS = [
  { title: 'We read your request', body: 'A real person on the MySkills team, not a bot.' },
  { title: 'We call or email you', body: 'To understand what you offer and agree how to work together.' },
  { title: 'You reach students', body: 'The MySkills team sets everything up and handles the rest.' },
]

const WHERE: { value: PartnerDestination; label: string; hint: string }[] = [
  { value: 'india', label: 'In India', hint: 'Study in India' },
  { value: 'abroad', label: 'Outside India', hint: 'Study abroad' },
]

/** "College or university": the kind, as a title. */
const titleOf = (label: string) => label.replace(/^An? /, '').replace(/^./, (c) => c.toUpperCase())

type Errors = Partial<Record<'destination' | 'name' | 'organisation' | 'email' | 'phone', string>>

function PartnerRequestPage() {
  const preset = Route.useSearch().role
  const [role, setRole] = useState<PortalRole | ''>(preset ?? '')
  const [step, setStep] = useState<1 | 2>(preset ? 2 : 1)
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

  function choose(r: PortalRole) {
    setRole(r)
    setErrors({})
    setStep(2)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function send(e: React.FormEvent) {
    e.preventDefault()
    if (!role) return setStep(1)
    const next: Errors = {}
    if (role === 'college' && !destination) next.destination = 'Choose where your college is.'
    if (info?.organisation && !organisation.trim()) next.organisation = `Enter the ${info.organisation.toLowerCase()}.`
    if (!name.trim()) next.name = 'Enter your name.'
    if (!EMAIL_RE.test(email.trim())) next.email = 'Enter a valid email address.'
    if (phone.replace(/\D/g, '').length < 7) next.phone = 'Enter a phone number, so the team can reach you.'
    setErrors(next)
    setFormError('')
    if (Object.keys(next).length > 0) return
    setBusy(true)
    try {
      await submitPartnerRequest({
        role,
        destination: role === 'college' ? destination : null,
        name,
        organisation: info?.organisation ? organisation : '',
        email,
        phone,
        message,
      })
      setSent(true)
      window.scrollTo({ top: 0 })
    } catch (err) {
      setFormError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const RoleIcon = info ? ROLE_ICONS[info.value] : null

  return (
    <div className="min-h-screen bg-ink-50">
      <header className="border-b border-ink-900/[0.06] bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" className="font-display text-lg font-semibold text-ink-900">
            MySkills
          </Link>
          <Link to="/community" search={{ partners: true }} className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-600 hover:text-ink-900">
            <ArrowLeft size={15} /> Partner with MySkills
          </Link>
        </div>
      </header>

      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-6 sm:px-6 sm:py-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-10 lg:px-8">
        {/* What this kind of partner gets, and what happens next. */}
        <aside className="surface-wood-dark relative self-start overflow-hidden rounded-3xl p-6 text-white sm:p-8 lg:sticky lg:top-8">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-300">
            {info ? `Partner with MySkills · ${info.short}` : 'Partner with MySkills'}
          </p>
          <h1 className="mt-2 font-display text-2xl font-semibold leading-tight sm:text-3xl">
            {info ? info.blurb : 'Connect with students on MySkills'}
          </h1>
          {!info && <p className="mt-2 text-sm text-white/65">For colleges, institutes, companies and mentors.</p>}
          <ul className="mt-5 space-y-2.5">
            {(info?.perks ?? WHY).map((p) => (
              <li key={p} className="flex items-start gap-2.5 text-sm text-white/85">
                <CheckCircle2 size={17} className="mt-0.5 shrink-0 text-emerald-400" />
                {p}
              </li>
            ))}
          </ul>

          <div className="mt-7 hidden border-t border-white/10 pt-6 sm:block">
            <p className="text-sm font-semibold">What happens next</p>
            <ol className="mt-4 space-y-4">
              {NEXT_STEPS.map((s, i) => (
                <li key={s.title} className="flex gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-500/30 text-xs font-semibold text-brand-100">
                    {i + 1}
                  </span>
                  <span>
                    <span className="block text-sm font-medium text-white">{s.title}</span>
                    <span className="block text-xs leading-relaxed text-white/60">{s.body}</span>
                  </span>
                </li>
              ))}
            </ol>
          </div>
          <p className="mt-6 text-xs text-white/50">Free to partner · No account to create</p>
        </aside>

        <main>
          {sent ? (
            <section className="card p-8 text-center shadow-sm sm:p-10" aria-live="polite">
              <CheckCircle2 size={48} className="mx-auto text-emerald-600" />
              <h2 className="mt-4 font-display text-2xl font-semibold text-ink-900">Request sent</h2>
              <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-ink-600">
                Thank you, {name.trim().split(/\s+/)[0]}. The MySkills team will call or email you at {email.trim()} to talk it through.
              </p>
              <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
                <Link
                  to="/"
                  className="press inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-brand-600 px-5 text-sm font-semibold text-white hover:bg-brand-700"
                >
                  Visit MySkills <ArrowRight size={16} />
                </Link>
                <Link
                  to="/community"
                  search={{ partners: true }}
                  className="press inline-flex h-11 items-center justify-center rounded-xl border border-ink-200 bg-white px-5 text-sm font-semibold text-ink-800 hover:bg-ink-50"
                >
                  Back to partnering
                </Link>
              </div>
            </section>
          ) : (
            <div className="card p-5 shadow-sm sm:p-8">
              {/* Where they are in the two steps. */}
              <div className="flex items-center gap-3 text-xs font-medium text-ink-500">
                <span className={step === 1 ? 'text-brand-700' : ''}>1 · Who you are</span>
                <span className="h-px flex-1 bg-ink-200">
                  <span className={`block h-px bg-brand-500 transition-all ${step === 2 ? 'w-full' : 'w-0'}`} />
                </span>
                <span className={step === 2 ? 'text-brand-700' : ''}>2 · Your details</span>
              </div>

              {step === 1 ? (
                <section className="mt-6">
                  <h2 className="font-display text-2xl font-semibold text-ink-900">Who are you?</h2>
                  <p className="mt-1 text-sm text-ink-600">Pick the one that fits best. It sends your request to the right team.</p>
                  <div className="mt-6 space-y-6">
                    {GROUPS.map((g) => (
                      <div key={g.label}>
                        <p className="mb-2.5 text-xs font-semibold uppercase tracking-[0.12em] text-ink-500">{g.label}</p>
                        <div className="grid gap-2.5 sm:grid-cols-2">
                          {g.roles.map((value) => {
                            const r = PORTAL_ROLES.find((x) => x.value === value)!
                            const Icon = ROLE_ICONS[value]
                            const chosen = role === value
                            return (
                              <button
                                key={value}
                                type="button"
                                aria-pressed={chosen}
                                onClick={() => choose(value)}
                                className={`group flex items-start gap-3 rounded-2xl border p-4 text-left transition-all hover:-translate-y-0.5 hover:shadow-e1 ${
                                  chosen ? 'border-brand-500 bg-brand-50 ring-2 ring-brand-500/20' : 'border-ink-200 bg-white hover:border-brand-300'
                                }`}
                              >
                                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700 group-hover:bg-brand-100">
                                  <Icon size={19} />
                                </span>
                                <span className="min-w-0 flex-1">
                                  <span className="block text-sm font-semibold text-ink-900">{titleOf(r.label)}</span>
                                  <span className="mt-0.5 block text-xs leading-snug text-ink-600">{r.blurb}</span>
                                </span>
                                <ArrowRight size={16} className="mt-3 shrink-0 text-ink-300 group-hover:text-brand-600" />
                              </button>
                            )
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              ) : (
                <form noValidate onSubmit={(e) => void send(e)} className="mt-6 space-y-5">
                  {info && RoleIcon && (
                    <div className="flex items-center gap-3 rounded-2xl bg-ink-50 p-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-brand-700 shadow-e1">
                        <RoleIcon size={19} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs text-ink-500">Partnering as</p>
                        <p className="text-sm font-semibold text-ink-900">{titleOf(info.label)}</p>
                      </div>
                      <button type="button" onClick={() => setStep(1)} className="rounded-lg px-3 py-1.5 text-sm font-medium text-brand-700 hover:bg-white">
                        Change
                      </button>
                    </div>
                  )}

                  <div>
                    <h2 className="font-display text-2xl font-semibold text-ink-900">Your details</h2>
                    <p className="mt-1 text-sm text-ink-600">So the team knows who you are and how to reach you.</p>
                  </div>

                  {/* A college's place decides its team: Study in India or Study abroad. */}
                  {role === 'college' && (
                    <fieldset>
                      <legend className="mb-2 text-sm font-medium text-ink-800">Where is your college?</legend>
                      <div className="grid grid-cols-2 gap-2.5">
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
                              className={`flex min-h-12 items-center justify-center gap-2 rounded-xl border px-3 py-2 text-sm font-semibold transition-colors ${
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
                  <div className="grid gap-5 sm:grid-cols-2">
                    <Input label="Your name" required value={name} onChange={(e) => (setName(e.target.value), clear('name'))} error={errors.name} autoComplete="name" />
                    <Input
                      label="Phone"
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => (setPhone(e.target.value), clear('phone'))}
                      error={errors.phone}
                      autoComplete="tel"
                    />
                  </div>
                  <Input
                    label="Email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => (setEmail(e.target.value), clear('email'))}
                    error={errors.email}
                    autoComplete="email"
                  />
                  <Textarea
                    label="Tell us a little more (optional)"
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    maxLength={1000}
                    rows={3}
                    hint={info?.introHint ?? 'What you do, and how you would like to work with students.'}
                  />

                  {formError && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{formError}</p>}

                  <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <button type="button" onClick={() => setStep(1)} className="inline-flex items-center justify-center gap-1.5 text-sm font-medium text-ink-600 hover:text-ink-900">
                      <ArrowLeft size={15} /> Back
                    </button>
                    <button
                      type="submit"
                      disabled={busy}
                      className="press inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-brand-600 px-6 text-sm font-semibold text-white shadow-e1 transition-colors hover:bg-brand-700 disabled:opacity-60"
                    >
                      {busy ? <Loader2 size={17} className="animate-spin" /> : null} Send request <ArrowRight size={16} />
                    </button>
                  </div>
                  <p className="text-xs text-ink-500">
                    We use these details only to contact you about partnering. See our{' '}
                    <Link to="/privacy" className="font-medium text-brand-700 hover:underline">
                      privacy policy
                    </Link>
                    .
                  </p>
                </form>
              )}
            </div>
          )}
        </main>
      </div>
    </div>
  )
}
