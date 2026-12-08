import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { ArrowRight, Loader2, Users } from 'lucide-react'

/**
 * What an account with no portal access sees. Partners no longer get portal
 * accounts (Paul, 8 Dec 2026): MySkills works with them directly, and only the
 * team signs in here. Anyone who signed up before that and was still waiting
 * has had their request passed to the team (docs/supabase-partner-requests.sql),
 * who will contact them. Someone new is pointed to the partner request form.
 */
export function PortalRequestStatus({
  name,
  email,
  onCheck,
}: {
  name?: string
  email?: string
  /** Re-check access (the team may have given it while this was open). */
  onCheck: () => Promise<void>
}) {
  const [checking, setChecking] = useState(false)
  return (
    <section className="card mx-auto max-w-xl p-6 sm:p-8">
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
        <Users size={22} />
      </span>
      <h1 className="mt-4 font-display text-2xl font-semibold text-ink-900">MySkills works with partners directly</h1>
      <p className="mt-2 text-sm leading-relaxed text-ink-600">
        Hi{name ? ` ${name.split(' ')[0]}` : ''}. The Community portal is for the MySkills team. If you asked to partner with us
        before, the team has your request and will contact you
        {email ? (
          <>
            {' '}
            at <strong className="text-ink-800">{email}</strong>
          </>
        ) : null}
        .
      </p>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <Link
          to="/community-portal/signup"
          className="press inline-flex h-11 items-center gap-2 rounded-xl bg-brand-600 px-5 text-sm font-semibold text-white hover:bg-brand-700"
        >
          Request to Partner <ArrowRight size={16} />
        </Link>
        <button
          type="button"
          disabled={checking}
          onClick={() => {
            setChecking(true)
            void onCheck().finally(() => setChecking(false))
          }}
          className="inline-flex h-11 items-center gap-2 rounded-xl border border-ink-300 px-4 text-sm font-semibold text-ink-800 hover:bg-ink-100 disabled:opacity-60"
        >
          {checking && <Loader2 size={15} className="animate-spin" />} Check Again
        </button>
      </div>
    </section>
  )
}
