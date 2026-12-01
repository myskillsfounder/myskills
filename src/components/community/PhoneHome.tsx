import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import {
  ArrowRight,
  Briefcase,
  Building2,
  ChevronRight,
  GraduationCap,
  MapPin,
  MoonStar,
  Plane,
  Search,
  Sparkles,
  Star,
  X,
  type LucideIcon,
} from 'lucide-react'
import { COURSES, type Course } from '@/content/courses'
import { ROOMS_NOW, useRoomsOnline } from '@/lib/focusRooms'
import { SUBJECTS, inSubject, type Subject } from '@/lib/exploreSubjects'
import { rememberProgramme } from '@/lib/practiceProgramme'
import { fetchMyProgrammes, type MyEnrolment } from '@/lib/programmeStudent'
import { WORKBOOK_ENTRY, fetchMyWorkbook, type BuiltIn } from '@/lib/workbook'
import { useMyAptitudeResult } from '@/lib/dmAptitude'
import { useMyAssessmentResult } from '@/lib/careerReadinessAssessment'
import { useMyInterest } from '@/lib/internshipInterest'
import { roleFacts } from '@/lib/internships'
import type { InstitutionPartner } from '@/lib/institutionPartners'
import { uniqueStudents } from '@/components/focus/OnlineNow'
import { Skeleton } from '@/components/ui'
import { InterestDialog } from './InterestDialog'
import { ApplyDialog } from './InstitutionApply'
import { INTERNSHIP_TRACKS, MentorProfileDialog, SERVICES, initialsOf, type InternshipTrack, type MentorListing } from './Marketplace'
import type { useInternships } from './Internships'

/*
 * Home on a phone (Paul, 1 Dec 2026): a place to explore, laid out like a
 * shopping app. Four service tiles, a search box and a row of subjects on the
 * brand colour; then banners to swipe, the student's own courses, and rows of
 * small cards. No welcome text and no popular searches. A computer and a
 * tablet keep HomeFront.tsx. Only real listings are shown.
 *
 * The band and banners use the brand's colours as fixed values with white
 * text, so the app's dark theme leaves them as they are.
 */

type Roles = ReturnType<typeof useInternships>['roles']

const noBar = '[scrollbar-width:none] [&::-webkit-scrollbar]:hidden'

const SERVICE_TILES = [
  { to: '/community/mentors', label: 'Mentors', icon: GraduationCap, tint: 'text-[#5b4bd6]' },
  { to: '/community/internships', label: 'Internships', icon: Briefcase, tint: 'text-[#0d9488]' },
  { to: '/community/institutions', label: 'Institutions', icon: Building2, tint: 'text-[#0284c7]' },
  { to: '/study-abroad', label: 'Abroad', icon: Plane, tint: 'text-[#c026d3]' },
] as const

/** The top of Home on a phone, in place of the app's top bar. The search box
 *  and subjects stay in reach while scrolling. */
export function PhoneHomeBar({
  firstName,
  query,
  onQuery,
  subject,
  onSubject,
}: {
  firstName: string
  query: string
  onQuery: (q: string) => void
  subject: Subject
  onSubject: (s: Subject) => void
}) {
  const online = useRoomsOnline(ROOMS_NOW)
  const studying = uniqueStudents(Object.values(online).flat()).length
  const inputRef = useRef<HTMLInputElement>(null)
  const subjects: { id: Subject; label: string; icon: LucideIcon }[] = [
    { id: 'for-you', label: 'For You', icon: Sparkles },
    ...COURSES.filter((c) => c.status === 'open').map((c) => ({ id: c.id, label: SUBJECTS[c.id].label, icon: c.icon })),
  ]

  return (
    <>
      <div className="bg-gradient-to-b from-[#6f63e2] to-[#5b4bd6] px-4 pb-2.5 pt-3 text-white">
        <nav aria-label="Services" className="grid grid-cols-4 gap-2">
          {SERVICE_TILES.map((t) => (
            <Link
              key={t.to}
              to={t.to}
              className="press flex h-16 min-w-0 flex-col items-center justify-center gap-1.5 rounded-xl bg-[#ffffff] text-[#1b1815] shadow-e1"
            >
              <t.icon size={22} className={t.tint} />
              <span className="text-[11px] font-semibold leading-none">{t.label}</span>
            </Link>
          ))}
        </nav>
        <div className="mt-2.5 flex gap-2">
          <Link to="/profile" className="press flex h-9 min-w-0 flex-1 items-center gap-2 rounded-lg bg-black/25 px-3 text-sm">
            <span className="font-display font-semibold">MySkills</span>
            {firstName && <span className="min-w-0 flex-1 truncate text-white/80">Hi, {firstName}</span>}
            <ChevronRight size={16} className="ml-auto shrink-0 text-white/70" />
          </Link>
          <Link
            to="/study-rooms"
            aria-label={studying ? `${studying} studying now. Open Study rooms` : 'Open Study rooms'}
            className="press flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-black/25 px-3 text-sm font-semibold"
          >
            <MoonStar size={16} />
            {studying > 0 ? (
              <>
                {studying} <span className="h-1.5 w-1.5 rounded-full bg-[#6ee7b7]" />
              </>
            ) : (
              'Study'
            )}
          </Link>
        </div>
      </div>

      <div className="sticky top-0 z-30 bg-[#5b4bd6] pt-1 text-white shadow-e1">
        <label className="mx-4 flex h-12 items-center gap-3 rounded-xl bg-[#ffffff] px-3.5 text-[#1b1815] focus-within:ring-2 focus-within:ring-white/70">
          <Search size={20} className="shrink-0 text-[#5b544b]" />
          <span className="sr-only">Search courses, mentors, internships and institutions</span>
          <input
            ref={inputRef}
            type="search"
            enterKeyHint="search"
            value={query}
            onChange={(e) => onQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && inputRef.current?.blur()}
            placeholder="Search courses, mentors…"
            // The label draws the focus ring. 16px text: a smaller size makes an iPhone zoom in.
            style={{ outline: 'none', boxShadow: 'none', color: '#1b1815' }}
            className="min-w-0 flex-1 border-0 bg-transparent text-base placeholder:text-[#6b645b] [&::-webkit-search-cancel-button]:hidden"
          />
          {query && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => {
                onQuery('')
                inputRef.current?.focus()
              }}
              className="-mr-2 flex h-10 w-10 shrink-0 items-center justify-center text-[#5b544b]"
            >
              <X size={18} />
            </button>
          )}
        </label>
        <div role="group" aria-label="Subjects" className={`mt-1.5 flex overflow-x-auto px-2 ${noBar}`}>
          {subjects.map((s) => {
            const on = !query.trim() && subject === s.id
            return (
              <button
                key={s.id}
                type="button"
                aria-pressed={on}
                onClick={() => onSubject(s.id)}
                className={`relative flex min-w-[4.75rem] shrink-0 flex-col items-center gap-1 px-2 pb-2.5 pt-1.5 ${on ? 'text-white' : 'text-white/80'}`}
              >
                <span className={`flex h-8 w-10 items-center justify-center rounded-lg ${on ? 'bg-black/25' : ''}`}>
                  <s.icon size={21} strokeWidth={1.75} />
                </span>
                <span className={`text-xs leading-none ${on ? 'font-semibold' : ''}`}>{s.label}</span>
                {on && <span aria-hidden className="absolute inset-x-2 bottom-0 h-[3px] rounded-t-full bg-[#ffffff]" />}
              </button>
            )
          })}
        </div>
      </div>
    </>
  )
}

/* ---------------------------------------------------------------- banners */

// Stock photos (Unsplash, free to use), as on Study rooms and Study abroad: not MySkills students.
const photo = (id: string) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=360&h=440&q=70`

interface Banner {
  title: string
  line: string
  cta: string
  img: string
  grad: string
  /** Without one, it opens the internship application. */
  to?: '/study-rooms' | '/study-abroad'
}

const BANNERS: Banner[] = [
  {
    title: 'Study with friends',
    line: 'Live rooms, open now',
    cta: 'Join a Room',
    img: photo('photo-1675664535418-959dd68004fd'),
    grad: 'from-[#8f85ee] to-[#4b3cb4]',
    to: '/study-rooms',
  },
  {
    title: 'Digital Marketing internship',
    line: 'Apply with your CV',
    cta: 'Apply Now',
    img: photo('photo-1654262609484-76d1a8f3b016'),
    grad: 'from-[#0d9488] to-[#115e59]',
  },
  {
    title: 'Study abroad',
    line: 'Find your programme',
    cta: 'Explore',
    img: photo('photo-1659353888906-adb3e0041693'),
    grad: 'from-[#8b5cf6] to-[#a21caf]',
    to: '/study-abroad',
  },
]

function Banners({ onInternship }: { onInternship: () => void }) {
  const [at, setAt] = useState(0)
  return (
    <section aria-label="Featured">
      <div
        onScroll={(e) => setAt(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
        className={`flex snap-x snap-mandatory overflow-x-auto ${noBar}`}
      >
        {BANNERS.map((b) => {
          const look = `press relative flex h-44 w-full overflow-hidden rounded-2xl bg-gradient-to-br text-left text-white ${b.grad}`
          const inside = (
            <>
              <span className="flex min-w-0 flex-1 flex-col items-start p-5">
                <span className="font-display text-[22px] font-semibold leading-tight">{b.title}</span>
                <span className="mt-1.5 text-sm text-white/90">{b.line}</span>
                <span className="mt-auto inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#ffffff] px-3.5 text-sm font-semibold text-[#1b1815]">
                  {b.cta} <ArrowRight size={14} />
                </span>
              </span>
              <span className="w-[38%] shrink-0 py-4 pr-4">
                <img src={b.img} alt="" className="h-full w-full rounded-xl object-cover" />
              </span>
            </>
          )
          return (
            <div key={b.title} className="w-full shrink-0 snap-center px-4">
              {b.to ? (
                <Link to={b.to} className={look}>
                  {inside}
                </Link>
              ) : (
                <button type="button" aria-haspopup="dialog" onClick={onInternship} className={look}>
                  {inside}
                </button>
              )}
            </div>
          )
        })}
      </div>
      <div aria-hidden className="mt-2.5 flex justify-center gap-1.5">
        {BANNERS.map((b, i) => (
          <span key={b.title} className={`h-1 rounded-full transition-all duration-300 ${i === at ? 'w-8 bg-ink-900' : 'w-3 bg-ink-300'}`} />
        ))}
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------ cards */

function Section({
  title,
  to,
  panel = false,
  children,
}: {
  title: string
  to?: '/community/mentors' | '/community/internships' | '/community/institutions' | '/wellness' | '/practice'
  /** On a tinted panel, for the student's own row. */
  panel?: boolean
  children: ReactNode
}) {
  return (
    <section aria-label={title} className={panel ? 'mx-4 overflow-hidden rounded-2xl bg-brand-100 pb-4 pt-4' : ''}>
      <div className="mb-3 flex items-center justify-between gap-3 px-4">
        <h2 className="font-display text-lg font-semibold tracking-tight text-ink-900">{title}</h2>
        {to && (
          <Link
            to={to}
            aria-label={`See all: ${title}`}
            className="press -my-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#5b4bd6] text-white"
          >
            <ArrowRight size={16} />
          </Link>
        )}
      </div>
      {children}
    </section>
  )
}

const Row = ({ children }: { children: ReactNode }) => <div className={`flex gap-3 overflow-x-auto px-4 ${noBar}`}>{children}</div>

/** A small card: a picture on top, then a name and one line. */
function Tile({ art, tag, title, line }: { art: ReactNode; tag?: string; title: string; line: ReactNode }) {
  return (
    <span className="card flex h-full w-full flex-col overflow-hidden p-1.5 text-left">
      <span className="relative block aspect-square w-full overflow-hidden rounded-xl">
        {art}
        {tag && (
          <span className="absolute left-0 top-0 rounded-br-lg bg-[#5b4bd6] px-2 py-1 text-[10px] font-semibold leading-none text-white">{tag}</span>
        )}
      </span>
      <span className="block px-1 pb-1 pt-2">
        <span className="line-clamp-2 text-[13px] font-semibold leading-snug text-ink-900">{title}</span>
        <span className="mt-0.5 line-clamp-1 text-xs text-ink-600">{line}</span>
      </span>
    </span>
  )
}

const IconArt = ({ icon: Icon, tint }: { icon: LucideIcon; tint: string }) => (
  <span className={`flex h-full w-full items-center justify-center bg-gradient-to-br text-white ${tint}`}>
    <Icon size={44} strokeWidth={1.5} />
  </span>
)

const slot = 'press block w-36 shrink-0'

/** A course: one on the course engine has its own page; the two built in open in the Workbook. */
function CourseTile({ c, tag, line }: { c: Course; tag?: string; line?: string }) {
  const entry = WORKBOOK_ENTRY[c.id]
  const face = <Tile art={<IconArt icon={c.icon} tint={c.tile} />} tag={tag} title={c.title} line={line ?? c.facts[0]} />
  return 'engine' in entry ? (
    <Link to="/programmes/$slug" params={{ slug: entry.engine }} className={slot}>
      {face}
    </Link>
  ) : (
    <Link to="/practice" onClick={() => rememberProgramme(entry.builtIn === 'digital-marketing' ? 1 : 2)} className={slot}>
      {face}
    </Link>
  )
}

/** Courses that match a search, above the other results. */
export function PhoneCourseResults({ courses }: { courses: Course[] }) {
  return (
    <div className="-mx-4 sm:-mx-6">
      <Section title="Courses">
        <Row>
          {courses.map((c) => (
            <CourseTile key={c.id} c={c} />
          ))}
        </Row>
      </Section>
    </div>
  )
}

/** The courses the student has joined, and a line on how far they are. Null until known. */
function useMyCourses(): Map<Course['id'], string> | null {
  const [workbook, setWorkbook] = useState<BuiltIn[] | null>(null)
  const [engine, setEngine] = useState<MyEnrolment[] | null>(null)
  const dm = useMyAptitudeResult()
  const gl = useMyAssessmentResult()
  useEffect(() => {
    let live = true
    fetchMyWorkbook().then(
      (w) => live && setWorkbook(w),
      () => live && setWorkbook([]),
    )
    fetchMyProgrammes().then(
      (e) => live && setEngine(e),
      () => live && setEngine([]),
    )
    return () => {
      live = false
    }
  }, [])
  if (!workbook || !engine || dm.loading || gl.loading) return null
  const mine = new Map<Course['id'], string>()
  for (const c of COURSES) {
    const entry = WORKBOOK_ENTRY[c.id]
    if ('engine' in entry) {
      const e = engine.find((x) => x.slug === entry.engine)
      if (e) mine.set(c.id, `${e.modules_done} of ${e.modules_total} modules`)
    } else if (workbook.includes(entry.builtIn) || (entry.builtIn === 'digital-marketing' ? dm.result : gl.result)) {
      mine.set(c.id, 'In your Workbook')
    }
  }
  return mine
}

/* --------------------------------------------------------------- the page */

/** Everything under the bar: all of it for "For You", or one subject's. */
export function PhoneHomeBody({
  firstName,
  subject,
  mentors,
  institutions,
  roles,
  loading,
  onOpenRole,
}: {
  firstName: string
  subject: Subject
  mentors: MentorListing[]
  institutions: InstitutionPartner[]
  roles: Roles
  loading: boolean
  onOpenRole: (id: string) => void
}) {
  const mine = useMyCourses()
  const interest = useMyInterest()
  const [mentor, setMentor] = useState<MentorListing | null>(null)
  const [track, setTrack] = useState<InternshipTrack | null>(null)
  const [academy, setAcademy] = useState<InstitutionPartner | null>(null)

  const all = subject === 'for-you'
  const open = COURSES.filter((c) => c.status === 'open')
  const joined = open.filter((c) => mine?.has(c.id))
  const toStart = open.filter((c) => !mine?.has(c.id))
  const course = open.find((c) => c.id === subject)
  const toName = (text: string) => (firstName ? `${firstName}, ${text}` : text[0].toUpperCase() + text.slice(1))

  const people = mentors.filter((m) => inSubject(subject, m.role, ...m.expertise))
  const openRoles = roles
    .filter((r) => inSubject(subject, r.title, ...r.skills))
    .sort((a, b) => b.posted_on.localeCompare(a.posted_on))
  const tracks = INTERNSHIP_TRACKS.filter((t) => inSubject(subject, t.title, ...t.skills))
  const places = institutions.filter((p) => inSubject(subject, ...p.courses_offered))

  return (
    // Edge to edge: rows run off the side of the screen, as you swipe them.
    <div className="-mx-4 -mt-2 space-y-7 sm:-mx-6">
      {all && <Banners onInternship={() => setTrack(INTERNSHIP_TRACKS[0])} />}

      {all && mine === null && (
        <div className="px-4">
          <Skeleton className="h-64 w-full rounded-2xl" />
        </div>
      )}
      {all && joined.length > 0 && (
        <Section panel title={toName('keep learning')} to="/practice">
          <Row>
            {joined.map((c) => (
              <CourseTile key={c.id} c={c} line={mine?.get(c.id)} />
            ))}
          </Row>
        </Section>
      )}
      {all && mine !== null && toStart.length > 0 && (
        <Section panel={joined.length === 0} title={joined.length ? 'More courses' : toName('what do you want to learn?')}>
          <Row>
            {toStart.map((c) => (
              <CourseTile key={c.id} c={c} tag="Free to start" />
            ))}
          </Row>
        </Section>
      )}

      {course && (
        <Section panel title="Course">
          <div className="flex gap-4 px-4">
            <CourseTile c={course} line={mine?.get(course.id)} />
            <div className="min-w-0 flex-1">
              <p className="text-sm leading-relaxed text-ink-700">{course.tagline}</p>
            </div>
          </div>
        </Section>
      )}

      {loading && (
        <div className="flex gap-3 overflow-hidden px-4">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-52 w-36 shrink-0 rounded-2xl" />
          ))}
        </div>
      )}
      {people.length > 0 && (
        <Section title="Mentors" to="/community/mentors">
          <Row>
            {people.map((m) => (
              <button key={m.id} type="button" aria-haspopup="dialog" onClick={() => setMentor(m)} className={slot}>
                <Tile
                  art={
                    m.avatar ? (
                      <img src={m.avatar} alt="" loading="lazy" className="h-full w-full object-cover" />
                    ) : (
                      <span className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#6f63e2] to-[#4b3cb4] font-display text-4xl font-semibold text-white">
                        {initialsOf(m.name)}
                      </span>
                    )
                  }
                  title={m.name}
                  line={m.role}
                />
              </button>
            ))}
          </Row>
        </Section>
      )}

      {openRoles.length + tracks.length > 0 && (
        <Section title="Internships" to="/community/internships">
          <Row>
            {openRoles.map((r) => (
              <button key={r.id} type="button" aria-haspopup="dialog" onClick={() => onOpenRole(r.id)} className={slot}>
                <Tile
                  art={<IconArt icon={Briefcase} tint="from-emerald-400 to-teal-600" />}
                  tag={r.my_status ? 'Applied' : 'Open'}
                  title={r.title}
                  line={`${r.organisation} · ${roleFacts(r)}`}
                />
              </button>
            ))}
            {tracks.map((t) => (
              <button key={t.slug} type="button" aria-haspopup="dialog" onClick={() => setTrack(t)} className={slot}>
                <Tile
                  art={<IconArt icon={Briefcase} tint="from-teal-500 to-cyan-700" />}
                  tag={interest?.some((i) => i.track_slug === t.slug) ? 'Applied' : undefined}
                  title={t.title}
                  line="Apply with your CV"
                />
              </button>
            ))}
          </Row>
        </Section>
      )}

      {places.length > 0 && (
        <Section title="Learn in person" to="/community/institutions">
          <Row>
            {places.map((p) => (
              <button key={p.id} type="button" aria-haspopup="dialog" onClick={() => setAcademy(p)} className={slot}>
                <Tile
                  art={
                    p.logo_url ? (
                      <img src={p.logo_url} alt="" loading="lazy" className="h-full w-full bg-[#ffffff] object-contain p-3" />
                    ) : (
                      <span className="flex h-full w-full items-center justify-center bg-gradient-to-br from-sky-500 to-blue-700 font-display text-4xl font-semibold text-white">
                        {initialsOf(p.legal_name)}
                      </span>
                    )
                  }
                  title={p.legal_name}
                  line={
                    <>
                      {p.google_rating != null && (
                        <>
                          <Star size={11} className="mr-0.5 inline fill-amber-400 text-amber-400" />
                          {p.google_rating.toFixed(1)}{' '}
                        </>
                      )}
                      {p.city && (
                        <>
                          <MapPin size={11} className="mr-0.5 inline" />
                          {p.city}
                        </>
                      )}
                    </>
                  }
                />
              </button>
            ))}
          </Row>
        </Section>
      )}

      {all && (
        <Section title="Talk to someone" to="/wellness">
          <div className="grid grid-cols-2 gap-3 px-4">
            {SERVICES.map((s) => (
              <Link key={s.id} to="/wellness" className="press card flex min-h-[6.5rem] flex-col justify-between p-4">
                <s.icon size={24} className="text-brand-700" />
                <span className="text-sm font-semibold leading-snug text-ink-900">{s.who}</span>
              </Link>
            ))}
          </div>
        </Section>
      )}

      {mentor && <MentorProfileDialog mentor={mentor} onClose={() => setMentor(null)} />}
      {track && (
        <InterestDialog track={track} existing={interest?.find((i) => i.track_slug === track.slug)} onClose={() => setTrack(null)} />
      )}
      {academy && <ApplyDialog partner={academy} courses={academy.courses_offered} onClose={() => setAcademy(null)} />}
    </div>
  )
}
