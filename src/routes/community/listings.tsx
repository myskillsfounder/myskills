import { useEffect, useMemo, useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { BadgeCheck, Building2, CheckCircle2, ChevronDown, ExternalLink, Globe2, MapPin, Package, Search, Send } from 'lucide-react'
import { requireOnboarded } from '@/lib/guards'
import { errorMessage } from '@/lib/errors'
import { fetchMyProfile } from '@/lib/profile'
import { fetchListings, fetchMyEnquiries, KIND_LABEL, sendEnquiry, type Listing, type ListingKind } from '@/lib/agents'
import { AppShell } from '@/components/app/AppShell'
import { CommunityHero, HowItWorks } from '@/components/community/CommunityHero'
import { Alert, Button, Chip, EmptyState, Input, Skeleton, Textarea } from '@/components/ui'

/**
 * Institutions and products from MySkills' partner agents (Paul, 9 Dec 2026):
 * colleges and universities in India and abroad, and products such as test
 * prep and software. Students see them as MySkills offers, never the agent;
 * Enquire sends the team a request to follow up (docs/supabase-agent-partners.sql).
 */
export const Route = createFileRoute('/community/listings')({
  beforeLoad: requireOnboarded,
  component: ListingsPage,
})

type Filter = 'all' | ListingKind

function Enquire({ listing, phone, onSent }: { listing: Listing; phone: string; onSent: () => void }) {
  const [tel, setTel] = useState(phone)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => setTel((t) => t || phone), [phone])

  async function send(e: React.FormEvent) {
    e.preventDefault()
    if (tel.replace(/\D/g, '').length < 7) return setError('Enter a phone number, so the team can call you.')
    setBusy(true)
    setError('')
    try {
      await sendEnquiry(listing.id, tel, message)
      onSent()
    } catch (err) {
      setError(errorMessage(err))
      setBusy(false)
    }
  }

  return (
    <form onSubmit={(e) => void send(e)} className="mt-4 space-y-3 rounded-2xl bg-ink-50 p-4">
      <p className="text-sm font-semibold text-ink-900">Ask the MySkills team about {listing.title}</p>
      <Input label="Your phone number" type="tel" value={tel} onChange={(e) => setTel(e.target.value)} maxLength={32} autoComplete="tel" />
      <Textarea
        label="What would you like to know?"
        required={false}
        rows={2}
        maxLength={1000}
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        placeholder={listing.kind === 'institution' ? 'Courses, fees, the next intake…' : 'Price, what’s included…'}
      />
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" size="sm" icon={Send} disabled={busy}>
          {busy ? 'Sending…' : 'Send Enquiry'}
        </Button>
        {error && <span className="text-sm text-red-600">{error}</span>}
      </div>
    </form>
  )
}

function ListingCard({ l, asked, phone, onSent }: { l: Listing; asked: boolean; phone: string; onSent: () => void }) {
  const [open, setOpen] = useState(false)
  const [enquiring, setEnquiring] = useState(false)
  const Icon = l.kind === 'institution' ? Building2 : Package
  return (
    <article className="card flex flex-col overflow-hidden">
      {l.image_url ? (
        <img src={l.image_url} alt="" loading="lazy" className="h-36 w-full object-cover" />
      ) : (
        <div className={`flex h-24 items-center justify-center bg-gradient-to-br ${l.kind === 'institution' ? 'from-sky-500 to-blue-700' : 'from-amber-400 to-orange-600'}`}>
          <Icon size={30} className="text-white/90" />
        </div>
      )}
      <div className="flex flex-1 flex-col p-5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-brand-700">
          {l.category ?? KIND_LABEL[l.kind].one}
        </p>
        <h3 className="mt-1 font-display text-lg font-semibold leading-snug text-ink-900">{l.title}</h3>
        {(l.provider || l.location) && (
          <p className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-sm text-ink-600">
            {l.provider && <span>{l.provider}</span>}
            {l.location && (
              <span className="inline-flex items-center gap-1">
                <MapPin size={13} /> {l.location}
              </span>
            )}
          </p>
        )}
        <p className="mt-2 text-sm leading-relaxed text-ink-700">{l.summary}</p>
        {l.price && <p className="mt-2 text-sm font-semibold text-ink-900">{l.price}</p>}

        {(l.details || l.highlights.length > 0 || l.link) && (
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            className="mt-3 inline-flex items-center gap-1 self-start text-sm font-semibold text-brand-700"
          >
            {open ? 'Less' : 'More details'} <ChevronDown size={15} className={open ? 'rotate-180' : ''} />
          </button>
        )}
        {open && (
          <div className="mt-2 space-y-2">
            {l.highlights.length > 0 && (
              <ul className="space-y-1">
                {l.highlights.map((h) => (
                  <li key={h} className="flex items-start gap-2 text-sm text-ink-700">
                    <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-emerald-600" /> {h}
                  </li>
                ))}
              </ul>
            )}
            {l.details && <p className="whitespace-pre-line text-sm leading-relaxed text-ink-700">{l.details}</p>}
            {l.link && (
              <a href={l.link} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm font-semibold text-brand-700 hover:underline">
                Website <ExternalLink size={13} />
              </a>
            )}
          </div>
        )}

        <div className="mt-auto pt-4">
          {asked ? (
            <p className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-700">
              <CheckCircle2 size={15} /> Enquiry sent. The team will call you.
            </p>
          ) : enquiring ? (
            <Enquire
              listing={l}
              phone={phone}
              onSent={() => {
                setEnquiring(false)
                onSent()
              }}
            />
          ) : (
            <Button size="sm" icon={Send} onClick={() => setEnquiring(true)}>
              Enquire
            </Button>
          )}
        </div>
      </div>
    </article>
  )
}

function ListingsPage() {
  const [listings, setListings] = useState<Listing[]>()
  const [asked, setAsked] = useState<Set<string>>(new Set())
  const [phone, setPhone] = useState('')
  const [error, setError] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [query, setQuery] = useState('')

  useEffect(() => {
    fetchListings().then(setListings, (e) => {
      setError(errorMessage(e))
      setListings([])
    })
    void fetchMyEnquiries().then(setAsked)
    fetchMyProfile().then((p) => setPhone(p.phone ?? ''), () => {})
  }, [])

  const count = (k: ListingKind) => listings?.filter((l) => l.kind === k).length ?? 0
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (listings ?? []).filter(
      (l) =>
        (filter === 'all' || l.kind === filter) &&
        (!q || [l.title, l.provider, l.category, l.location, l.summary].some((x) => x?.toLowerCase().includes(q))),
    )
  }, [listings, filter, query])

  return (
    <AppShell wide>
      <div className="mb-6 space-y-6">
        <CommunityHero
          tone="institutions"
          icon={Globe2}
          eyebrow="Institutions & products"
          title="Your next step,"
          accent="checked for you."
          body="Colleges and universities in India and abroad, and products that help you learn, from partners the MySkills team works with. Ask about anything here and the team calls you back."
          points={[
            { icon: Building2, label: 'Colleges & universities' },
            { icon: Package, label: 'Learning products' },
            { icon: BadgeCheck, label: 'The MySkills team helps you choose' },
          ]}
        />
        <HowItWorks
          tone="institutions"
          steps={[
            { title: 'Find what fits', body: 'Browse institutions and products, and open the details.' },
            { title: 'Send an enquiry', body: 'Tell us what you want to know, with your phone number.' },
            { title: 'We call you', body: 'The MySkills team answers your questions and helps you decide.' },
          ]}
        />
      </div>

      {error && (
        <div className="mb-5">
          <Alert tone="danger" title="Couldn’t load the listings">
            <p>{error}</p>
          </Alert>
        </div>
      )}

      <div className="mb-5 flex flex-wrap items-center gap-2">
        <Chip active={filter === 'all'} onClick={() => setFilter('all')}>
          All · {listings?.length ?? 0}
        </Chip>
        <Chip active={filter === 'institution'} icon={Building2} onClick={() => setFilter('institution')}>
          Institutions · {count('institution')}
        </Chip>
        <Chip active={filter === 'product'} icon={Package} onClick={() => setFilter('product')}>
          Products · {count('product')}
        </Chip>
        <label className="relative ml-auto w-full sm:w-64">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name, place or type"
            aria-label="Search institutions and products"
            className="field" style={{ paddingLeft: '2.25rem' }}
          />
        </label>
      </div>

      {listings === undefined ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <Skeleton className="h-72 w-full" />
          <Skeleton className="h-72 w-full" />
          <Skeleton className="h-72 w-full" />
        </div>
      ) : shown.length === 0 ? (
        <EmptyState
          icon={Globe2}
          title={listings.length === 0 ? 'Coming soon' : 'Nothing matches that'}
          description={
            listings.length === 0
              ? 'The MySkills team is adding institutions and products from our partners now.'
              : 'Try another word, or show everything.'
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {shown.map((l) => (
            <ListingCard key={l.id} l={l} asked={asked.has(l.id)} phone={phone} onSent={() => setAsked((s) => new Set(s).add(l.id))} />
          ))}
        </div>
      )}
    </AppShell>
  )
}
