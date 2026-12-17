import { useEffect, useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import {
  Briefcase,
  Building2,
  GraduationCap,
  HeartHandshake,
  Landmark,
  Plane,
} from 'lucide-react'
import { useAuthUser } from '@/lib/useAuth'
import { useProfile } from '@/lib/useProfile'
import { AppShell } from '@/components/app/AppShell'
import { Skeleton } from '@/components/ui'
import { fetchMentors } from '@/lib/mentors'
import { PartnerHub } from '@/components/partner/PartnerHub'
import { fetchInstitutionPartners, type InstitutionPartner } from '@/lib/institutionPartners'
import { SearchHeader } from '@/components/community/SearchHeader'
import { HomeBody, HomeHero } from '@/components/community/HomeFront'
import { InternshipRoleCard, InternshipRoleDialog, YourInternships, useInternships } from '@/components/community/Internships'
import { PhoneCourseResults, PhoneHomeBar, PhoneHomeBody } from '@/components/community/PhoneHome'
import { isPhone } from '@/lib/device'
import { COURSES } from '@/content/courses'
import type { Subject } from '@/lib/exploreSubjects'
import {
  CATEGORIES,
  GROUPS,
  groupOf,
  INTERNSHIP_TRACKS,
  InstitutionListingCard,
  InternshipCard,
  MarketSection,
  marketGrid,
  MentorListingCard,
  pinTopMentor,
  SERVICES,
  ServiceCard,
  toMentorListing,
  type Category,
  type Group,
  type MentorListing,
} from '@/components/community/Marketplace'


// ?category=mentors (or wellness, guidance, internships, institutions) opens
// the hub already filtered, so a link elsewhere in the app can point at one
// kind of support. Anything else is ignored and shows everything.
export const Route = createFileRoute('/community/')({
  validateSearch: (s: Record<string, unknown>): { category?: Category; partners?: true } => ({
    category: CATEGORIES.some((c) => c.id === s.category && c.id !== 'all') ? (s.category as Category) : undefined,
    // Someone who asked for the partner page by name. Only matters on a phone,
    // where a signed-out visitor is otherwise taken to the phone's welcome.
    partners: s.partners === true || s.partners === 'true' || s.partners === 1 ? true : undefined,
  }),
  component: CommunityIndexRoute,
})

/**
 * /community is dual-purpose: signed-out visitors get the public partner
 * page (PartnerHub: its whole job is bringing mentors, counsellors, career
 * guides, institutions and companies to the partner sign-up — there is no
 * student-facing content there); onboarded users get the in-app hub below.
 *
 * Defaults to the public page immediately, even while auth is still
 * resolving, and only swaps to the hub once a session is confirmed. A
 * blank, nav-less placeholder here used to be the alternative -- but that
 * meant every single visit to this route had a real window with NO navbar
 * in the DOM at all (every other public page renders its Navbar
 * immediately). A click landing in that window, or right as the blank div
 * got swapped for real content, hit nothing -- which is exactly the
 * intermittent "clicks don't work" pattern reported on this page. A signed-
 * in visitor sees a brief flash of the public page before the swap; that's
 * a much smaller cost than a page with no working navigation.
 */
function CommunityIndexRoute() {
  const { user, loading } = useAuthUser()
  const { partners } = Route.useSearch()
  const navigate = Route.useNavigate()
  // On a phone this address is the marketplace, the app itself. Someone signed
  // out is not shown the partner page in its place (they came for the app):
  // they go to the phone's welcome, unless the partner page is what they asked for.
  const toWelcome = isPhone() && !partners && !loading && !user
  useEffect(() => {
    if (toWelcome) void navigate({ to: '/welcome', replace: true })
  }, [toWelcome, navigate])

  if (user) return <CommunityHub />
  // A phone waits for the answer instead of flashing the partner page first.
  if (isPhone() && !partners) return <div className="surface-paper min-h-screen" aria-busy="true" />
  return <PartnerHub />
}

/**
 * The signed-in Community, laid out as a marketplace: one search and one set
 * of category chips over every kind of support — wellness, career guidance,
 * mentors, internships and partner institutions. Mentors and institutions
 * are real listings; wellness and guidance are requests read by the team;
 * internships show the roles they'll open in, never invented companies.
 */

function useMarketplaceData() {
  const [mentors, setMentors] = useState<MentorListing[]>([])
  const [institutions, setInstitutions] = useState<InstitutionPartner[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    const loadMentors = fetchMentors().then((list) => {
      if (active) setMentors(pinTopMentor(list.map(toMentorListing)))
    })
    const loadInstitutions = fetchInstitutionPartners().then((list) => {
      if (active) setInstitutions(list)
    })
    // A failed list just shows as empty — the rest of the marketplace still works.
    Promise.allSettled([loadMentors, loadInstitutions]).then(() => {
      if (active) setLoading(false)
    })
    return () => {
      active = false
    }
  }, [])

  return { mentors, institutions, loading }
}

const matches = (q: string, ...fields: (string | null | undefined | string[])[]) =>
  !q || fields.some((f) => (Array.isArray(f) ? f.join(' ') : (f ?? '')).toLowerCase().includes(q))

function ListingSkeletons() {
  return (
    <div className={marketGrid}>
      {[0, 1, 2].map((i) => (
        <Skeleton key={i} className="h-44 w-full rounded-2xl" />
      ))}
    </div>
  )
}

function HowSupportWorks() {
  const steps = [
    'Send a private request — only the MySkills team can see it.',
    'A real person reads it, never a bot.',
    'We reach out by email or phone, at your pace.',
  ]
  return (
    <div className="flex flex-col justify-center rounded-2xl bg-ink-900/[0.03] p-5">
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-500">How it works</p>
      <ol className="mt-3 space-y-3">
        {steps.map((s, i) => (
          <li key={s} className="flex items-start gap-3 text-sm leading-relaxed text-ink-700">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white text-xs font-semibold text-ink-900 ring-1 ring-ink-900/[0.08]">
              {i + 1}
            </span>
            {s}
          </li>
        ))}
      </ol>
    </div>
  )
}

/** How many of a kind the front page shows before "See all". */
const PREVIEW = 3

/**
 * The signed-in Community. It opens on the four things a student comes for,
 * given equal weight, with a short row of each beneath; choosing one (a tile,
 * a filter, or "See all") shows only that, in full. Searching looks across all
 * of them at once.
 */
function CommunityHub() {
  const { mentors, institutions, loading } = useMarketplaceData()
  const internships = useInternships()
  const { profile } = useProfile()
  const firstName = profile?.full_name?.trim().split(/\s+/)[0] ?? ''
  // The role open in the pop-up, by id, so it shows the application's new
  // state as soon as the lists reload.
  const [openRoleId, setOpenRoleId] = useState<string | null>(null)
  const openRole = internships.roles.find((r) => r.id === openRoleId)
  const [query, setQuery] = useState('')
  // A phone's Home has its own layout, and a subject to explore (PhoneHome.tsx).
  const phone = isPhone()
  const [subject, setSubject] = useState<Subject>('for-you')
  // The category lives in the address, so a filtered view can be linked to,
  // shared, and survives a refresh; "All" is the bare /community.
  const { category: fromUrl } = Route.useSearch()
  const navigate = Route.useNavigate()
  // Each kind of support has its own page now (Paul, 27 Oct 2026): an older
  // ?category= link goes straight there.
  useEffect(() => {
    if (!fromUrl) return
    const page = GROUPS.find((g) => g.id === groupOf(fromUrl))?.to
    if (page) void navigate({ to: page, replace: true })
  }, [fromUrl, navigate])
  const category: Category = 'all'
  const setCategory = (next: Category) => {
    void navigate({ search: { category: next === 'all' ? undefined : next }, replace: true })
    window.scrollTo({ top: 0 })
  }
  // Wellness and career guidance are browsed as one group.
  const group = groupOf(category)
  const q = query.trim().toLowerCase()

  // A link that asked for career guidance gets that card first.
  const support = SERVICES.filter((s) => matches(q, s.title, s.who, s.body, s.tags)).sort(
    (a, b) => Number(b.category === category) - Number(a.category === category),
  )
  const mentorHits = mentors.filter((m) => matches(q, m.name, m.role, m.location, m.expertise, m.bio))
  // Real roles once a company has one live; until then, the kinds of role
  // partner companies offer, marked as not open yet.
  // Newest first: a student coming back sees what is new at the top.
  const roleHits = internships.roles
    .filter((r) => matches(q, r.title, r.organisation, r.skills, r.description, r.location))
    .sort((a, b) => b.posted_on.localeCompare(a.posted_on))
  const hasRoles = internships.roles.length > 0
  const trackHits = INTERNSHIP_TRACKS.filter((t) => matches(q, t.title, t.body, t.skills))
  const internshipCount = roleHits.length + trackHits.length
  const institutionHits = institutions.filter((p) => matches(q, p.legal_name, p.city, p.courses_offered))

  const counts: Record<Group, number> = {
    mentors: mentorHits.length,
    support: support.length,
    internships: internshipCount,
    institutions: institutionHits.length,
  }
  // Search finds courses too, on a phone and a computer (Paul, 17 Dec 2026).
  const courseHits = q ? COURSES.filter((c) => c.status === 'open' && matches(q, c.title, c.tagline, c.skills)) : []
  const total = counts.mentors + counts.support + counts.internships + counts.institutions + courseHits.length

  // The front page: no group chosen and nothing being searched. It shows a
  // few of each; a chosen group, or a search, shows everything that matches.
  const front = group === null && !q
  const show = (g: Group) => group === null || group === g
  // While searching, a group with nothing to show gets out of the way;
  // without a search it stays, so an empty list reads as "none yet".
  const visible = (g: Group) => show(g) && (!q || counts[g] > 0)
  const some = <T,>(list: T[], n = PREVIEW) => (front ? list.slice(0, n) : list)
  const nothing = Boolean(q) && !loading && (group === null ? total === 0 : counts[group] === 0)

  // The group on show, if any: named beside the search, with a way back to everything.
  const openGroup = GROUPS.find((g) => g.id === group)

  return (
    <AppShell
      wide
      bar={
        phone ? (
          <PhoneHomeBar
            firstName={firstName}
            query={query}
            onQuery={setQuery}
            subject={subject}
            onSubject={(s) => {
              setQuery('')
              setSubject(s)
              window.scrollTo({ top: 0 })
            }}
          />
        ) : undefined
      }
    >
      <div className="space-y-8">
        {phone && <h1 className="sr-only">Home</h1>}
        {phone && q && !loading && (
          <p className="text-sm text-ink-600" aria-live="polite">
            {total} {total === 1 ? 'result' : 'results'} for “{query.trim()}”
          </p>
        )}
        {phone && courseHits.length > 0 && <PhoneCourseResults courses={courseHits} />}

        {/* The front page opens on a welcome; searching replaces it with results. */}
        {front && !phone && <HomeHero firstName={firstName} />}

        {/* Search is the way in: it leads the page and stays in reach while scrolling. */}
        {!phone && <SearchHeader
          query={query}
          onQuery={setQuery}
          filter={openGroup ? { label: openGroup.label, onClear: () => setCategory('all') } : undefined}
          resultCount={loading ? null : group === null ? total : counts[group]}
        />}
        {!phone && courseHits.length > 0 && !group && <PhoneCourseResults courses={courseHits} />}

        {/* Colleges live on their own pages: a search points there too. */}
        {q && !group && <CollegeSearchCard query={query.trim()} />}

        {/* The front page: doors, who is studying, a mentor to meet, and rows to browse. */}
        {front && phone && (
          <PhoneHomeBody
            subject={subject}
            mentors={mentors}
            institutions={institutions}
            roles={internships.roles}
            loading={loading}
            onOpenRole={setOpenRoleId}
          />
        )}
        {front && !phone && (
          <HomeBody
            mentors={mentors}
            institutions={institutions}
            roles={internships.roles}
            loading={loading}
            onOpenRole={setOpenRoleId}
          />
        )}
        {/* Search and the categories only (Paul, 3 Nov 2026): the student's
            internships, mentor and who sees their record are in the profile,
            and Study rooms has its own tab. */}

        {/* Results: shown once something is typed, or a group is chosen. */}
        {!front && (
          <>
          {nothing && (
            <div className="card p-8 text-center">
              <p className="font-display text-lg font-semibold text-ink-900">Nothing matches “{query.trim()}”</p>
              <p className="mt-1 text-sm text-ink-600">Try a skill like “SEO”, a city, or a broader word.</p>
              <button
                type="button"
                onClick={() => {
                  setQuery('')
                  setCategory('all')
                }}
                className="mt-4 text-sm font-semibold text-brand-700 hover:text-brand-800"
              >
                Clear search
              </button>
            </div>
          )}

          {visible('internships') && (
            <MarketSection
              icon={Briefcase}
              title="Internships"
              subtitle="Real work with partner companies: the step that turns practice into experience you can show."
              seeAll={front ? { to: '/community/internships', label: hasRoles ? `All ${internshipCount} roles` : 'See internships' } : undefined}
            >
              {/* With the section opened on its own, the student's applications lead it. */}
              {group === 'internships' && internships.applications.length > 0 && (
                <div className="mb-4">
                  <YourInternships applications={internships.applications} onChanged={() => void internships.reload()} />
                </div>
              )}
              <div className={marketGrid}>
                {some(roleHits).map((r) => (
                  <InternshipRoleCard key={r.id} role={r} onOpen={() => setOpenRoleId(r.id)} />
                ))}
                {some(trackHits).map((t) => (
                  <InternshipCard key={t.slug} track={t} />
                ))}
              </div>
            </MarketSection>
          )}

          {visible('mentors') && (
            <MarketSection
              icon={GraduationCap}
              title="Mentors"
              subtitle="People who’ve done the work. Open a profile to ask them to mentor you."
              seeAll={front ? { to: '/community/mentors', label: mentorHits.length > PREVIEW ? `All ${mentorHits.length} mentors` : 'See mentors' } : undefined}
            >
              {loading ? (
                <ListingSkeletons />
              ) : mentorHits.length === 0 ? (
                <p className="card p-6 text-sm text-ink-600">No mentors are listed yet. Check back soon.</p>
              ) : (
                <div className={marketGrid}>
                  {some(mentorHits).map((m) => (
                    <MentorListingCard key={m.id} mentor={m} />
                  ))}
                </div>
              )}
              {group === 'mentors' && !q && (
                <p className="mt-5 text-sm text-ink-600">
                  Done the work yourself?{' '}
                  <Link to="/become-a-mentor" className="font-semibold text-brand-700 hover:underline">
                    Become a mentor
                  </Link>
                </p>
              )}
            </MarketSection>
          )}

          {visible('institutions') && (
            <MarketSection
              icon={Building2}
              title="Institutions"
              subtitle="Verified training institutions for classroom and offline learning."
              seeAll={
                front
                  ? { to: '/community/institutions', label: institutionHits.length > PREVIEW ? `All ${institutionHits.length} institutions` : 'See institutions' }
                  : undefined
              }
            >
              {loading ? (
                <ListingSkeletons />
              ) : institutionHits.length === 0 ? (
                <p className="card p-6 text-sm text-ink-600">No institutions are listed yet. Check back soon.</p>
              ) : (
                <div className={marketGrid}>
                  {some(institutionHits).map((p) => (
                    <InstitutionListingCard key={p.id} partner={p} />
                  ))}
                </div>
              )}
              {group === 'institutions' && !q && (
                <p className="mt-5 text-sm text-ink-600">
                  Run courses yourself?{' '}
                  <Link to="/become-a-partner-institution" className="font-semibold text-brand-700 hover:underline">
                    List your institution
                  </Link>
                </p>
              )}
            </MarketSection>
          )}
          {visible('support') && (
            <MarketSection
              icon={HeartHandshake}
              title="Wellness & Guidance"
              subtitle="For the moments practice alone can’t fix: overwhelm, self-doubt, or not knowing what’s next."
              seeAll={front ? { to: '/wellness', label: 'Your wellbeing' } : undefined}
            >
              <div className="grid gap-4 lg:grid-cols-2">
                {support.map((s) => (
                  <ServiceCard key={s.id} service={s} />
                ))}
              </div>
              {/* The detail of how it works belongs to the group's own page, not the front. */}
              {group === 'support' && (
                <div className="mt-4">
                  <HowSupportWorks />
                </div>
              )}
            </MarketSection>
          )}

          </>
        )}
      </div>
      {openRole && (
        <InternshipRoleDialog role={openRole} onClose={() => setOpenRoleId(null)} onChanged={() => void internships.reload()} />
      )}
    </AppShell>
  )
}

/** A search on Home can be for a college or university (Paul, 17 Dec 2026):
 *  those are on Study in India and Study abroad. */
function CollegeSearchCard({ query }: { query: string }) {
  return (
    <section aria-label="Colleges and universities" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-ink-200 bg-white p-4 shadow-e1">
      <p className="min-w-0 text-sm text-ink-700">
        <span className="font-semibold text-ink-900">Looking for a college or university?</span> Find “{query}” among the programmes and colleges in
        India and abroad.
      </p>
      <span className="flex shrink-0 gap-2">
        <Link to="/study-in-india" className="press inline-flex h-9 items-center gap-1.5 rounded-xl bg-ink-900 px-3.5 text-sm font-semibold text-white hover:bg-ink-800">
          <Landmark size={15} /> Study in India
        </Link>
        <Link to="/study-abroad" className="press inline-flex h-9 items-center gap-1.5 rounded-xl border border-ink-200 px-3.5 text-sm font-semibold text-ink-800 hover:bg-ink-100">
          <Plane size={15} /> Study Abroad
        </Link>
      </span>
    </section>
  )
}
