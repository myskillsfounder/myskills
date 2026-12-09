import { createFileRoute } from '@tanstack/react-router'
import { RequireSection } from '@/components/admin/AdminSectionGate'
import { PartnerRequestsBoard } from '@/components/admin/PartnerRequestsBoard'
import { PageHeader } from '@/components/ui'
import { PARTNER_SECTIONS } from '@/lib/adminNav'

// Partner requests (Paul, 8 Dec 2026): partners don't sign up; they ask, and
// the team follows up. Since 9 Dec each request goes to its desk
// (docs/supabase-partner-desks.sql): a desk person sees their desk's, and
// 'portal-access' sees every desk's.
export const Route = createFileRoute('/hq/_layout/partner-verification')({
  component: () => (
    <RequireSection section={PARTNER_SECTIONS}>
      <PartnerRequestsPage />
    </RequireSection>
  ),
})

function PartnerRequestsPage() {
  return (
    <>
      <PageHeader
        eyebrow="Partners"
        title="Partner requests"
        subtitle="Colleges, education consultants, companies, mentors, institutes, counsellors and career guides who asked to partner with MySkills. Each goes to its desk: call or email them, then record where it stands."
      />
      <PartnerRequestsBoard />
    </>
  )
}
