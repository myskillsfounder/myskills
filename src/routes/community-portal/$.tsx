import { createFileRoute, redirect } from '@tanstack/react-router'

/** /community-portal/<anything>: the same page on the partner desk; the old
 *  sign-in goes to Headquarters' sign-in, the old sign-up to the partner
 *  request form (keeping its ?role=). */
export const Route = createFileRoute('/community-portal/$')({
  beforeLoad: ({ location }) => {
    const rest = location.pathname.replace(/^\/community-portal/, '').replace(/\/$/, '')
    const to =
      rest === '/login' ? '/hq/login' : rest === '/signup' ? `/partner-with-us${location.searchStr}` : `/hq/partner${rest}`
    throw redirect({ href: to, replace: true })
  },
})
