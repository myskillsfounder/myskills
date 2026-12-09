import { createFileRoute, redirect } from '@tanstack/react-router'

/**
 * The internal tool moved to /hq (Headquarters) in December 2026. Old
 * bookmarks and the links in team emails still say /admin, so forward them.
 */
export const Route = createFileRoute('/admin/')({
  beforeLoad: ({ location }) => {
    throw redirect({ href: `/hq${location.searchStr}${location.hash ? `#${location.hash}` : ''}`, replace: true })
  },
})
