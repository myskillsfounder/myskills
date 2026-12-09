import { createFileRoute } from '@tanstack/react-router'
import { PageHeader } from '@/components/ui'
import { useMentorPortalOptional, usePortalAccess } from '@/components/mentoring/MentorPortalContext'
import { MentorProfilePanel } from '@/components/mentoring/MentorProfilePanel'
import { PartnerPresence } from '@/components/mentoring/PartnerPresence'
import { PartnerProfilePanel } from '@/components/mentoring/PartnerProfilePanel'

export const Route = createFileRoute('/hq/partner/profile')({
  component: ProfilePage,
})

/**
 * A partner's own page: their profile, and how they appear to students. A
 * mentor's profile is their listing, which students see; every other partner
 * fills in a profile for the MySkills team, and is shown what (if anything)
 * students see of them.
 */
function ProfilePage() {
  const mentor = useMentorPortalOptional()
  const access = usePortalAccess()

  return (
    <>
      <PageHeader
        eyebrow="Your desk"
        title="My profile"
        subtitle={
          mentor
            ? 'How students see you, and whether you’re taking new students.'
            : 'Your profile for the MySkills team, and how you show up to students.'
        }
      />
      <div className="space-y-6">
        {mentor ? (
          <MentorProfilePanel profile={mentor.profile} onSaved={() => void mentor.reload()} />
        ) : (
          access.length > 0 && <PartnerProfilePanel access={access} />
        )}
        {access.length > 0 && <PartnerPresence access={access} />}
      </div>
    </>
  )
}
