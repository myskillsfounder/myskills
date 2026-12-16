import { Link, useNavigate } from '@tanstack/react-router'
import { ArrowRight, Flame, Globe2 } from 'lucide-react'
import { trackEvent } from '@/lib/analytics'
import { usdWithRupees, type StudyGlimpse } from '@/lib/studyAbroad'
import { Flag } from './Cards'
import { cityPhoto, countryTint } from './Photos'
import { SubjectTiles } from './Trending'

/*
 * Study abroad for a visitor who hasn't signed in (Paul, 16 Dec 2026): the
 * same trending subjects and countries the signed-in page leads with, from
 * the visitors' summary (docs/supabase-study-abroad-glimpse.sql), on the
 * glimpse page's navy. Every tap asks them to log in, then lands where they
 * tapped.
 */

const eyebrow = 'text-[11px] font-semibold uppercase tracking-[0.32em] text-[#b9a6ff]'
const glass =
  'rounded-2xl border border-[#6d7bff]/20 bg-gradient-to-br from-[#1b2470]/45 via-[#0b1438]/40 to-[#060b24]/50 shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_16px_44px_-18px_rgba(76,86,240,0.7)] backdrop-blur-xl'
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

export function GuestSections({ data }: { data: StudyGlimpse }) {
  const navigate = useNavigate()
  const rate = data.usd_inr ?? null
  const rows = data.programmes
  if (rows.length === 0) return null

  return (
    <>
      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className={`${eyebrow} flex items-center gap-2`}>
              <Flame size={13} className="text-orange-400" /> Trending programmes
            </p>
            <h2 className="mt-2 font-display text-2xl font-bold text-white sm:text-3xl">What students are choosing</h2>
          </div>
          <p className="text-sm text-white/60">
            {plural(rows.length, 'course', 'courses')} in {plural(data.countries.length, 'country', 'countries')}, fees from the universities’ own websites
          </p>
        </div>
        <div className="mt-6">
          <SubjectTiles
            programmes={rows}
            rate={rate}
            onPick={(id) => {
              trackEvent('glimpse_cta', { page: 'study-abroad', cta: `subject_${id}` })
              void navigate({ to: '/login', search: { next: '/study-abroad' } })
            }}
          />
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <p className={`${eyebrow} flex items-center gap-2`}>
          <Globe2 size={13} /> Countries
        </p>
        <h2 className="mt-2 font-display text-2xl font-bold text-white sm:text-3xl">Where you can study</h2>
        <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data.countries.map((c) => {
            const mine = rows.filter((p) => p.country_code === c.code)
            const fees = mine.map((p) => p.fee_usd_year).filter((n): n is number => n != null)
            const from = fees.length > 0 ? Math.min(...fees) : null
            const photo = cityPhoto(c.code, 800)
            return (
              <li key={c.code}>
                <Link
                  to="/login"
                  search={{ next: `/study-abroad/country/${c.code}` }}
                  onClick={() => trackEvent('glimpse_cta', { page: 'study-abroad', cta: `country_${c.code}` })}
                  className={`${glass} group flex h-full flex-col overflow-hidden transition-transform hover:-translate-y-0.5`}
                >
                  <div className={`relative h-32 bg-gradient-to-br ${countryTint(c.code)}`}>
                    {photo && <img src={photo} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />}
                    <span className="absolute inset-0 bg-gradient-to-t from-[#060b24] via-[#060b24]/30 to-transparent" />
                    <span className="absolute bottom-3 left-4 flex items-center gap-2.5 text-white">
                      <Flag code={c.code} className="h-5 w-8 rounded-sm" />
                      <span className="font-display text-xl font-semibold">{c.name}</span>
                    </span>
                  </div>
                  <div className="flex flex-1 flex-col p-4">
                    {c.tagline && <p className="text-sm text-white/70">{c.tagline}</p>}
                    <p className="mt-2 text-sm font-semibold text-white">{plural(mine.length, 'course', 'courses')}</p>
                    {from != null && (
                      <p className="mt-1 text-xs text-white/65">
                        From <strong className="font-semibold text-white">{usdWithRupees(from, rate)}</strong> a year
                      </p>
                    )}
                    <span className="mt-auto inline-flex items-center gap-1 pt-4 text-sm font-semibold text-[#c9b8ff]">
                      Log in to see the courses <ArrowRight size={14} className="transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </div>
                </Link>
              </li>
            )
          })}
        </ul>
        {rate && (
          <p className="mt-4 text-xs text-white/45">
            Rupees are approximate, at USD 1 = ₹{rate}
            {data.rate_date ? ` (${new Date(data.rate_date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })})` : ''}.
          </p>
        )}
      </section>
    </>
  )
}
