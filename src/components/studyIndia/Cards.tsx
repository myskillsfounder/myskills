import { Link } from '@tanstack/react-router'
import { ArrowRight, CalendarDays, Clock, GraduationCap, Landmark, MapPin, Wallet } from 'lucide-react'
import { APPLICATION_STATUS, placeOf, type IndiaCourse } from '@/lib/studyIndia'
import { subjectIcon, themeOf } from '@/components/studyAbroad/Cards'

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/**
 * The top of Study in India: what it is, and only real numbers (courses open,
 * colleges, states).
 */
export function IndiaHero({ rows }: { rows: IndiaCourse[] }) {
  const open = rows.filter((r) => r.status === 'open').length
  const colleges = new Set(rows.map((r) => r.college)).size
  const states = new Set(rows.map((r) => r.state)).size
  return (
    <section className="theme-light relative mb-8 overflow-hidden rounded-3xl bg-gradient-to-br from-[#2a1406] via-[#5a2a0b] to-[#0f5c3a] p-6 text-white shadow-e2 sm:p-9">
      <Landmark aria-hidden size={280} strokeWidth={0.6} className="pointer-events-none absolute -right-12 -top-6 hidden text-amber-100/15 md:block" />
      <span aria-hidden className="absolute -bottom-24 left-1/3 h-72 w-72 rounded-full bg-emerald-400/20 blur-3xl" />
      <div className="relative max-w-2xl">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-amber-200">Study in India · with a guide at every step</p>
        <h1 className="mt-2 font-display text-3xl font-semibold leading-tight sm:text-4xl">Colleges and universities across India</h1>
        <p className="mt-3 text-sm leading-relaxed text-white/80 sm:text-base">
          Courses our team has checked, with fees, entrance exams and dates in one place. Apply here, and the MySkills team helps you
          with every step until you have a seat.
        </p>
        {rows.length > 0 && (
          <div className="mt-5 flex flex-wrap gap-2 text-sm">
            {open > 0 && <span className="rounded-full bg-white/15 px-3 py-1 font-semibold">{plural(open, 'course open', 'courses open')}</span>}
            <span className="rounded-full bg-white/10 px-3 py-1">{plural(colleges, 'college', 'colleges')}</span>
            <span className="rounded-full bg-white/10 px-3 py-1">{plural(states, 'state', 'states')}</span>
          </div>
        )}
      </div>
    </section>
  )
}

function StatusPill({ c }: { c: IndiaCourse }) {
  if (c.my_status) {
    return <span className="rounded-full bg-brand-100 px-2 py-0.5 text-[11px] font-semibold text-brand-800">{APPLICATION_STATUS[c.my_status].label}</span>
  }
  if (c.status === 'closed') return <span className="rounded-full bg-ink-100 px-2 py-0.5 text-[11px] font-semibold text-ink-600">Closed</span>
  return null
}

/** A featured course, large, at the top of Study in India. */
export function IndiaFeaturedCard({ c }: { c: IndiaCourse }) {
  const t = themeOf(c)
  const Icon = subjectIcon(c)
  return (
    <Link
      to="/study-in-india/$slug"
      params={{ slug: c.slug }}
      className={`lift group relative flex h-full min-h-[15rem] w-[min(22rem,85vw)] shrink-0 snap-start flex-col overflow-hidden rounded-3xl border p-5 sm:w-auto ${t.card}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {c.badge && <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.08em] ${t.badge}`}>{c.badge}</span>}
          <StatusPill c={c} />
        </div>
        <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${t.tile}`}>
          <Icon size={22} />
        </span>
      </div>
      <h3 className="mt-2 font-display text-xl font-semibold leading-tight text-ink-900">{c.title}</h3>
      <p className={`mt-1 text-xs font-semibold ${t.accent}`}>{c.college}</p>
      <p className="mt-0.5 flex items-center gap-1 text-xs text-ink-600">
        <MapPin size={12} /> {placeOf(c)}
      </p>
      {c.summary && <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-ink-600">{c.summary}</p>}
      {c.tags && c.tags.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {c.tags.slice(0, 3).map((tag) => (
            <span key={tag} className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${t.chip}`}>
              {tag}
            </span>
          ))}
        </div>
      )}
      <div className="mt-auto flex items-center justify-between gap-2 pt-4">
        <span className="text-xs font-semibold text-ink-700">{c.highlight}</span>
        <span className={`inline-flex items-center gap-1 text-sm font-semibold ${t.accent}`}>
          Explore <ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" />
        </span>
      </div>
    </Link>
  )
}

/** A college, with each of its courses one tap from applying. */
export function CollegeCard({ college, courses }: { college: string; courses: IndiaCourse[] }) {
  const first = courses[0]
  const open = courses.filter((c) => c.status === 'open').length
  return (
    <article className="card p-6 sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-700">
            <GraduationCap size={14} /> College
          </p>
          <h3 className="mt-1.5 font-display text-2xl font-semibold leading-tight text-ink-900">{college}</h3>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-ink-600">
            <MapPin size={14} /> {placeOf(first)}
          </p>
        </div>
        {open > 0 && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-bold uppercase text-emerald-800">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" /> Admissions open
          </span>
        )}
      </div>

      <ul className="mt-5 space-y-3">
        {courses.map((c) => (
          <li key={c.slug}>
            <Link
              to="/study-in-india/$slug"
              params={{ slug: c.slug }}
              className="group flex items-center gap-4 rounded-2xl border border-ink-900/[0.08] bg-white p-4 transition-colors hover:border-brand-300"
            >
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="font-display text-lg font-semibold text-ink-900">{c.title}</span>
                  <StatusPill c={c} />
                </span>
                {(c.level || c.field) && <span className="block text-sm text-ink-600">{[c.level, c.field].filter(Boolean).join(' · ')}</span>}
                <span className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-600">
                  {c.duration && (
                    <span className="inline-flex items-center gap-1">
                      <Clock size={12} /> {c.duration}
                    </span>
                  )}
                  {c.intake && (
                    <span className="inline-flex items-center gap-1">
                      <CalendarDays size={12} /> Starts {c.intake}
                    </span>
                  )}
                  {c.fees && (
                    <span className="inline-flex items-center gap-1">
                      <Wallet size={12} /> {c.fees}
                    </span>
                  )}
                </span>
              </span>
              <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-brand-600 px-4 py-2 text-sm font-semibold text-white shadow-e1 transition-colors group-hover:bg-brand-700">
                {c.my_status ? 'View' : 'Explore'} <ArrowRight size={15} />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </article>
  )
}
