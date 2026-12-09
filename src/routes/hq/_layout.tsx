import { useEffect, useState, type ReactNode } from 'react'
import { createFileRoute, Link, Navigate, Outlet, useRouter, useRouterState } from '@tanstack/react-router'
import {
  ArrowLeftRight,
  ChevronDown,
  Crown,
  ExternalLink,
  House,
  Inbox,
  LayoutGrid,
  LogOut,
  Menu,
  ShieldAlert,
} from 'lucide-react'
import { signOut } from '@/lib/auth'
import { useAuthUser } from '@/lib/useAuth'
import { isPartner, loadPartnerDesk } from '@/lib/partnerDesk'
import { useInboxItems } from '@/lib/adminInbox'
import { requireStaffSession } from '@/lib/guards'
import { StaffAccessContext, useStaffAccess, type StaffSection } from '@/lib/staffAccess'
import { ADMIN_GROUPS as GROUPS, visibleGroups, type NavItem } from '@/lib/adminNav'
import { DESKS, deskHome, deskItems, deskOfPath, homeDesk, isChief, myDesks, rememberDesk, type Desk } from '@/lib/desks'
import { EmptyState, Skeleton } from '@/components/ui'

/**
 * Pathless layout for every /admin page EXCEPT /admin/login — the leading
 * underscore means this segment contributes nothing to the URL, it only
 * groups the real admin pages under one guard + shell. login.tsx is a
 * sibling of this file (not inside _layout/), so it never goes through
 * requireStaffSession or renders inside this shell — it IS where a
 * signed-out visitor lands, so it can't be behind the gate it redirects to.
 *
 * Per-section access replaces the old binary is_admin()-only gate — see
 * docs/supabase-staff-permissions.sql. This layout only checks "is this any
 * kind of staff member at all"; each leaf page below gates its own section
 * via <RequireSection>/<RequireAdmin> (src/components/admin/AdminSectionGate.tsx).
 *
 * beforeLoad only keeps signed-out users away; the checks below decide what
 * renders — neither is a security boundary, RLS is.
 */
export const Route = createFileRoute('/hq/_layout')({
  beforeLoad: requireStaffSession,
  component: AdminLayout,
})

function isActive(t: NavItem, pathname: string, programme: string | undefined) {
  if (t.search) return pathname === t.to && programme === t.search.programme
  return t.exact ? pathname === t.to : pathname === t.to || pathname.startsWith(`${t.to}/`)
}

function useLocationParts() {
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const programme = useRouterState({
    select: (s) => (s.location.search as { programme?: string } | undefined)?.programme,
  })
  return { pathname, programme }
}

type NavGroup = { label: string; items: NavItem[] }

function NavLinks({
  groups,
  onPick,
  badges = {},
}: {
  groups: NavGroup[]
  onPick?: () => void
  /** A count to show beside an item, keyed by its address. */
  badges?: Record<string, number>
}) {
  const { pathname, programme } = useLocationParts()
  return (
    <div className="space-y-5">
      {groups.map((g) => (
        <div key={g.label}>
          <p className="px-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-400">{g.label}</p>
          <ul className="mt-1.5 space-y-0.5">
            {g.items.map((t) => {
              const { to, search, label, icon: Icon } = t
              // Prefix matching so a sub-page keeps its item lit; Overview has
              // to be exact or it would match every child route.
              const active = isActive(t, pathname, programme)
              return (
                <li key={`${to}-${search?.programme ?? ''}`}>
                  <Link
                    to={to}
                    search={search}
                    onClick={onPick}
                    aria-current={active ? 'page' : undefined}
                    className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition-colors ${
                      active ? 'bg-brand-50 text-brand-800' : 'text-ink-600 hover:bg-ink-100 hover:text-ink-900'
                    }`}
                  >
                    <Icon size={16} className={active ? 'text-brand-600' : 'text-ink-400'} />
                    <span className="min-w-0 flex-1 truncate">{label}</span>
                    {(badges[to] ?? 0) > 0 && (
                      <span className="rounded-full bg-amber-500 px-1.5 py-0.5 text-[11px] font-bold leading-none text-white">
                        {badges[to]}
                      </span>
                    )}
                  </Link>
                </li>
              )
            })}
          </ul>
        </div>
      ))}
    </div>
  )
}

/** A fixed sidebar on wide screens; a collapsible menu above the page on phones. */
function AdminNav({ groups }: { groups: NavGroup[] }) {
  const [open, setOpen] = useState(false)
  const { pathname, programme } = useLocationParts()
  // What is waiting, beside the Inbox and beside the page that deals with it,
  // so it is visible from every page.
  const inbox = useInboxItems()
  const badges: Record<string, number> = { '/hq/inbox': inbox?.length ?? 0 }
  for (const t of GROUPS.flatMap((g) => g.items)) {
    if (t.inbox && inbox) badges[t.to] = inbox.filter((i) => t.inbox!.includes(i.kind)).length
  }
  const current = groups.flatMap((g) => g.items).find((t) => isActive(t, pathname, programme))?.label ?? 'Menu'
  return (
    <>
      <nav aria-label="Admin sections" className="hidden w-56 shrink-0 lg:block">
        <div className="sticky top-24">
          <NavLinks groups={groups} badges={badges} />
        </div>
      </nav>
      <nav aria-label="Admin sections" className="mb-5 lg:hidden">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          className="flex w-full items-center justify-between rounded-xl border border-ink-900/[0.08] bg-white px-4 py-2.5 text-sm font-medium text-ink-800 shadow-e1"
        >
          <span className="inline-flex items-center gap-2">
            <Menu size={16} className="text-ink-500" /> {current}
          </span>
          <ChevronDown size={16} className={`text-ink-500 transition-transform ${open ? 'rotate-180' : ''}`} />
        </button>
        {open && (
          <div className="mt-2 rounded-2xl border border-ink-900/[0.08] bg-white p-3 shadow-e2">
            <NavLinks groups={groups} badges={badges} onPick={() => setOpen(false)} />
          </div>
        )}
      </nav>
    </>
  )
}

/**
 * A desk portal's menu: the desk's home and its pages, the person's other
 * desks, and anything else their role opens. A super admin also gets the way
 * back to the control centre.
 */
function deskGroups(desk: Desk, desks: Desk[], isAdmin: boolean, sections: StaffSection[]): NavGroup[] {
  const chief = isChief(isAdmin, sections)
  const groups: NavGroup[] = [
    {
      label: `${desk.name} desk`,
      items: [
        { to: deskHome(desk), label: 'Desk home', icon: House, exact: true, section: 'any' },
        { to: '/hq/inbox', label: 'Inbox', icon: Inbox, section: 'any' },
        ...deskItems(desk, isAdmin, sections),
      ],
    },
  ]
  const others = desks.filter((d) => d.id !== desk.id)
  if (others.length > 0) {
    groups.push({
      label: chief ? 'Other desks' : 'Your other desks',
      items: others.map((d) => ({ to: deskHome(d), label: d.name, icon: d.icon, exact: true, section: 'any' as const })),
    })
  }
  if (chief) {
    groups.unshift({ label: isAdmin ? 'Super admin' : 'Everything', items: [{ to: '/hq', label: 'Control centre', icon: LayoutGrid, exact: true, section: 'any' }] })
  } else {
    // Pages their role opens outside any desk (Programme leads, Blog…).
    const deskPages = new Set(DESKS.flatMap((d) => d.pages))
    const extra = visibleGroups(isAdmin, sections)
      .flatMap((g) => g.items)
      .filter((t) => t.section !== 'any' && !deskPages.has(t.to))
    if (extra.length > 0) groups.push({ label: 'Also', items: extra })
  }
  return groups
}

/** Whether this account also has a partner desk (a team member who is also a
 *  mentor, say), so the header can offer the way across, and a partner who
 *  isn't on the team can be sent to theirs. Null while it is being checked;
 *  quietly false if anything fails. */
function usePartnerDesk(enabled: boolean): boolean | null {
  const [has, setHas] = useState<boolean | null>(null)
  useEffect(() => {
    if (!enabled) return
    let active = true
    loadPartnerDesk().then(
      (d) => active && setHas(isPartner(d)),
      () => active && setHas(false),
    )
    return () => {
      active = false
    }
  }, [enabled])
  return has
}

/**
 * Its own shell, deliberately NOT the shared AppShell — this is a staff tool,
 * not a student surface. The bar says which desk this is (or the control
 * centre), who is signed in and with what access, because one person can
 * hold several sign-ins. A partner's desk has its own shell (../partner.tsx).
 */
function StaffShell({ children, isAdmin, desk, chief }: { children: ReactNode; isAdmin?: boolean | null; desk?: Desk; chief?: boolean }) {
  const router = useRouter()
  const { user } = useAuthUser()
  const known = isAdmin !== undefined && isAdmin !== null
  const portal = usePartnerDesk(known)

  async function handleSignOut() {
    await signOut()
    router.navigate({ to: '/hq/login' })
  }

  return (
    <div className="surface-paper min-h-screen">
      <header className={`sticky top-0 z-30 text-white ${desk ? desk.bar : 'bg-ink-900'}`}>
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          {desk ? (
            <Link to={deskHome(desk)} className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/15">
                <desk.icon size={17} />
              </span>
              <span className="truncate font-display text-lg font-semibold tracking-tight">{desk.name} desk</span>
              <span className="hidden rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-white/85 sm:inline">
                Headquarters
              </span>
            </Link>
          ) : (
            <Link to="/hq" className="flex min-w-0 items-center gap-2.5">
              <span className="font-display text-lg font-semibold tracking-tight">Headquarters</span>
              <span className="hidden rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-white/80 sm:inline">
                {isAdmin ? 'Control centre' : 'Internal team'}
              </span>
            </Link>
          )}
          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            {known && (
              <div className="hidden text-right leading-tight md:block">
                <p className="max-w-[16rem] truncate text-xs text-white/70">{user?.email}</p>
                <p className={`inline-flex items-center gap-1 text-[11px] font-semibold ${isAdmin ? 'text-gold-300' : desk ? 'text-white/85' : 'text-brand-200'}`}>
                  {isAdmin && <Crown size={11} />}
                  {isAdmin ? 'Super admin' : desk ? `${desk.name} desk` : 'Team member'}
                </p>
              </div>
            )}
            {chief && desk && (
              <Link
                to="/hq"
                className="hidden items-center gap-1.5 rounded-xl bg-white/15 px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-white/25 sm:inline-flex"
              >
                <ArrowLeftRight size={13} /> Control centre
              </Link>
            )}
            {portal && (
              <Link
                to="/hq/partner"
                className="hidden items-center gap-1.5 rounded-xl bg-white/10 px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-white/20 sm:inline-flex"
              >
                My partner desk <ExternalLink size={13} />
              </Link>
            )}
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="group flex items-center gap-2 rounded-xl bg-white px-3.5 py-2 text-sm font-medium text-ink-900 transition-colors hover:bg-ink-100"
            >
              <LogOut size={15} className="text-ink-500 transition-transform duration-300 group-hover:-translate-x-0.5" />
              Sign out
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 pb-10 pt-6 sm:px-6 sm:pt-8 lg:px-8">{children}</main>
    </div>
  )
}

/** Signed in, but not on the team: a partner is sent to their desk; anyone
 *  else is told this isn't for them. */
function NotTeam() {
  const partner = usePartnerDesk(true)
  if (partner) return <Navigate to="/hq/partner" replace />
  return (
    <StaffShell>
      {partner === null ? (
        <Skeleton className="h-40 w-full" />
      ) : (
        <EmptyState
          icon={ShieldAlert}
          title="Not available"
          description="Headquarters is for the MySkills team and the partners we work with. If the team has added you as a partner, set up your login with the email they used."
        />
      )}
    </StaffShell>
  )
}

function AdminLayout() {
  const access = useStaffAccess()
  const { isAdmin, sections } = access
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const desks = isAdmin === null || sections === null ? [] : myDesks(isAdmin, sections)
  // A desk person is always in a desk portal (the one this page belongs to,
  // else the one they last used); a super admin only on a desk's pages.
  const onDesk = deskOfPath(pathname)
  const chief = isAdmin !== null && sections !== null && isChief(isAdmin, sections)
  const desk = onDesk && desks.some((d) => d.id === onDesk.id) ? onDesk : chief ? undefined : homeDesk(desks)
  useEffect(() => {
    if (desk && onDesk?.id === desk.id) rememberDesk(desk.id)
  }, [desk, onDesk])

  if (isAdmin === null || sections === null) {
    return (
      <StaffShell>
        <Skeleton className="h-8 w-48" />
        <Skeleton className="mt-4 h-40 w-full" />
      </StaffShell>
    )
  }

  if (!isAdmin && sections.length === 0) {
    // Not on the team: a partner goes to their own desk.
    return <NotTeam />
  }

  return (
    <StaffAccessContext.Provider value={access}>
      <StaffShell isAdmin={isAdmin} desk={desk} chief={chief}>
        <div className="lg:flex lg:gap-8">
          <AdminNav groups={desk ? deskGroups(desk, desks, isAdmin, sections) : visibleGroups(isAdmin, sections)} />
          <div className="min-w-0 flex-1">
            <Outlet />
          </div>
        </div>
      </StaffShell>
    </StaffAccessContext.Provider>
  )
}
