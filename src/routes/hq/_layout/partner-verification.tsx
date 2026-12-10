import { createFileRoute } from '@tanstack/react-router'
import { RequireSection } from '@/components/admin/AdminSectionGate'
import { PartnerRequestsBoard } from '@/components/admin/PartnerRequestsBoard'
import { PageHeader } from '@/components/ui'
import { PARTNER_SECTIONS } from '@/lib/adminNav'

// Partner requests (Paul, 8 Dec 2026): partners don't sign up; they ask, and
// MySkills follows up. Since 10 Dec they are the super admin's alone, not a
// desk's: no partner is added without onboarding. Each still carries the desk
// it would belong to.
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
        subtitle="Colleges, education consultants, companies, mentors, institutes, counsellors and career guides who asked to partner with MySkills. Call or email them, then record where it stands. No partner is added without onboarding."
      />
      <PartnerRequestsBoard />
    </>
  )
}
