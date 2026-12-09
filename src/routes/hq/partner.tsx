import { useCallback, useEffect, useState } from 'react'
import { createFileRoute, Link, Navigate, Outlet, useRouter, useRouterState } from '@tanstack/react-router'
import { KeyRound, LayoutDashboard, LogOut, UserRound, Users } from 'lucide-react'
import { requireStaffSession } from '@/lib/guards'
import { signOut } from '@/lib/auth'
import { useAuthUser, userDisplayName } from '@/lib/useAuth'
import { errorMessage } from '@/lib/errors'
import { myStaffSections } from '@/lib/staffAccess'
import { fetchMyMentees, type MentorSideMatch } from '@/lib/mentorMatches'
import { RESOURCE_LABEL } from '@/lib/communityPortal'
import { PARTNER_DESK, loadPartnerDesk, partnerKinds, type PartnerDeskAccess } from '@/lib/partnerDesk'
import { MentorPortalContext, PortalAccessContext, PortalNameContext } from '@/components/mentoring/MentorPortalContext'
import { RequestsLine } from '@/components/mentoring/RequestsLine'
import { Alert, EmptyState, Skeleton } from '@/components/ui'

/**
 * A partner's desk in Headquarters (Paul, 9 Dec 2026): a mentor, counsellor,
 * company or college signs in at /hq/login with the login the team gave them
 * and works here, with their own students only (the server decides that, as
 * it always has). It looks like the team desk it belongs to, in the same
 * colour, but holds only the partner's own work.
 */
export const Route = createFileRoute('/hq/partner')({
  beforeLoad: requireStaffSession,
  component: PartnerDeskLayout,
})

interface Tab {
  to: string
  label: string
  icon: typeof Users
  count?: number
  exact?: boolean
}

function PartnerDeskLayout() {
  const router = useRouter()
  const pathname = useRouterState({ select: (s) => s.location.pathname }).replace(/\/$/, '')
  const { user } = useAuthUser()
  const [desk, setDesk] = useState<PartnerDeskAccess | null>(null)
  const [rows, setRows] = useState<MentorSideMatch[]>([])
  const [error, setError] = useState<string>()
  // A team member who is also a partner (a mentor on the team) gets the way back.
  const [staff, setStaff] = useState(false)

  useEffect(() => {
    let active = true
    void myStaffSections().then((s) => active && setStaff(s.length > 0))
    return () => {
      active = false
    }
  }, [])

  const load = useCallback(async () => {
    try {
      const d = await loadPartnerDesk()
      // Only a mentor has requests to load; asking for anyone else is an error.
      setRows(d.mentor ? await fetchMyMentees() : [])
      setDesk(d)
      setError(undefined)
      return d
    } catch (e) {
      setError(errorMessage(e))
      return null
    }
  }, [])

  // A mentor whose profile isn't finished starts on it. First load only:
  // saving the profile mustn't move them anywhere.
  useEffect(() => {
    void load().then((d) => {
      if (d?.mentor && !d.mentor.ready && window.location.pathname.replace(/\/$/, '') === '/hq/partner') {
        router.navigate({ to: '/hq/partner/profile', replace: true })
      }
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function handleSignOut() {
    await signOut()
    router.navigate({ to: '/hq/login' })
  }

  const kinds = desk ? partnerKinds(desk) : []
  const look = PARTNER_DESK[kinds[0] ?? 'mentor']
  const name = desk?.mentor?.full_name || (user ? userDisplayName(user) : undefined)
  const organisation = desk?.access.find((a) => a.organisation)?.organisation
  const waiting = rows.filter((r) => r.status === 'requested').length

  const tabs: Tab[] = !desk
    ? []
    : [
        { to: '/hq/partner', label: 'Desk home', icon: LayoutDashboard, exact: true },
        ...(desk.mentor ? [{ to: '/hq/partner/students', label: 'My students', icon: Users, count: waiting }] : []),
        ...desk.access.map((a) => ({
          to: `/hq/partner/${a.resource}`,
          label: a.resource === 'internships' ? 'Internships' : `My ${RESOURCE_LABEL[a.resource].toLowerCase()} students`,
          icon: PARTNER_DESK[a.resource === 'mentors' ? 'mentor' : a.resource].icon,
        })),
        { to: '/hq/partner/profile', label: 'My profile', icon: UserRound },
      ]

  return (
    <div className="surface-paper min-h-screen">
      <header className={`sticky top-0 z-30 text-white ${desk ? look.bar : 'bg-ink-900'}`}>
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <Link to="/hq/partner" className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/15">
              <look.icon size={17} />
            </span>
            <span className="truncate font-display text-lg font-semibold tracking-tight">{look.name} desk</span>
            <span className="hidden rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-white/85 sm:inline">
              Partner
            </span>
          </Link>
          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <div className="hidden text-right leading-tight md:block">
              <p className="max-w-[16rem] truncate text-xs text-white/70">{user?.email}</p>
              <p className="text-[11px] font-semibold text-white/90">
                {[kinds.map((k) => PARTNER_DESK[k].what).join(' · '), organisation].filter(Boolean).join(' · ')}
              </p>
            </div>
            {staff && (
              <Link
                to="/hq"
                className="hidden items-center gap-1.5 rounded-xl bg-white/15 px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-white/25 sm:inline-flex"
              >
                <KeyRound size={13} /> Team desks
              </Link>
            )}
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="group flex items-center gap-2 rounded-xl bg-white px-3.5 py-2 text-sm font-medium text-ink-900 transition-colors hover:bg-ink-100"
            >
              <LogOut size={15} className="text-ink-500" />
              Sign out
            </button>
          </div>
        </div>
        {tabs.length > 0 && (
          <nav aria-label="Your desk" className="border-t border-white/10 bg-black/10">
            <ul className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-3 sm:px-5 lg:px-7">
              {tabs.map((t) => {
                const active = t.exact ? pathname === t.to : pathname === t.to || pathname.startsWith(`${t.to}/`)
                return (
                  <li key={t.to} className="shrink-0">
                    <Link
                      to={t.to}
                      aria-current={active ? 'page' : undefined}
                      className={`flex items-center gap-2 border-b-2 px-3 py-2.5 text-sm font-medium transition-colors ${
                        active ? 'border-white text-white' : 'border-transparent text-white/75 hover:text-white'
                      }`}
                    >
                      <t.icon size={15} />
                      {t.label}
                      {(t.count ?? 0) > 0 && (
                        <span className="rounded-full bg-amber-400 px-1.5 py-0.5 text-[11px] font-bold leading-none text-ink-900">{t.count}</span>
                      )}
                    </Link>
                  </li>
                )
              })}
            </ul>
          </nav>
        )}
      </header>

      <main className="mx-auto max-w-5xl px-4 pb-10 pt-6 sm:px-6 sm:pt-8 lg:px-8">
        {error ? (
          <Alert tone="danger" title="Couldn’t load your desk">
            <p>{error}</p>
          </Alert>
        ) : !desk ? (
          <>
            <Skeleton className="h-8 w-56" />
            <Skeleton className="mt-4 h-48 w-full" />
          </>
        ) : kinds.length === 0 ? (
          // A team member with no partner work belongs on the team desks.
          staff ? (
            <Navigate to="/hq" replace />
          ) : (
            <EmptyState
              icon={KeyRound}
              title="Your login isn’t linked to a desk yet"
              description="Partner logins are added by the MySkills team. If they've told you it's ready, check you signed in with the email they used, or ask them to add you."
            />
          )
        ) : (
          <PortalAccessContext.Provider value={desk.access}>
            <PortalNameContext.Provider value={name}>
              <MentorPortalContext.Provider
                value={desk.mentor ? { profile: desk.mentor, rows, reload: async () => void (await load()) } : null}
              >
                {desk.mentor && <RequestsLine rows={rows} />}
                <Outlet />
              </MentorPortalContext.Provider>
            </PortalNameContext.Provider>
          </PortalAccessContext.Provider>
        )}
      </main>
    </div>
  )
}
