import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import { errorMessage } from '@/lib/errors'
import {
  institutionDraftOf,
  institutionProblem,
  removeInstitution,
  saveInstitution,
  type InstitutionDraft,
  type InstitutionPartner,
  type InstitutionPartnerCourse,
} from '@/lib/institutionPartners'
import { Button, Input, Textarea } from '@/components/ui'

/**
 * The team lists a training institute directly, or edits one already listed
 * (Paul, 9 Dec 2026). Students see it under Institutions; "Checked by our
 * team" shows it as verified.
 */
export function InstitutionForm({
  partner,
  courses,
  onSaved,
  onCancel,
}: {
  partner?: InstitutionPartner
  courses?: InstitutionPartnerCourse[]
  onSaved: () => void
  onCancel: () => void
}) {
  const [d, setD] = useState<InstitutionDraft>(() => institutionDraftOf(partner, courses))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [confirming, setConfirming] = useState(false)
  const set = (k: keyof InstitutionDraft) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setError('')
    setD((x) => ({ ...x, [k]: e.target.value }))
  }

  async function save(e: React.FormEvent) {
    e.preventDefault()
    const problem = institutionProblem(d)
    if (problem) return setError(problem)
    setBusy(true)
    setError('')
    try {
      await saveInstitution(partner?.id ?? null, d)
      onSaved()
    } catch (err) {
      setError(errorMessage(err))
      setBusy(false)
    }
  }

  async function remove() {
    if (!partner) return
    setBusy(true)
    try {
      await removeInstitution(partner.id)
      onSaved()
    } catch (err) {
      setError(errorMessage(err))
      setBusy(false)
    }
  }

  return (
    <form onSubmit={(e) => void save(e)} className="card space-y-4 p-5 sm:p-6">
      <h2 className="font-display text-xl font-semibold text-ink-900">{partner ? `Edit ${partner.legal_name}` : 'Add an Institute'}</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Institute name" value={d.legal_name} onChange={set('legal_name')} maxLength={140} />
        <Input label="City" value={d.city} onChange={set('city')} maxLength={80} placeholder="Kochi" />
        <Input label="Years in education" required={false} inputMode="numeric" value={d.years_in_education} onChange={set('years_in_education')} maxLength={3} />
        <Input label="Google rating" required={false} inputMode="decimal" value={d.google_rating} onChange={set('google_rating')} maxLength={3} placeholder="4.8" />
      </div>
      <Textarea
        label="Courses"
        rows={4}
        value={d.courses}
        onChange={set('courses')}
        hint="One per line, with the duration after a comma if you know it: Digital Marketing, 3 months. Up to 15."
      />
      <div className="grid gap-4 sm:grid-cols-3">
        <Input label="Website" required={false} value={d.website_url} onChange={set('website_url')} placeholder="https://" />
        <Input label="Google profile" required={false} value={d.google_profile_url} onChange={set('google_profile_url')} placeholder="https://" />
        <Input label="Logo link" required={false} value={d.logo_url} onChange={set('logo_url')} placeholder="https://" />
      </div>
      <label className="flex items-start gap-2 text-sm text-ink-800">
        <input type="checkbox" checked={d.verified} onChange={(e) => setD((x) => ({ ...x, verified: e.target.checked }))} className="mt-0.5 h-4 w-4" />
        <span>
          Checked by our team
          <span className="block text-xs text-ink-500">Students see it as verified. Untick for an institute we list but haven’t visited or spoken to.</span>
        </span>
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" size="sm" disabled={busy}>
          {busy ? 'Saving…' : partner ? 'Save Changes' : 'Add the Institute'}
        </Button>
        <Button size="sm" variant="ghost" disabled={busy} onClick={onCancel}>
          Cancel
        </Button>
        {partner && !confirming && (
          <Button size="sm" variant="ghost" icon={Trash2} disabled={busy} onClick={() => setConfirming(true)} className="ml-auto">
            Remove from the site
          </Button>
        )}
        {error && <span className="w-full text-sm text-red-600">{error}</span>}
      </div>
      {confirming && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-900">
          Remove {partner?.legal_name}? Students’ ratings of it go too; its leads are kept.
          <Button size="sm" variant="danger" disabled={busy} onClick={() => void remove()}>
            Yes, Remove
          </Button>
          <Button size="sm" variant="ghost" disabled={busy} onClick={() => setConfirming(false)}>
            Keep
          </Button>
        </div>
      )}
    </form>
  )
}
