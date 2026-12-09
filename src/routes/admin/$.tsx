import { createFileRoute, redirect } from '@tanstack/react-router'

/** /admin/<anything> forwards to the same page under /hq (see ./index.tsx). */
export const Route = createFileRoute('/admin/$')({
  beforeLoad: ({ location }) => {
    const rest = location.pathname.replace(/^\/admin/, '')
    throw redirect({ href: `/hq${rest}${location.searchStr}${location.hash ? `#${location.hash}` : ''}`, replace: true })
  },
})
