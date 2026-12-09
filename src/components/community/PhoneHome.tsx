import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react'
import { ListingsLink } from '@/components/community/ListingsLink'
import { Link } from '@tanstack/react-router'
import {
  ArrowRight,
  BadgeCheck,
  Bot,
  Briefcase,
  Building2,
  Check,
  ChevronRight,
  GraduationCap,
  Landmark,
  MapPin,
  MoonStar,
  PenLine,
  Plane,
  Search,
  Sparkles,
  Star,
  X,
  type LucideIcon,
} from 'lucide-react'
import { COURSES, type Course } from '@/content/courses'
import { ROOMS_NOW, useRoomsOnline } from '@/lib/focusRooms'
import { SUBJECTS, SUBJECT_ORDER, inSubject, type Subject } from '@/lib/exploreSubjects'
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
import { INTERNSHIP_TRACKS, MentorProfileDialog, SERVICES, initialsOf, isTopMentor, type InternshipTrack, type MentorListing } from './Marketplace'
import type { useInternships } from './Internships'

/*
 * Home on a phone (Paul, 1 Dec 2026): a place to explore, laid out like a
 * shopping app. Four service tiles, a search box and a row of subjects on the
 * brand colour; then the programmes, how they are made for the AI era, and
 * rows of cards to swipe. No welcome text and no popular searches. A computer and a
 * tablet keep HomeFront.tsx. Only real listings are shown.
 *
 * The band and the big cards use the brand's and the courses' colours as fixed values with white
 * text, so the app's dark theme leaves them as they are.
 */

type Roles = ReturnType<typeof useInternships>['roles']

/** The open programmes, the AI one first. */
const OPEN = SUBJECT_ORDER.flatMap((id) => COURSES.filter((c) => c.id === id && c.status === 'open'))

const noBar = '[scrollbar-width:none] [&::-webkit-scrollbar]:hidden'

const SERVICE_TILES = [
  { to: '/community/mentors', label: 'Mentors', icon: GraduationCap, tint: 'text-[#5b4bd6]' },
  { to: '/community/internships', label: 'Internships', icon: Briefcase, tint: 'text-[#0d9488]' },
  { to: '/community/institutions', label: 'Institutions', icon: Building2, tint: 'text-[#0284c7]' },
  { to: '/study-abroad', label: 'Abroad', icon: Plane, tint: 'text-[#c026d3]' },
  { to: '/study-in-india', label: 'India', icon: Landmark, tint: 'text-[#ea580c]' },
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
    ...OPEN.map((c) => ({ id: c.id, label: SUBJECTS[c.id].label, icon: c.icon })),
  ]

  return (
    <>
      <div className="bg-gradient-to-b from-[#6f63e2] to-[#5b4bd6] px-4 pb-2.5 pt-3 text-white">
        <nav aria-label="Services" className="grid grid-cols-5 gap-2">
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
          <span className="sr-only">Search programmes, mentors, internships and institutions</span>
          <input
            ref={inputRef}
            type="search"
            enterKeyHint="search"
            value={query}
            onChange={(e) => onQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && inputRef.current?.blur()}
            placeholder="Search programmes, mentors…"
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

/* ------------------------------------------------------------- the pieces */

function Section({
  title,
  to,
  seeAll = 'See all',
  children,
}: {
  title: string
  to?: '/community/mentors' | '/community/internships' | '/community/institutions' | '/wellness' | '/practice'
  seeAll?: string
  children: ReactNode
}) {
  return (
    <section aria-label={title}>
      <div className="mb-2 flex min-h-11 items-center justify-between gap-3 px-4">
        <h2 className="font-display text-xl font-semibold tracking-tight text-ink-900">{title}</h2>
        {to && (
          <Link
            to={to}
            aria-label={`${seeAll}: ${title}`}
            className="press -mr-2 flex h-11 shrink-0 items-center gap-0.5 px-2 text-sm font-semibold text-brand-700"
          >
            {seeAll} <ChevronRight size={16} />
          </Link>
        )}
      </div>
      {children}
    </section>
  )
}

/** A row to swipe. Each card stops level with the page's edge. */
const Row = ({ children }: { children: ReactNode }) => (
  <div className={`flex snap-x snap-proximity scroll-px-4 gap-3 overflow-x-auto px-4 [&>*]:snap-start ${noBar}`}>{children}</div>
)

/** A mentor: a portrait, then a name and one line. */
function MentorTile({ m, onOpen }: { m: MentorListing; onOpen: () => void }) {
  return (
    <button type="button" aria-haspopup="dialog" onClick={onOpen} className="press flex w-36 shrink-0 flex-col text-left">
      <span className="relative block aspect-[4/5] w-full overflow-hidden rounded-2xl">
        {m.avatar ? (
          <img src={m.avatar} alt="" loading="lazy" className="h-full w-full object-cover" />
        ) : (
          <span className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#6f63e2] to-[#3d3192] font-display text-4xl font-semibold text-white">
            {initialsOf(m.name)}
          </span>
        )}
        {isTopMentor(m) && (
          <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-full bg-black/65 px-2 py-1 text-[10px] font-semibold leading-none text-white">
            <Star size={10} className="fill-amber-400 text-amber-400" /> Top Mentor
          </span>
        )}
      </span>
      <span className="mt-2 line-clamp-1 text-sm font-semibold text-ink-900">{m.name}</span>
      <span className="mt-0.5 line-clamp-2 text-xs leading-snug text-ink-600">{m.role}</span>
    </button>
  )
}

/** An internship or an institution: what it is on the left, and what a tap does. */
function ListCard({
  art,
  title,
  line,
  foot,
  action,
  done = false,
  onOpen,
}: {
  art: ReactNode
  title: string
  line: ReactNode
  foot: string
  action: string
  /** Already applied: the action reads as a state. */
  done?: boolean
  onOpen: () => void
}) {
  return (
    <button type="button" aria-haspopup="dialog" onClick={onOpen} className="press card flex w-[17rem] shrink-0 flex-col p-4 text-left">
      <span className="flex items-center gap-3">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl">{art}</span>
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 text-[15px] font-semibold leading-snug text-ink-900">{title}</span>
          <span className="mt-0.5 line-clamp-1 text-xs text-ink-600">{line}</span>
        </span>
      </span>
      <span className="mt-auto flex items-center justify-between gap-3 pt-4">
        <span className="line-clamp-1 min-w-0 text-xs text-ink-600">{foot}</span>
        <span
          className={`inline-flex shrink-0 items-center gap-1 text-sm font-semibold ${done ? 'text-emerald-700' : 'text-brand-700'}`}
        >
          {done && <Check size={14} strokeWidth={3} />}
          {action}
          {!done && <ArrowRight size={14} />}
        </span>
      </span>
    </button>
  )
}

const JobArt = () => (
  <span className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#14b8a6] to-[#115e59] text-white">
    <Briefcase size={22} />
  </span>
)

/* ------------------------------------------------------------- programmes */

/** How far a student is in a programme they have joined. A built-in one has no count here. */
interface Joined {
  done?: number
  total?: number
}

/** Opens a programme: one on the course engine has its own page; the two built in open in the Workbook. */
function ProgrammeLink({ c, className, children }: { c: Course; className: string; children: ReactNode }) {
  const entry = WORKBOOK_ENTRY[c.id]
  return 'engine' in entry ? (
    <Link to="/programmes/$slug" params={{ slug: entry.engine }} className={className}>
      {children}
    </Link>
  ) : (
    <Link to="/practice" onClick={() => rememberProgramme(entry.builtIn === 'digital-marketing' ? 1 : 2)} className={className}>
      {children}
    </Link>
  )
}

/** A programme, as a poster: the first thing on Home. */
function ProgrammeCard({ c, joined, full = false }: { c: Course; joined?: Joined; full?: boolean }) {
  const counted = joined?.total ? { done: Math.min(joined.done ?? 0, joined.total), total: joined.total } : null
  return (
    <ProgrammeLink
      c={c}
      className={`press relative flex h-56 shrink-0 flex-col overflow-hidden rounded-3xl bg-gradient-to-br p-5 text-white shadow-e2 ${SUBJECTS[c.id].grad} ${
        full ? 'w-full' : 'w-[82%] max-w-[20rem]'
      }`}
    >
      <span aria-hidden className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-white/10" />
      <c.icon aria-hidden size={120} strokeWidth={1} className="pointer-events-none absolute -bottom-7 -right-7 text-white/10" />
      <span className="relative flex items-center justify-between">
        <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/20 ring-1 ring-white/25">
          <c.icon size={22} />
        </span>
        <span className="rounded-full bg-black/25 px-2.5 py-1 text-[11px] font-semibold">{joined ? 'In your Workbook' : 'Free to start'}</span>
      </span>
      <span className="relative mt-3 line-clamp-2 font-display text-[22px] font-semibold leading-tight">{c.title}</span>
      <span className="relative mt-1 line-clamp-1 text-sm text-white/90">{SUBJECTS[c.id].ai}</span>
      <span className="relative mt-auto flex items-center justify-between gap-3">
        <span className="min-w-0 flex-1 text-xs text-white/90">
          {counted ? (
            <>
              {counted.done} of {counted.total} modules
              <span aria-hidden className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-white/25">
                <span className="block h-full rounded-full bg-[#ffffff]" style={{ width: `${(counted.done / counted.total) * 100}%` }} />
              </span>
            </>
          ) : (
            c.facts[0]
          )}
        </span>
        <span className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-[#ffffff] px-4 text-sm font-semibold text-[#1b1815]">
          {joined ? 'Continue' : 'Start'} <ArrowRight size={14} />
        </span>
      </span>
    </ProgrammeLink>
  )
}

/** Programmes that match a search, above the other results. */
export function PhoneCourseResults({ courses }: { courses: Course[] }) {
  const mine = useMyProgrammes()
  return (
    <div className="-mx-4 sm:-mx-6">
      <Section title="Programmes">
        <Row>
          {courses.map((c) => (
            <ProgrammeCard key={c.id} c={c} joined={mine?.get(c.id)} />
          ))}
        </Row>
      </Section>
    </div>
  )
}

/**
 * How every programme is made for the AI era (Paul, 1 Dec 2026): what AI does
 * in each one, from its own content (lib/exploreSubjects.ts), not a slogan.
 */
function AiEraCard({ courses }: { courses: Course[] }) {
  return (
    <section
      aria-labelledby="ai-era"
      className="relative mx-4 overflow-hidden rounded-3xl bg-gradient-to-b from-[#2a2370] to-[#15123d] p-5 text-white shadow-e2 ring-1 ring-inset ring-white/15"
    >
      <span aria-hidden className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-[#8f7bff]/35 blur-3xl" />
      <span className="relative flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-[#8f85ee] to-[#5b4bd6] ring-1 ring-white/25">
        <Sparkles size={22} />
      </span>
      <h2 id="ai-era" className="relative mt-4 font-display text-[26px] font-semibold leading-[1.15] tracking-tight">
        Every programme, designed for the{' '}
        <span className="bg-gradient-to-r from-[#b3a6ff] to-[#f0abfc] bg-clip-text text-transparent">AI era</span>
      </h2>
      <p className="relative mt-2 text-sm text-white/80">Learn the skill, and how to use AI in it.</p>
      <ul className="relative mt-3 divide-y divide-white/10">
        {courses.map((c) => (
          <li key={c.id}>
            <ProgrammeLink c={c} className="press flex min-h-14 items-center gap-3 py-2">
              <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${SUBJECTS[c.id].grad}`}>
                <c.icon size={18} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold">{c.title}</span>
                <span className="block text-xs text-white/75">{SUBJECTS[c.id].ai}</span>
              </span>
              <ChevronRight size={16} className="shrink-0 text-white/60" />
            </ProgrammeLink>
          </li>
        ))}
      </ul>
    </section>
  )
}

const AGENT_STEPS = [
  { icon: PenLine, label: 'You brief' },
  { icon: Bot, label: 'AI works' },
  { icon: BadgeCheck, label: 'You check' },
]

/** Agentic AI, on its own: what working with an agent looks like. */
function AgenticCard({ c, joined }: { c: Course; joined?: Joined }) {
  return (
    <section aria-label="Agentic AI" className="mx-4">
      <ProgrammeLink
        c={c}
        className={`press relative block overflow-hidden rounded-3xl bg-gradient-to-br p-5 text-white shadow-e2 ${SUBJECTS[c.id].grad}`}
      >
        <span aria-hidden className="pointer-events-none absolute -left-16 -top-16 h-48 w-48 rounded-full bg-white/10" />
        <span className="relative block font-display text-[26px] font-semibold leading-tight tracking-tight">Agentic AI</span>
        <span className="relative mt-1 block text-sm text-white/90">Put AI agents to work, and stay in charge.</span>
        <span className="relative mt-5 flex items-start">
          {AGENT_STEPS.map((s, i) => (
            <Fragment key={s.label}>
              {i > 0 && <span aria-hidden className="mt-6 h-px flex-1 border-t-2 border-dashed border-white/40" />}
              <span className="flex w-[4.75rem] shrink-0 flex-col items-center gap-2">
                <span
                  className={`flex h-12 w-12 items-center justify-center rounded-2xl ring-1 ring-white/30 ${
                    i === 1 ? 'bg-[#ffffff] text-[#5b21b6]' : 'bg-white/20'
                  }`}
                >
                  <s.icon size={22} />
                </span>
                <span className="text-xs font-semibold">{s.label}</span>
              </span>
            </Fragment>
          ))}
        </span>
        <span className="relative mt-5 flex items-center justify-between gap-3">
          <span className="text-xs text-white/90">
            {joined?.total ? `${joined.done ?? 0} of ${joined.total} modules` : `${c.facts[0]} · No coding`}
          </span>
          <span className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-[#ffffff] px-5 text-sm font-semibold text-[#1b1815]">
            {joined ? 'Continue' : 'Start Free'} <ArrowRight size={15} />
          </span>
        </span>
      </ProgrammeLink>
    </section>
  )
}

// A stock photo (Unsplash, free to use), as on Study rooms: not a MySkills student.
const STUDY_PHOTO = 'https://images.unsplash.com/photo-1675664535418-959dd68004fd?auto=format&fit=crop&w=360&h=440&q=70'

function StudyCard() {
  return (
    <section aria-label="Study with friends" className="mx-4">
      <Link
        to="/study-rooms"
        className="press relative flex h-40 overflow-hidden rounded-3xl bg-gradient-to-br from-[#6f63e2] to-[#3d3192] text-white shadow-e2"
      >
        <span className="flex min-w-0 flex-1 flex-col items-start p-5">
          <span className="font-display text-xl font-semibold leading-tight">Study with friends</span>
          <span className="mt-1 text-sm text-white/90">Live study rooms</span>
          <span className="mt-auto inline-flex h-9 items-center gap-1.5 rounded-full bg-[#ffffff] px-4 text-sm font-semibold text-[#1b1815]">
            Join a Room <ArrowRight size={14} />
          </span>
        </span>
        <img src={STUDY_PHOTO} alt="" loading="lazy" className="w-[38%] shrink-0 object-cover" />
      </Link>
    </section>
  )
}

/** The programmes the student has joined, and how far they are. Null until known. */
function useMyProgrammes(): Map<Course['id'], Joined> | null {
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
  const mine = new Map<Course['id'], Joined>()
  for (const c of COURSES) {
    const entry = WORKBOOK_ENTRY[c.id]
    if ('engine' in entry) {
      const e = engine.find((x) => x.slug === entry.engine)
      if (e) mine.set(c.id, { done: e.modules_done, total: e.modules_total })
    } else if (workbook.includes(entry.builtIn) || (entry.builtIn === 'digital-marketing' ? dm.result : gl.result)) {
      mine.set(c.id, {})
    }
  }
  return mine
}

/* --------------------------------------------------------------- the page */

/**
 * Everything under the bar, in Paul's order (1 Dec 2026): the programmes, how
 * they are made for the AI era, Agentic AI, mentors, internships, then the
 * rest. A subject shows its programme and only what is about it.
 */
export function PhoneHomeBody({
  subject,
  mentors,
  institutions,
  roles,
  loading,
  onOpenRole,
}: {
  subject: Subject
  mentors: MentorListing[]
  institutions: InstitutionPartner[]
  roles: Roles
  loading: boolean
  onOpenRole: (id: string) => void
}) {
  const mine = useMyProgrammes()
  const interest = useMyInterest()
  const [mentor, setMentor] = useState<MentorListing | null>(null)
  const [track, setTrack] = useState<InternshipTrack | null>(null)
  const [academy, setAcademy] = useState<InstitutionPartner | null>(null)

  const all = subject === 'for-you'
  const programme = OPEN.find((c) => c.id === subject)
  const agentic = OPEN.find((c) => c.id === 'agentic-ai')
  // What the student is part-way through comes first.
  const programmes = [...OPEN].sort((a, b) => Number(mine?.has(b.id) ?? false) - Number(mine?.has(a.id) ?? false))

  const people = mentors.filter((m) => inSubject(subject, m.role, ...m.expertise))
  const openRoles = roles
    .filter((r) => inSubject(subject, r.title, ...r.skills))
    .sort((a, b) => b.posted_on.localeCompare(a.posted_on))
  const tracks = INTERNSHIP_TRACKS.filter((t) => inSubject(subject, t.title, ...t.skills))
  const places = institutions.filter((p) => inSubject(subject, ...p.courses_offered))

  return (
    // Edge to edge: rows run off the side of the screen, as you swipe them.
    <div className="-mx-4 -mt-3 space-y-8 sm:-mx-6">
      {all && (
        <>
          <Section title="Programmes" to={mine?.size ? '/practice' : undefined} seeAll="My Workbook">
            {mine === null ? (
              <div className="px-4">
                <Skeleton className="h-56 w-full rounded-3xl" />
              </div>
            ) : (
              <Row>
                {programmes.map((c) => (
                  <ProgrammeCard key={c.id} c={c} joined={mine.get(c.id)} />
                ))}
              </Row>
            )}
          </Section>
          <AiEraCard courses={OPEN} />
          {agentic && <AgenticCard c={agentic} joined={mine?.get(agentic.id)} />}
        </>
      )}

      {programme && (
        <div className="px-4 pt-3">
          <ProgrammeCard c={programme} joined={mine?.get(programme.id)} full />
          <p className="mt-4 text-sm leading-relaxed text-ink-700">{programme.tagline}</p>
        </div>
      )}

      {loading && (
        <div className="flex gap-3 overflow-hidden px-4">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-56 w-36 shrink-0 rounded-2xl" />
          ))}
        </div>
      )}
      {people.length > 0 && (
        <Section title="Mentors" to="/community/mentors">
          <Row>
            {people.map((m) => (
              <MentorTile key={m.id} m={m} onOpen={() => setMentor(m)} />
            ))}
          </Row>
        </Section>
      )}

      {openRoles.length + tracks.length > 0 && (
        <Section title="Internships" to="/community/internships">
          <Row>
            {openRoles.map((r) => (
              <ListCard
                key={r.id}
                art={<JobArt />}
                title={r.title}
                line={r.organisation}
                foot={roleFacts(r)}
                action={r.my_status ? 'Applied' : 'Apply'}
                done={Boolean(r.my_status)}
                onOpen={() => onOpenRole(r.id)}
              />
            ))}
            {tracks.map((t) => {
              const applied = interest?.some((i) => i.track_slug === t.slug) ?? false
              return (
                <ListCard
                  key={t.slug}
                  art={<JobArt />}
                  title={t.title}
                  line={t.skills.join(' · ')}
                  foot="With your CV"
                  action={applied ? 'Applied' : 'Apply'}
                  done={applied}
                  onOpen={() => setTrack(t)}
                />
              )
            })}
          </Row>
        </Section>
      )}

      {all && <StudyCard />}

      <ListingsLink />

      {places.length > 0 && (
        <Section title="Learn in person" to="/community/institutions">
          <Row>
            {places.map((p) => (
              <ListCard
                key={p.id}
                art={
                  p.logo_url ? (
                    <img src={p.logo_url} alt="" loading="lazy" className="h-full w-full bg-[#ffffff] object-contain p-1" />
                  ) : (
                    <span className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#0284c7] to-[#1e3a8a] font-display text-lg font-semibold text-white">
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
                foot={p.courses_offered[0] ?? ''}
                action="Apply"
                onOpen={() => setAcademy(p)}
              />
            ))}
          </Row>
        </Section>
      )}

      {all && (
        <Section title="Talk to someone">
          <div className="grid grid-cols-2 gap-3 px-4">
            {SERVICES.map((s) => (
              <Link key={s.id} to="/wellness" className="press card flex min-h-28 flex-col justify-between p-4">
                <span className={`flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br text-white ${s.tint}`}>
                  <s.icon size={20} />
                </span>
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
