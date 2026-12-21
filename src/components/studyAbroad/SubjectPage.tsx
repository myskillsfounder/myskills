import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { ArrowLeft, ArrowRight, BookOpen, Clock, Globe2, GraduationCap, Info, Languages, Route as RouteIcon, UserCheck, Wallet } from 'lucide-react'
import { APPLICATION_STATUS, DEGREE_LABEL, rupees, usd, type COURSE_FILTERS, type StudyProgramme } from '@/lib/studyAbroad'
import { subjectGuide } from '@/lib/studyCourseGuide'
import { Flag } from './Cards'
import { cityPhoto, countryTint, coursePhoto, subjectPhoto } from './Photos'
import { lookOf } from './Trending'

/*
 * One subject on Study abroad, such as Nursing (Paul, 21 Dec 2026: "course
 * wise page needs to be improved"): a photo top card, its courses as cards to
 * compare, then what you study, who can apply and where it leads.
 */

type Subject = (typeof COURSE_FILTERS)[number]

const lowest = (ns: (number | null | undefined)[]) => {
  const known = ns.filter((n): n is number => n != null)
  return known.length > 0 ? Math.min(...known) : null
}
const countriesOf = (rows: StudyProgramme[]) => [...new Map(rows.map((p) => [p.country, p.country_code ?? null])).entries()].sort(([a], [b]) => a.localeCompare(b))

/** The top card: the subject, where it is taught and what it costs. */
export function SubjectBanner({ subject, rows, rate, onBack }: { subject: Subject; rows: StudyProgramme[]; rate: number | null; onBack: () => void }) {
  // The Medicine tile's photo has Georgia's flag in it; this page covers every country.
  const photo = subject.id === 'mbbs' ? coursePhoto({ title: 'Medicine', category: 'medicine', degree: null, country_code: null, fee_usd_year: null }) : subjectPhoto(subject.id, 1200)
  const look = lookOf(subject.id)
  const countries = countriesOf(rows)
  const year = lowest(rows.map((p) => p.fee_usd_year))
  const total = lowest(rows.map((p) => p.fee_usd_total))
  const english = rows.length > 0 && rows.every((p) => p.language && /^english$/i.test(p.language.trim()))
  const facts = [
    { icon: BookOpen, label: 'Courses', value: String(rows.length), sub: null },
    { icon: Globe2, label: 'Countries', value: String(countries.length), sub: null },
    year != null && { icon: Wallet, label: 'Tuition from', value: usd(year), sub: rate ? `a year · about ${rupees(year * rate)}` : 'a year' },
    total != null && { icon: GraduationCap, label: 'Whole course from', value: usd(total), sub: rate ? `about ${rupees(total * rate)}` : null },
    english && { icon: Languages, label: 'Taught in', value: 'English', sub: null },
  ].filter((f) => !!f)

  return (
    <>
      <button type="button" onClick={onBack} className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-ink-600 hover:text-ink-900">
        <ArrowLeft size={16} /> All of Study abroad
      </button>
      <header className={`theme-light relative mb-4 grid overflow-hidden rounded-3xl bg-gradient-to-br text-white shadow-e2 md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] ${look.tint}`}>
        <div className="flex flex-col justify-center p-6 sm:p-10">
          <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.22em] text-white/80">
            <look.icon size={15} /> Study abroad
          </p>
          <h1 className="mt-2 font-display text-4xl font-bold leading-tight sm:text-5xl">{subject.label}</h1>
          <p className="mt-3 text-base text-white/90">{subject.blurb}</p>
          <ul className="mt-5 flex flex-wrap gap-2">
            {countries.map(([name, code]) => (
              <li key={name} className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1.5 text-sm font-medium">
                <Flag code={code} className="h-3.5 w-5" /> {name}
              </li>
            ))}
          </ul>
        </div>
        {photo ? (
          <div className="relative order-first h-44 sm:h-56 md:order-none md:h-auto md:min-h-[17rem]">
            <img src={photo.src} alt="" className="absolute inset-0 h-full w-full object-cover" style={{ objectPosition: photo.position }} />
          </div>
        ) : (
          <div aria-hidden className="hidden place-items-center md:grid md:min-h-[17rem]">
            <look.icon size={130} strokeWidth={1} className="text-white/25" />
          </div>
        )}
      </header>
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-[repeat(auto-fit,minmax(12rem,1fr))]">
        {facts.map((f) => (
          <div key={f.label} className="card flex items-start gap-3 p-4">
            <span className="hidden h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-100 text-brand-700 sm:grid">
              <f.icon size={17} />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-500">{f.label}</p>
              <p className="font-display text-base font-semibold leading-snug text-ink-900">{f.value}</p>
              {f.sub && <p className="text-xs text-ink-500">{f.sub}</p>}
            </div>
          </div>
        ))}
      </div>
    </>
  )
}

/** One course to compare: where, how long, and what it costs. */
function CourseCard({ p, rate }: { p: StudyProgramme; rate: number | null }) {
  const photo = cityPhoto(p.country_code, 800)
  const status = p.my_status ? APPLICATION_STATUS[p.my_status].label : p.status === 'closed' ? 'Closed' : null
  return (
    <Link to="/study-abroad/$slug" params={{ slug: p.slug }} className="card group flex h-full flex-col overflow-hidden transition-shadow hover:shadow-e2">
      <div className={`theme-light relative h-32 shrink-0 overflow-hidden bg-gradient-to-br ${countryTint(p.country_code)}`}>
        {photo && <img src={photo} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" />}
        <span className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
        <span className="absolute bottom-3 left-4 flex items-center gap-2 text-sm font-semibold text-white">
          <Flag code={p.country_code} className="h-4 w-6" /> {p.country}
        </span>
        {status && <span className="absolute right-3 top-3 rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-ink-900">{status}</span>}
      </div>
      <div className="flex flex-1 flex-col p-5">
        <h3 className="font-display text-lg font-semibold leading-snug text-ink-900">{p.title}</h3>
        {p.university && <p className="mt-1 text-sm font-medium text-ink-700">{p.university}</p>}
        <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-600">
          {(p.degree || p.level) && (
            <span className="inline-flex items-center gap-1">
              <GraduationCap size={13} /> {p.degree ? DEGREE_LABEL[p.degree] : p.level}
            </span>
          )}
          {p.duration && (
            <span className="inline-flex items-center gap-1">
              <Clock size={13} /> {p.duration}
            </span>
          )}
        </p>
        {p.summary && <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-ink-700">{p.summary}</p>}
        <div className="mt-auto pt-4">
          <div className="flex items-end justify-between gap-3 border-t border-ink-900/[0.08] pt-4">
            <div className="min-w-0">
              {p.fee_usd_year != null ? (
                <>
                  <p className="font-display text-xl font-semibold leading-tight text-ink-900">
                    {usd(p.fee_usd_year)} <span className="font-sans text-xs font-normal text-ink-600">a year</span>
                  </p>
                  {rate && <p className="text-xs text-ink-600">about {rupees(p.fee_usd_year * rate)}</p>}
                </>
              ) : (
                <p className="line-clamp-2 text-xs text-ink-600">{p.fees || 'Ask the team for the fees'}</p>
              )}
              {p.fee_usd_total != null && <p className="mt-1 text-xs text-ink-600">Whole course {usd(p.fee_usd_total)}</p>}
            </div>
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-brand-600 px-4 py-2 text-sm font-semibold text-white shadow-e1 transition-colors group-hover:bg-brand-700">
              {p.my_status ? 'View' : 'Explore'} <ArrowRight size={15} />
            </span>
          </div>
        </div>
      </div>
    </Link>
  )
}

/** The matching courses, lowest yearly fee first, with a country filter when there is a choice. */
export function CourseCards({ rows, rate }: { rows: StudyProgramme[]; rate: number | null }) {
  const [country, setCountry] = useState<string | null>(null)
  const countries = countriesOf(rows)
  // A new search can leave the chosen country with no courses: show them all then.
  const chosen = countries.some(([name]) => name === country) ? country : null
  const shown = rows.filter((p) => !chosen || p.country === chosen).sort((a, b) => (a.fee_usd_year ?? Infinity) - (b.fee_usd_year ?? Infinity) || a.title.localeCompare(b.title))
  const chip = (name: string | null, label: string, code: string | null, n: number) => (
    <button
      key={label}
      type="button"
      aria-pressed={chosen === name}
      onClick={() => setCountry(name)}
      className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors ${chosen === name ? 'bg-ink-900 text-white' : 'bg-white text-ink-700 ring-1 ring-ink-200 hover:ring-ink-400'}`}
    >
      {code && <Flag code={code} className="h-3.5 w-5" />} {label} <span className="opacity-60">{n}</span>
    </button>
  )
  return (
    <section>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-semibold text-ink-900">
            {shown.length} {shown.length === 1 ? 'course' : 'courses to compare'}
          </h2>
          {shown.length > 1 && <p className="text-sm text-ink-600">Lowest yearly fee first</p>}
        </div>
        {countries.length > 1 && (
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by country">
            {chip(null, 'All countries', null, rows.length)}
            {countries.map(([name, code]) => chip(name, name, code, rows.filter((p) => p.country === name).length))}
          </div>
        )}
      </div>
      <ul className={`grid gap-5 sm:grid-cols-2 ${shown.length > 2 ? 'xl:grid-cols-3' : ''}`}>
        {shown.map((p) => (
          <li key={p.slug}>
            <CourseCard p={p} rate={rate} />
          </li>
        ))}
      </ul>
    </section>
  )
}

/** What you study, who can apply and where it leads. General to the subject. */
export function SubjectInfo({ subject, rows }: { subject: Subject; rows: StudyProgramme[] }) {
  const g = subjectGuide(subject.id, rows)
  const heading = 'flex items-center gap-2 font-display text-lg font-semibold text-ink-900'
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {g.subjects.length > 0 && (
        <section className="card p-5 sm:p-6 lg:col-span-2">
          <h2 className={heading}>
            <BookOpen size={18} className="text-brand-600" /> What you’ll study
          </h2>
          <p className="mt-0.5 text-xs text-ink-500">What these courses usually cover. Each university’s official curriculum has the final list.</p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {g.subjects.map((s) => (
              <li key={s} className="rounded-full border border-ink-900/10 bg-ink-50 px-3 py-1.5 text-sm text-ink-800">
                {s}
              </li>
            ))}
          </ul>
        </section>
      )}
      {g.eligibility.length > 0 && (
        <section className="card p-5 sm:p-6">
          <h2 className={heading}>
            <UserCheck size={18} className="text-brand-600" /> Who can apply
          </h2>
          <div className="mt-3 space-y-3 text-sm leading-relaxed text-ink-700">
            {g.eligibility.map((e) => (
              <p key={e.who + e.text}>
                {e.who && <strong className="font-semibold text-ink-900">{e.who}: </strong>}
                {e.text}
              </p>
            ))}
          </div>
          <p className="mt-3 text-xs text-ink-500">Countries can add their own rules: each course page shows them.</p>
        </section>
      )}
      {g.leadsTo.length > 0 && (
        <section className="card p-5 sm:p-6">
          <h2 className={heading}>
            <RouteIcon size={18} className="text-brand-600" /> Where it leads
          </h2>
          <ul className="mt-3 space-y-2.5">
            {g.leadsTo.map((l) => (
              <li key={l} className="flex gap-2 text-sm text-ink-700">
                <ArrowRight size={16} className="mt-0.5 shrink-0 text-brand-600" /> {l}
              </li>
            ))}
          </ul>
          {g.goodToKnow && (
            <p className="mt-4 flex gap-2 rounded-xl bg-amber-50 p-3 text-sm leading-relaxed text-amber-900 ring-1 ring-amber-200">
              <Info size={16} className="mt-0.5 shrink-0" /> {g.goodToKnow.replace(/this course/g, 'your course')}
            </p>
          )}
        </section>
      )}
    </div>
  )
}
