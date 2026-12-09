import { Link, useRouterState } from '@tanstack/react-router'
import { Dumbbell, House, MoonStar, Star, User } from 'lucide-react'
import { useAuthUser } from '@/lib/useAuth'
import { isPhone } from '@/lib/device'
import { useProfile } from '@/lib/useProfile'
import { useHasStarted } from '@/lib/firstRun'
import { missingDetails } from '@/components/profile/DetailsSection'

const TABS = [
  { to: '/community', label: 'Home', icon: House },
  { to: '/practice', label: 'Workbook', icon: Dumbbell },
  { to: '/study-rooms', label: 'Study rooms', icon: MoonStar },
  { to: '/feedback', label: 'Review', icon: Star },
  { to: '/profile', label: 'Profile', icon: User },
] as const

/**
 * A phone's tabs: the same first three, in the same order, as everywhere else
 * (Home, Workbook, Study rooms: Paul, 18 Nov 2026), then the student's own
 * profile, where the LaunchPad now is. Review is for a computer. Signing in
 * still lands on Study rooms (lib/device.ts).
 */
const PHONE_TABS = [
  { to: '/community', label: 'Home', icon: House },
  { to: '/practice', label: 'Workbook', icon: Dumbbell },
  { to: '/study-rooms', label: 'Study rooms', icon: MoonStar },
  { to: '/profile', label: 'Profile', icon: User },
] as const

/**
 * The bar is part of the app layout, so it shows EVERYWHERE by default and we
 * only name the exceptions. (It used to be an allow-list of sections, which
 * silently omitted every page added afterwards.)
 *
 * Hidden on: public/marketing pages, the auth + onboarding funnel, the
 * assessment player (a focused, one-shot flow where a nav bar invites
 * accidental exits), the certificate page (it's printed), and /admin (its
 * own staff-only shell, not a student surface — these tabs are all student
 * destinations).
 */
const HIDE_EXACT = new Set([
  '/',
  '/login',
  '/signup',
  '/welcome',
  '/onboarding',
  '/assessment',
  '/certificate',
  '/become-a-mentor',
  '/career-readiness-waitlist',
  '/career-readiness-assessment',
  '/aptitude-assessment',
  '/foundation-assessment',
])
// /community-portal and /mentor-portal only forward to Headquarters now; /hq has its own header.
const HIDE_PREFIX = ['/blog', '/hq', '/admin', '/hq/partner', '/mentor-portal', '/mentoring']

/** Row height in px. Labels + icon, comfortably above the 44px touch minimum. */
export const BOTTOM_NAV_H = 60

/** The space under the floating bar, in px. AppShell's bottom padding allows for both. */
const BOTTOM_NAV_GAP = 10

/**
 * How far up a page must push its own bottom-pinned controls so they don't
 * collide with this bar (bar height + its gap + the device safe area + a little).
 *
 * Usage: `style={{ bottom: BOTTOM_NAV_CLEARANCE }}` on a `fixed` element.
 */
export const BOTTOM_NAV_CLEARANCE = `calc(${BOTTOM_NAV_H + BOTTOM_NAV_GAP + 12}px + env(safe-area-inset-bottom))`

/**
 * A dot on a phone's Profile tab while details a mentor or a company would
 * look for are still missing. The same rule as the computer's sidebar card: no
 * nagging before the first aptitude assessment. Its own component so the
 * lookups behind it run only where the tab is drawn (a signed-in phone), not
 * on every page for everyone.
 */
function ProfileDot() {
  const { profile } = useProfile()
  const started = useHasStarted()
  if (!profile || started !== true || missingDetails(profile).length === 0) return null
  return (
    <>
      <span aria-hidden className="absolute right-3.5 top-0.5 h-2 w-2 rounded-full bg-amber-500 ring-2 ring-[#24211d]" />
      <span className="sr-only">(details missing)</span>
    </>
  )
}

/**
 * Mobile bottom navigation: a rounded glass bar floating above the page, icon
 * + label, with a capsule around the open tab (Paul, 1 Dec 2026: "make the
 * bottom bar floating like the reference"). Its colours are fixed, as it floats
 * over both dark and light pages. Taps beside and below it reach the page.
 *
 * Deliberately CSS-only. The previous version measured tab widths at runtime to
 * slide a pill between them, which mis-positioned on first paint and on resize;
 * here each tab owns its own indicator, so alignment is correct at any width.
 */
export function MobileBottomNav() {
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const { user } = useAuthUser()
  const phone = isPhone()

  const hidden =
    HIDE_EXACT.has(pathname) ||
    HIDE_PREFIX.some((p) => pathname.startsWith(p)) ||
    // A course-engine programme's aptitude test: a focused one-shot flow, like the others.
    /^\/programmes\/[^/]+\/aptitude$/.test(pathname) ||
    // Every tab is inside the app, so a visitor who isn't signed in gets no
    // tabs anywhere (a tablet showed them on /courses, /mentors, …).
    !user
  if (hidden) return null

  // The support request page is part of the Community, and a career module is part of Practice.
  const section = pathname === '/wellness' ? '/community' : pathname.startsWith('/career-module') ? '/practice' : pathname
  const tabs = phone ? PHONE_TABS : TABS

  return (
    <nav
      aria-label="Primary"
      className="no-print pointer-events-none fixed inset-x-0 bottom-0 z-40 px-3 lg:hidden"
      style={{ paddingBottom: `calc(${BOTTOM_NAV_GAP}px + env(safe-area-inset-bottom))` }}
    >
      <ul className="pointer-events-auto mx-auto flex max-w-md items-stretch rounded-full border border-white/15 bg-[#24211d]/90 p-1 shadow-[0_10px_30px_-6px_rgba(0,0,0,0.6)] backdrop-blur-xl">
        {tabs.map(({ to, label, icon: Icon }) => {
          const active = section === to || section.startsWith(`${to}/`)
          return (
            <li key={to} className="min-w-0 flex-1">
              <Link
                to={to}
                aria-current={active ? 'page' : undefined}
                className={`relative flex select-none flex-col items-center justify-center gap-1 rounded-full outline-none transition-[background-color,color,transform] duration-200 focus-visible:ring-2 focus-visible:ring-[#b3adf6] active:scale-95 ${
                  active ? 'bg-[#8f85ee]/25 text-[#d2cefb]' : 'text-[#d0cabf]'
                }`}
                // The bar's own height includes its border and padding (10px together).
                style={{ height: BOTTOM_NAV_H - 10, WebkitTapHighlightColor: 'transparent' }}
              >
                <span className="relative flex h-6 w-14 items-center justify-center">
                  {to === '/profile' && <ProfileDot />}
                  <Icon size={21} className={active ? 'fill-[#8f85ee]/40' : ''} />
                </span>
                <span className={`whitespace-nowrap text-[10px] leading-none tracking-tight ${active ? 'font-semibold' : 'font-medium'}`}>
                  {label}
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
