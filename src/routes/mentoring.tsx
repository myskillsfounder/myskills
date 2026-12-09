import { createFileRoute, redirect } from '@tanstack/react-router'

// The mentor portal became a partner desk in Headquarters (/hq/partner). Emails
// already sent link here, so the old address forwards.
export const Route = createFileRoute('/mentoring')({
  beforeLoad: () => {
    throw redirect({ to: '/hq/partner' })
  },
})
