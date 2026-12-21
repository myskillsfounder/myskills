import { homeEntry } from '@/lib/guards'
import { createFileRoute, Link } from '@tanstack/react-router'
import { ArrowRight, Sparkles } from 'lucide-react'
import { useAuthUser } from '@/lib/useAuth'
import { trackEvent } from '@/lib/analytics'
import { Navbar } from '@/components/landing/Navbar'
import { Footer } from '@/components/landing/Footer'
import { HomeSlides } from '@/components/community/HomeSlides'
import { GuestDoors } from '@/components/community/HomeFront'
import { AiProgrammes } from '@/components/community/AiProgrammes'

export const Route = createFileRoute('/')({
  beforeLoad: homeEntry,
  component: HomePage,
})

/*
 * The home page of the website, on a computer (a phone has /welcome). Since
 * 21 Dec 2026 it is the app's Home for a visitor (Paul: "make home page like
 * this, with dedicated pages we had from before"): the same sliding cards, six
 * doors and AI programmes, each going to its public page (lib/guestLinks.ts).
 */

const PAGE = '#0b0a14'

const primaryCta =
  'press inline-flex h-12 items-center gap-2 rounded-xl bg-white px-6 text-[15px] font-semibold text-[#14112b] shadow-[0_10px_30px_-10px_rgba(255,255,255,0.5)] transition-transform hover:-translate-y-0.5'
const secondaryCta =
  'press inline-flex h-12 items-center gap-2 rounded-xl border border-white/30 bg-white/[0.04] px-6 text-[15px] font-semibold text-white transition-colors hover:bg-white/10'

function HomePage() {
  const { user } = useAuthUser()
  const signedIn = Boolean(user)
  const start = signedIn ? '/community' : '/signup'

  return (
    <div className="min-h-screen" style={{ background: PAGE }}>
      <Navbar dark />

      <main className="mx-auto max-w-7xl space-y-10 px-4 pb-20 pt-8 sm:px-6 sm:pt-10 lg:px-8">
        {/* The welcome, as on the app's Home, with the way in. */}
        <header className="surface-wood-dark relative overflow-hidden rounded-3xl p-6 shadow-e2 sm:p-10">
          <span aria-hidden className="pointer-events-none absolute -right-16 -top-16 h-72 w-72 rounded-full bg-brand-500/25 blur-3xl" />
          <span aria-hidden className="pointer-events-none absolute -bottom-24 left-1/3 h-64 w-64 rounded-full bg-amber-500/15 blur-3xl" />
          <div className="relative max-w-3xl">
            <p className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-white/85 ring-1 ring-white/15">
              <Sparkles size={13} /> Let’s plan your career
            </p>
            <h1 className="mt-4 font-display text-4xl font-semibold leading-[1.08] tracking-tight text-white sm:text-6xl">Discover What’s Next for You</h1>
            <p className="mt-4 max-w-2xl text-base leading-relaxed text-white/75 sm:text-lg">
              Find top programmes and colleges in India and abroad, build your skills, meet mentors who have done it, and find internships.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link to={start} onClick={() => trackEvent('home_cta', { cta: 'start', place: 'hero' })} className={primaryCta}>
                {signedIn ? 'Go to your Home' : 'Sign up free'} <ArrowRight size={17} />
              </Link>
              {!signedIn && (
                <Link to="/login" className={secondaryCta}>
                  Log in
                </Link>
              )}
            </div>
            {!signedIn && <p className="mt-3 text-sm text-white/55">Free for students. Sign up in seconds with Google or your email.</p>}
          </div>
        </header>

        <HomeSlides guest />

        <section aria-label="Browse">
          <GuestDoors />
        </section>

        <AiProgrammes guest />

        {/* A last way in. */}
        <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-600/40 via-brand-700/25 to-fuchsia-600/20 px-6 py-14 text-center ring-1 ring-white/10 sm:px-12">
          <h2 className="font-display text-3xl font-semibold tracking-tight text-white sm:text-4xl">Let’s plan your career, together.</h2>
          <p className="mx-auto mt-3 max-w-xl text-white/75">Get more clarity about your future. Tell us what you want to study, and we stay with you at every step.</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link to={start} onClick={() => trackEvent('home_cta', { cta: 'start', place: 'end' })} className={primaryCta}>
              {signedIn ? 'Go to your Home' : 'Sign up free'} <ArrowRight size={17} />
            </Link>
            <Link to="/courses" className={secondaryCta}>
              See all programmes
            </Link>
          </div>
        </section>
      </main>

      <Footer dark />
    </div>
  )
}
