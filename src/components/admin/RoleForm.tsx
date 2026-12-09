import { useState } from 'react'
import { errorMessage } from '@/lib/errors'
import { MODE_LABEL, adminSaveRole, saveRole, type RoleDraft, type RoleMode } from '@/lib/internships'
import { Button, Chip, Input, Textarea } from '@/components/ui'

const today = () => new Date().toISOString().slice(0, 10)

/**
 * Write a role, or change one. A company's goes to the team before students see
 * it; the team's own (`forTeam`, in Admin) names the company and goes live.
 */
export function RoleForm({
  initial,
  onSaved,
  onCancel,
  forTeam = false,
}: {
  initial: RoleDraft
  onSaved: () => void
  onCancel: () => void
  forTeam?: boolean
}) {
  const [d, setD] = useState<RoleDraft>(initial)
  const [skills, setSkills] = useState(initial.skills.join(', '))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const set = <K extends keyof RoleDraft>(k: K, v: RoleDraft[K]) => setD((prev) => ({ ...prev, [k]: v }))

  async function submit() {
    setBusy(true)
    setError(undefined)
    try {
      const draft = {
        ...d,
        skills: skills.split(',').map((s) => s.trim()).filter(Boolean),
        location: d.mode === 'remote' ? null : d.location,
      }
      await (forTeam ? adminSaveRole(draft) : saveRole(draft))
      onSaved()
    } catch (e) {
      setError(errorMessage(e))
      setBusy(false)
    }
  }

  return (
    <div className="card space-y-4 p-5">
      <div>
        <p className="font-display text-lg font-semibold text-ink-900">{initial.id ? 'Edit the role' : 'Post a role'}</p>
        <p className="mt-0.5 text-sm text-ink-600">
          {forTeam
            ? 'Posted by the MySkills team for the company. It goes live for students as soon as you save it.'
            : `The MySkills team reads every role before students see it${initial.id ? ', so an edit goes back for approval' : ''}.`}
        </p>
      </div>
      {forTeam && (
        <Input
          label="Company"
          value={d.company ?? ''}
          maxLength={160}
          onChange={(e) => set('company', e.target.value)}
          placeholder="The company students will see"
        />
      )}
      <Input label="Role title" value={d.title} maxLength={120} onChange={(e) => set('title', e.target.value)} placeholder="SEO & Content Intern" />
      <Textarea
        label="What the intern will do"
        rows={6}
        maxLength={3000}
        value={d.description}
        onChange={(e) => set('description', e.target.value)}
        placeholder="The work, who they report to, what they will have built by the end, and the hours per week."
      />
      <Input
        label="Skills"
        required={false}
        hint="Separate them with commas."
        value={skills}
        onChange={(e) => setSkills(e.target.value)}
        placeholder="SEO, Content Marketing, Analytics"
      />
      <div>
        <p className="text-sm font-medium text-ink-800">Where</p>
        <div className="mt-1.5 flex flex-wrap gap-2">
          {(Object.keys(MODE_LABEL) as RoleMode[]).map((m) => (
            <Chip key={m} active={d.mode === m} onClick={() => set('mode', m)}>
              {MODE_LABEL[m]}
            </Chip>
          ))}
        </div>
      </div>
      {d.mode !== 'remote' && (
        <Input label="City" value={d.location ?? ''} maxLength={80} onChange={(e) => set('location', e.target.value)} placeholder="Kochi" />
      )}
      <div className="grid gap-4 sm:grid-cols-3">
        <Input
          label="Weeks"
          type="number"
          min={1}
          max={52}
          value={d.duration_weeks}
          onChange={(e) => set('duration_weeks', Number(e.target.value))}
        />
        <Input label="Openings" type="number" min={1} max={50} value={d.openings} onChange={(e) => set('openings', Number(e.target.value))} />
        <Input
          label="Apply by"
          required={false}
          type="date"
          min={today()}
          value={d.apply_by ?? ''}
          onChange={(e) => set('apply_by', e.target.value || null)}
        />
      </div>
      <Input
        label="Stipend"
        required={false}
        hint="Leave empty if the internship is unpaid. Students see “Unpaid”."
        value={d.stipend ?? ''}
        maxLength={80}
        onChange={(e) => set('stipend', e.target.value || null)}
        placeholder="₹5,000 a month"
      />
      {error && <p className="text-sm text-red-700">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <Button disabled={busy} onClick={() => void submit()}>
          {busy ? 'Saving…' : forTeam ? (initial.id ? 'Save Changes' : 'Post the Role') : 'Send for approval'}
        </Button>
        <Button variant="secondary" disabled={busy} onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  )
}
