import { createFileRoute, redirect } from '@tanstack/react-router'

/**
 * The Community portal was retired in December 2026: partners now sign in to
 * their own desk in Headquarters (/hq/partner). Emails already sent and old
 * bookmarks still say /community-portal, so forward them (see ./$.tsx).
 */
export const Route = createFileRoute('/community-portal/')({
  beforeLoad: () => {
    throw redirect({ href: '/hq/partner', replace: true })
  },
})
