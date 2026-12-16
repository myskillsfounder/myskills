import { useState } from 'react'
import { ChevronDown, ExternalLink, GraduationCap, MapPin } from 'lucide-react'
import { rupees, usd, type StudyProgramme, type StudyUniversity } from '@/lib/studyAbroad'
import { CourseRow } from './Catalogue'
import { Flag } from './Cards'
import { cityPhoto, countryTint } from './Photos'

/** "Our Lady of Good Counsel University (UNIZKM), Tirana" → its name and its city. */
function splitPlace(university: string): { name: string; city: string | null } {
  const at = university.lastIndexOf(', ')
  return at > 0 ? { name: university.slice(0, at), city: university.slice(at + 2) } : { name: university, city: null }
}

const hostOf = (url: string) => url.replace(/^https?:\/\//, '').replace(/\/$/, '')

/**
 * A partner university, big (Paul, 4 Nov 2026: "just show partner
 * universities and make those card look big"): where it is, what it is, its
 * fees year by year in dollars and rupees, and each of its courses, one tap
 * from applying. `university` is null for courses not yet put under one: the
 * card then names the text on the course.
 */
export function UniversityCard({
  university,
  programmes,
  countryName,
  rate,
}: {
  university: StudyUniversity | null
  programmes: StudyProgramme[]
  countryName: string
  rate: number | null
}) {
  const first = programmes[0]
  const code = university?.country_code ?? first.country_code
  const fallback = splitPlace(first.university || first.country)
  const name = university?.name ?? fallback.name
  const city = university?.city ?? fallback.city
  const where = city ? `${city}, ${countryName}` : countryName
  const photo = cityPhoto(code)
  const open = programmes.filter((p) => p.status === 'open').length
  const [showFees, setShowFees] = useState(false)
  const facts = university
    ? [university.kind && (university.kind === 'public' ? 'Public' : 'Private'), university.founded && `Founded ${university.founded}`, university.students, university.ranking].filter(Boolean)
    : []
  const fees = university?.fee_rows ?? []

  return (
    <article className="card overflow-hidden lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      {/* Where it is: a photo of the city, or the country's colours when there is none. */}
      <div className={`theme-light relative h-48 bg-gradient-to-br sm:h-56 lg:h-auto lg:min-h-[20rem] ${countryTint(code)}`}>
        {photo && <img src={photo} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />}
        <span className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 p-5 text-white">
          <p className="flex items-center gap-2 text-sm font-semibold">
            <Flag code={code} className="h-4 w-6" />
            {where}
          </p>
          {open > 0 && (
            <span className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-emerald-400 px-2.5 py-1 text-[11px] font-bold uppercase text-emerald-950">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-900" /> Admissions open
            </span>
          )}
        </div>
      </div>

      <div className="p-6 sm:p-8">
        <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-700">
          <GraduationCap size={14} /> Partner university{university?.short_name ? ` · ${university.short_name}` : ''}
        </p>
        <h3 className="mt-2 font-display text-2xl font-semibold leading-tight text-ink-900 sm:text-3xl">{name}</h3>
        <p className="mt-1.5 flex items-center gap-1.5 text-sm text-ink-600">
          <MapPin size={14} /> {where}
        </p>
        {facts.length > 0 && <p className="mt-2 text-sm text-ink-600">{facts.join(' · ')}</p>}
        {university?.about && <p className="mt-3 text-[15px] leading-relaxed text-ink-700">{university.about}</p>}
        {university?.scholarships && (
          <p className="mt-3 rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
            <strong className="font-semibold">Scholarships:</strong> {university.scholarships}
          </p>
        )}
        {university?.website && (
          <a href={/^https?:/.test(university.website) ? university.website : `https://${university.website}`} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-brand-700 hover:underline">
            {hostOf(university.website)} <ExternalLink size={13} />
          </a>
        )}

        {(fees.length > 0 || university?.fee_note) && (
          <div className="mt-4 rounded-2xl border border-ink-900/[0.08] bg-ink-50/60">
            <button type="button" onClick={() => setShowFees((x) => !x)} className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-sm" aria-expanded={showFees}>
              <span>
                <span className="font-semibold text-ink-900">Fees</span>
                <span className="text-ink-600"> · in US dollars{rate ? ', with rupees' : ''}</span>
              </span>
              <ChevronDown size={16} className={`shrink-0 text-ink-500 transition-transform ${showFees ? 'rotate-180' : ''}`} />
            </button>
            {showFees && (
              <div className="border-t border-ink-900/[0.06] px-4 pb-4 pt-2 text-sm">
                {fees.length > 0 && (
                  <table className="w-full">
                    <tbody>
                      {fees.map((r) => (
                        <tr key={r.label} className="align-top">
                          <td className="py-1.5 pr-3 font-medium text-ink-800">{r.label}</td>
                          <td className="py-1.5 pr-3 text-right tabular-nums text-ink-900">{r.usd != null ? usd(r.usd) : '—'}</td>
                          <td className="py-1.5 text-right tabular-nums text-ink-500">{r.usd != null && rate ? rupees(r.usd * rate) : ''}</td>
                          {r.note && <td className="hidden py-1.5 pl-3 text-xs text-ink-500 sm:table-cell">{r.note}</td>}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
                {university?.fee_note && <p className="mt-2 text-xs text-ink-600">{university.fee_note}</p>}
                <p className="mt-2 text-xs text-ink-500">Fees are set by the university and can change; the team confirms the latest before you apply.</p>
              </div>
            )}
          </div>
        )}

        <ul className="mt-6 space-y-3">
          {programmes.map((p) => (
            <li key={p.slug}>
              <CourseRow p={p} rate={rate} />
            </li>
          ))}
        </ul>
      </div>
    </article>
  )
}
