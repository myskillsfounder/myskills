import { createFileRoute } from '@tanstack/react-router'
import { Lock } from 'lucide-react'
import { RESOURCE_LABEL, isGrantedResource } from '@/lib/communityPortal'
import { usePortalAccess } from '@/components/mentoring/MentorPortalContext'
import { ResourcePanel } from '@/components/mentoring/ResourcePanel'
import { InternshipsWorkspace } from '@/components/mentoring/InternshipsWorkspace'
import { EmptyState, PageHeader } from '@/components/ui'

// /hq/partner/wellness, /guidance, /internships, /institutions: one section of
// a partner's desk. The server decides what an account may read; this only
// avoids showing a page that would come back empty-handed.
export const Route = createFileRoute('/hq/partner/$resource')({
  component: ResourcePage,
})

function ResourcePage() {
  const { resource } = Route.useParams()
  const mine = usePortalAccess().find((a) => a.resource === resource)

  if (!isGrantedResource(resource) || !mine) {
    return (
      <EmptyState
        icon={Lock}
        title="This isn’t part of your desk"
        description="If you should have it, ask the MySkills team to add it to your login."
      />
    )
  }

  return (
    <>
      <PageHeader eyebrow={mine.organisation ?? 'Your desk'} title={RESOURCE_LABEL[resource]} />
      {/* A company's own interns, roles and the students the team shortlisted. */}
      {resource === 'internships' ? (
        <InternshipsWorkspace organisation={mine.organisation} />
      ) : (
        <ResourcePanel key={resource} resource={resource} organisation={mine.organisation} seesAll={false} />
      )}
    </>
  )
}
