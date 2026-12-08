import { createFileRoute } from '@tanstack/react-router'
import { RequireSection } from '@/components/admin/AdminSectionGate'
import { PartnerRequestsBoard } from '@/components/admin/PartnerRequestsBoard'
import { PageHeader } from '@/components/ui'

// Partner requests (Paul, 8 Dec 2026): partners no longer sign up for the
// Community portal; they ask, and the team follows up. The address is the old
// "Partners to verify" page's, so Inbox links and bookmarks still land here.
// Needs the portal-access section, as verifying partners always has.
export const Route = createFileRoute('/admin/_layout/partner-verification')({
  component: () => (
    <RequireSection section="portal-access">
      <PartnerRequestsPage />
    </RequireSection>
  ),
})

function PartnerRequestsPage() {
  return (
    <>
      <PageHeader
        eyebrow="Home"
        title="Partner requests"
        subtitle="Mentors, counsellors, career guides, companies and institutions who asked to partner with MySkills. Call or email them, then record where it stands."
      />
      <PartnerRequestsBoard />
    </>
  )
}
