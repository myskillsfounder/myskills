import { useState } from 'react'
import { Eye, Globe2, Plus, Save, School } from 'lucide-react'
import { errorMessage } from '@/lib/errors'
import { slugify } from '@/lib/programmeEngine'
import {
  rupees,
  saveStudyCountry,
  saveStudyUniversity,
  setStudyRate,
  usd,
  type AdminStudyPlaces,
  type FeeRow,
  type StudyCountry,
  type StudyUniversityDraft,
} from '@/lib/studyAbroad'
import { Flag } from '@/components/studyAbroad/Cards'
import { Badge, Button, EmptyState } from '@/components/ui'

/*
 * The Study abroad desk's countries and universities
 * (docs/supabase-study-abroad-countries.sql). A university is a draft until
 * the team opens it; its courses stay hidden from students until then.
 */

function Input({ label, value, onChange, placeholder, hint, type = 'text' }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; hint?: string; type?: string }) {
  return (
    <label className="block text-sm font-medium text-ink-800">
      {label}
      <input type={type} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="field mt-1" />
      {hint && <span className="mt-1 block text-xs font-normal text-ink-500">{hint}</span>}
    </label>
  )
}

function Area({ label, value, onChange, rows = 3, hint, placeholder, mono = false }: { label: string; value: string; onChange: (v: string) => void; rows?: number; hint?: string; placeholder?: string; mono?: boolean }) {
  return (
    <label className="block text-sm font-medium text-ink-800">
      {label}
      <textarea value={value} onChange={(e) => onChange(e.target.value)} rows={rows} placeholder={placeholder} className={`field mt-1 ${mono ? 'font-mono text-xs' : ''}`} />
      {hint && <span className="mt-1 block text-xs font-normal text-ink-500">{hint}</span>}
    </label>
  )
}

function useSave(onSaved: () => void) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  async function run(fn: () => Promise<unknown>) {
    setBusy(true)
    setError(undefined)
    try {
      await fn()
      onSaved()
    } catch (e) {
      setError(errorMessage(e))
      setBusy(false)
    }
  }
  return { busy, error, run }
}

/** The rate behind every rupee figure students see. */
export function RateCard({ places, onSaved }: { places: AdminStudyPlaces; onSaved: () => void }) {
  const [rate, setRate] = useState(String(places.usd_inr))
  const { busy, error, run } = useSave(onSaved)
  const n = Number(rate)
  return (
    <section className="card mb-5 flex flex-wrap items-end gap-3 p-5">
      <div className="min-w-0 flex-1">
        <h2 className="font-display text-base font-semibold text-ink-900">Dollar rate</h2>
        <p className="text-sm text-ink-500">
          Fees are kept in US dollars; students also see about how much in rupees at this rate. Set {places.rate_date ? `on ${new Date(`${places.rate_date}T00:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}` : ''}.
        </p>
      </div>
      <label className="text-sm font-medium text-ink-800">
        USD 1 = ₹
        <input value={rate} onChange={(e) => setRate(e.target.value.replace(/[^\d.]/g, ''))} inputMode="decimal" className="field ml-1 inline-block w-24" />
      </label>
      <Button size="sm" icon={Save} disabled={busy || !(n > 0) || n === places.usd_inr} onClick={() => void run(() => setStudyRate(n))}>
        {busy ? 'Saving…' : 'Save'}
      </Button>
      {error && <p className="w-full text-sm text-red-700">{error}</p>}
    </section>
  )
}

/* ------------------------------------------------------------ countries */

const blankCountry = (): StudyCountry => ({ code: '', name: '', tagline: '', intro: '', facts: [], eligibility: '', sort: 100 })

function CountryEditor({ start, isNew, onSaved, onCancel }: { start: StudyCountry; isNew: boolean; onSaved: () => void; onCancel: () => void }) {
  const [c, setC] = useState(start)
  const [facts, setFacts] = useState(start.facts.join('\n'))
  const { busy, error, run } = useSave(onSaved)
  const put = <K extends keyof StudyCountry>(k: K, v: StudyCountry[K]) => setC((x) => ({ ...x, [k]: v }))
  return (
    <div className="card space-y-4 p-5 sm:p-6">
      <h2 className="font-display text-lg font-semibold text-ink-900">{isNew ? 'New country' : `Edit ${start.name}`}</h2>
      <div className="grid gap-3 sm:grid-cols-3">
        <Input label="Name" value={c.name} onChange={(v) => put('name', v)} placeholder="Georgia" />
        {isNew ? (
          <Input label="Country code (2 letters)" value={c.code} onChange={(v) => put('code', v.toLowerCase().replace(/[^a-z]/g, '').slice(0, 2))} placeholder="ge" hint="For the flag and the web address" />
        ) : (
          <p className="text-sm text-ink-600">
            <span className="block font-medium text-ink-800">Code</span>
            <span className="mt-2 inline-flex items-center gap-2">
              <Flag code={c.code} className="h-4 w-6" /> {c.code} · /study-abroad/country/{c.code}
            </span>
          </p>
        )}
        <Input label="Order" type="number" value={String(c.sort)} onChange={(v) => put('sort', Number(v) || 100)} hint="Lower comes first" />
      </div>
      <Input label="One line under the name" value={c.tagline ?? ''} onChange={(v) => put('tagline', v)} placeholder="Capital Tbilisi · popular for English-taught medicine" />
      <Area label="Introduction" value={c.intro ?? ''} onChange={(v) => put('intro', v)} rows={3} />
      <Area label="Good to know (one per line)" value={facts} onChange={setFacts} rows={5} placeholder={'Bachelor’s degrees take 4 years\nTaught in English'} />
      <Area label="Who can apply" value={c.eligibility ?? ''} onChange={(v) => put('eligibility', v)} rows={2} placeholder="50% in PCB in Class 12, aged 17 by 31 December, NEET for MBBS" />
      {error && <p className="text-sm text-red-700">{error}</p>}
      <div className="flex gap-2">
        <Button icon={Save} disabled={busy} onClick={() => void run(() => saveStudyCountry({ ...c, facts: facts.split('\n').map((f) => f.trim()).filter(Boolean) }))}>
          {busy ? 'Saving…' : 'Save'}
        </Button>
        <Button variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  )
}

export function CountriesTab({ places, onSaved }: { places: AdminStudyPlaces; onSaved: () => void }) {
  const [editing, setEditing] = useState<{ c: StudyCountry; isNew: boolean } | null>(null)
  if (editing)
    return (
      <CountryEditor
        start={editing.c}
        isNew={editing.isNew}
        onCancel={() => setEditing(null)}
        onSaved={() => {
          setEditing(null)
          onSaved()
        }}
      />
    )
  return (
    <>
      <div className="mb-3 flex justify-end">
        <Button size="sm" icon={Plus} onClick={() => setEditing({ c: blankCountry(), isNew: true })}>
          New country
        </Button>
      </div>
      {places.countries.length === 0 ? (
        <EmptyState icon={Globe2} title="No countries yet" description="Add a country, then its universities, then their courses." />
      ) : (
        <ul className="card divide-y divide-ink-900/[0.06] overflow-hidden">
          {places.countries.map((c) => {
            const unis = places.universities.filter((u) => u.country_code === c.code)
            return (
              <li key={c.code} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4">
                <Flag code={c.code} className="h-5 w-7" />
                <span className="min-w-0 flex-1">
                  <span className="font-semibold text-ink-900">{c.name}</span>
                  <span className="mt-0.5 block text-xs text-ink-500">
                    {unis.length} {unis.length === 1 ? 'university' : 'universities'} · {unis.reduce((n, u) => n + u.courses, 0)} courses
                    {!c.intro ? ' · no introduction yet' : ''}
                  </span>
                </span>
                <a href={`/study-abroad/country/${c.code}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-medium text-ink-600 hover:text-ink-900">
                  <Eye size={13} /> View
                </a>
                <Button size="sm" variant="secondary" onClick={() => setEditing({ c, isNew: false })}>
                  Edit
                </Button>
              </li>
            )
          })}
        </ul>
      )}
    </>
  )
}

/* ------------------------------------------------------------ universities */

const blankUniversity = (country: string): StudyUniversityDraft => ({
  id: null, slug: '', country_code: country, name: '', short_name: '', city: '', kind: null, founded: null,
  students: '', ranking: '', about: '', website: '', scholarships: '', fee_rows: [], fee_note: '', status: 'draft', sort: 100,
})

/** "Year 1 | 8000 | tuition 5,000 + hostel 800" per line, both ways. */
const feesToText = (rows: FeeRow[]) => rows.map((r) => [r.label, r.usd ?? '', r.note ?? ''].join(' | ').replace(/( \| )+$/, '')).join('\n')
const textToFees = (text: string): FeeRow[] =>
  text
    .split('\n')
    .map((line) => line.split('|').map((x) => x.trim()))
    .filter(([label]) => label)
    .map(([label, amount, note]) => ({ label, usd: amount && !Number.isNaN(Number(amount.replace(/[, ]/g, ''))) ? Number(amount.replace(/[, ]/g, '')) : null, note: note || null }))

function UniversityEditor({ start, places, onSaved, onCancel }: { start: StudyUniversityDraft; places: AdminStudyPlaces; onSaved: () => void; onCancel: () => void }) {
  const [u, setU] = useState(start)
  const [fees, setFees] = useState(feesToText(start.fee_rows))
  const [touchedSlug, setTouchedSlug] = useState(Boolean(start.id))
  const { busy, error, run } = useSave(onSaved)
  const put = <K extends keyof StudyUniversityDraft>(k: K, v: StudyUniversityDraft[K]) => setU((x) => ({ ...x, [k]: v }))
  const rows = textToFees(fees)
  const total = rows.reduce((n, r) => n + (r.usd ?? 0), 0)
  return (
    <div className="card space-y-4 p-5 sm:p-6">
      <h2 className="font-display text-lg font-semibold text-ink-900">{u.id ? `Edit ${start.name}` : 'New university'}</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <Input
          label="Name"
          value={u.name}
          onChange={(v) => {
            put('name', v)
            if (!touchedSlug) put('slug', slugify(v))
          }}
          placeholder="Tashkent State Medical University"
        />
        <label className="block text-sm font-medium text-ink-800">
          Country
          <select value={u.country_code} onChange={(e) => put('country_code', e.target.value)} className="field mt-1">
            <option value="">Choose…</option>
            {places.countries.map((c) => (
              <option key={c.code} value={c.code}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <Input label="Short name (optional)" value={u.short_name ?? ''} onChange={(v) => put('short_name', v)} placeholder="TSMU" />
        <Input
          label="Web-address name"
          value={u.slug}
          onChange={(v) => {
            setTouchedSlug(true)
            put('slug', slugify(v))
          }}
          hint="Only the team sees it"
        />
        <Input label="City" value={u.city ?? ''} onChange={(v) => put('city', v)} placeholder="Tashkent" />
        <label className="block text-sm font-medium text-ink-800">
          Public or private
          <select value={u.kind ?? ''} onChange={(e) => put('kind', (e.target.value || null) as StudyUniversityDraft['kind'])} className="field mt-1">
            <option value="">Not set</option>
            <option value="public">Public</option>
            <option value="private">Private</option>
          </select>
        </label>
        <Input label="Founded (year)" type="number" value={u.founded ? String(u.founded) : ''} onChange={(v) => put('founded', v ? Number(v) : null)} />
        <Input label="Students (optional)" value={u.students ?? ''} onChange={(v) => put('students', v)} placeholder="5,300+ students from 30+ countries" />
        <Input label="Ranking (optional)" value={u.ranking ?? ''} onChange={(v) => put('ranking', v)} placeholder="QS Europe #67" />
        <Input label="Official website" value={u.website ?? ''} onChange={(v) => put('website', v)} placeholder="www.example.edu" />
      </div>
      <Area label="About (2–3 sentences, in our own words)" value={u.about ?? ''} onChange={(v) => put('about', v)} rows={3} />
      <Area label="Scholarships (optional)" value={u.scholarships ?? ''} onChange={(v) => put('scholarships', v)} rows={2} />
      <Area
        label="Fees year by year, in US dollars"
        value={fees}
        onChange={setFees}
        rows={5}
        mono
        placeholder={'Year 1 | 8000 | tuition 5,000 + hostel 800 + mess 700\nYear 2 | 5635\nMBA, a year | 4000'}
        hint="One line each: what | dollars | what it covers (optional). Students see dollars and rupees."
      />
      {rows.length > 0 && (
        <p className="text-xs text-ink-600">
          {rows.length} {rows.length === 1 ? 'line' : 'lines'}
          {total > 0 && ` · together ${usd(total)} (about ${rupees(total * places.usd_inr)})`}. Students see each line; give each course its own whole-course total on the course.
        </p>
      )}
      <Area label="A note under the fees (optional)" value={u.fee_note ?? ''} onChange={(v) => put('fee_note', v)} rows={2} placeholder="Hostel and mess are compulsory in year 1." />
      <div className="grid gap-3 sm:grid-cols-[1fr_8rem]">
        <div className="flex flex-wrap gap-2">
          {(['draft', 'open'] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => put('status', s)}
              className={`rounded-xl border px-3 py-2 text-left text-sm ${u.status === s ? 'border-brand-500 bg-brand-50 text-brand-800' : 'border-ink-200 bg-white text-ink-700'}`}
            >
              <span className="font-semibold">{s === 'draft' ? 'Draft' : 'Open'}</span>
              <span className="block text-xs opacity-80">{s === 'draft' ? 'Hidden, with all its courses' : 'Students see it and its open courses'}</span>
            </button>
          ))}
        </div>
        <Input label="Order" type="number" value={String(u.sort)} onChange={(v) => put('sort', Number(v) || 100)} />
      </div>
      {error && <p className="text-sm text-red-700">{error}</p>}
      <div className="flex gap-2">
        <Button icon={Save} disabled={busy} onClick={() => void run(() => saveStudyUniversity({ ...u, fee_rows: rows }))}>
          {busy ? 'Saving…' : 'Save'}
        </Button>
        <Button variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  )
}

export function UniversitiesTab({ places, onSaved }: { places: AdminStudyPlaces; onSaved: () => void }) {
  const [editing, setEditing] = useState<StudyUniversityDraft | null>(null)
  if (editing)
    return (
      <UniversityEditor
        start={editing}
        places={places}
        onCancel={() => setEditing(null)}
        onSaved={() => {
          setEditing(null)
          onSaved()
        }}
      />
    )
  return (
    <>
      <RateCard places={places} onSaved={onSaved} />
      <div className="mb-3 flex justify-end">
        <Button size="sm" icon={Plus} disabled={places.countries.length === 0} onClick={() => setEditing(blankUniversity(places.countries[0]?.code ?? ''))}>
          New university
        </Button>
      </div>
      {places.universities.length === 0 ? (
        <EmptyState icon={School} title="No universities yet" description={places.countries.length === 0 ? 'Add a country first.' : 'Add the first with “New university”.'} />
      ) : (
        places.countries.map((c) => {
          const unis = places.universities.filter((u) => u.country_code === c.code)
          if (unis.length === 0) return null
          return (
            <section key={c.code} className="mb-5">
              <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-ink-700">
                <Flag code={c.code} className="h-4 w-6" /> {c.name}
              </h3>
              <ul className="card divide-y divide-ink-900/[0.06] overflow-hidden">
                {unis.map((u) => (
                  <li key={u.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4">
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-ink-900">{u.name}</span>
                        <Badge tone={u.status === 'open' ? 'success' : 'warning'}>{u.status === 'open' ? 'Open' : 'Draft'}</Badge>
                      </span>
                      <span className="mt-0.5 block text-xs text-ink-500">
                        {[u.city, u.kind === 'public' ? 'Public' : u.kind === 'private' ? 'Private' : null].filter(Boolean).join(' · ')}
                        {' · '}
                        {u.courses} {u.courses === 1 ? 'course' : 'courses'} ({u.open_courses} open){u.fee_rows.length === 0 ? ' · no fees yet' : ''}
                      </span>
                    </span>
                    <Button size="sm" variant="secondary" onClick={() => setEditing({ ...u })}>
                      Edit
                    </Button>
                  </li>
                ))}
              </ul>
            </section>
          )
        })
      )}
    </>
  )
}
