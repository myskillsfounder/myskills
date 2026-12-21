import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { guestPath } from '@/lib/guestLinks'
import { ArrowRight, Bot, ChevronLeft, ChevronRight, GraduationCap, HeartPulse, Landmark, Plane, Sparkles, Stethoscope, type LucideIcon } from 'lucide-react'
import { fetchStudyGlimpse, usdWithRupees, type StudyGlimpse } from '@/lib/studyAbroad'
import { programmePhoto } from '@/components/studyAbroad/Photos'

/*
 * The first thing on Home after the welcome (Paul, 17 Dec 2026: "lets make this
 * a card, Top programmes in AI, Study nursing in Albania, Medicine in Georgia.
 * Lets make this cards sliding", and Study in India and abroad as separate
 * cards): one card at a time, swiped or moved on with
 * the arrows and dots, and turning on its own every few seconds unless the
 * student is pointing at it, using it, or has asked for less motion. Fees come
 * from the Study abroad summary (docs/supabase-study-abroad-glimpse.sql).
 */

interface Slide {
  id: string
  kicker: string
  kickerIcon: LucideIcon
  title: string
  body: string
  chips: string[]
  /** Where the fee or the main fact goes, when there is one. */
  fact?: string | null
  actions: { to: string; label: string; icon: LucideIcon }[]
  /** A gradient, and a photo on the right on wider screens. */
  tint: string
  photo?: string | null
  /** Where to centre the photo, so the face stays in view. */
  photoPos?: string
  /** A lighter shade over the photo, when what is in it must stay readable (the AI logos). */
  softFade?: boolean
  watermark: LucideIcon
}

/*
 * Real photographs of Indian students, so every card has a person in it
 * (Paul, 17 Dec 2026: make every card like the nursing one). All are free
 * under the Unsplash License, made once and kept in public/home.
 */
const PHOTO = {
  // A smiling Indian student with a backpack (unsplash.com/photos/v2XLE7yp8Xo) cut out on the
  // lawn of an Indian university campus (photo-1680084521631), with the tricolour on its flagpole;
  // made once and kept in public/home (Paul, 21 Dec 2026).
  india: '/home/study-india.webp',
  // An Indian student in a blazer (unsplash.com/photos/mKUmiAzBK54, by Vishwanath
  // Negi) cut out and standing on the square in front of a classic university
  // building (unsplash.com/photos/e9dSmzb1C-A), with the five partner countries'
  // flags flying on poles; made once and kept in public/home (Paul, 21 Dec 2026).
  abroad: '/home/study-abroad-flags.webp',
  // A student at a laptop under a brain lit half green, half orange, with the
  // ChatGPT and Claude logos and "AI" (Paul, 21 Dec 2026, from his reference): the
  // scene made with ElevenLabs, the logos from Simple Icons put on it, kept in public/home.
  // The programmes really do teach with both tools.
  ai: '/home/ai-programmes-slide.webp', // cropped to the two logos for the card
  // A smiling medical student in a white coat and green scrubs (unsplash.com/photos/1KK4zX7g5XE)
  // cut out in front of Tbilisi at sunset (unsplash.com/photos/MygHWN_f1Ds), with Georgia's flag
  // on a pole; made once and kept in public/home (Paul, 21 Dec 2026).
  georgia: '/home/medicine-georgia.webp',
}

function useGlimpse() {
  const [data, setData] = useState<StudyGlimpse | null>(null)
  useEffect(() => {
    let live = true
    fetchStudyGlimpse().then((d) => live && setData(d))
    return () => {
      live = false
    }
  }, [])
  return data
}

function slides(data: StudyGlimpse | null): Slide[] {
  const rate = data?.usd_inr ?? null
  const rows = data?.programmes ?? []
  const nursing = rows.find((p) => p.country_code === 'al' && p.category === 'nursing')
  const georgiaMed = rows.filter((p) => p.country_code === 'ge' && p.category === 'medicine')
  const medFees = georgiaMed.map((p) => p.fee_usd_year).filter((n): n is number => n != null)
  const medFrom = medFees.length > 0 ? Math.min(...medFees) : null
  const names = data?.countries.map((c) => c.name) ?? []
  const places = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0] ?? 'countries around the world'
  return [
    {
      id: 'india',
      kicker: 'Top colleges for you',
      kickerIcon: Landmark,
      title: 'Study in India',
      body: 'Colleges and universities across India that our team has checked, with the fees, entrance exams and dates in one place. Apply here, and we help you with every step until you have a seat.',
      chips: ['Fees in one place', 'Entrance exams', 'Dates and deadlines', 'Help until you have a seat'],
      actions: [{ to: '/study-in-india', label: 'Explore colleges', icon: Landmark }],
      tint: 'from-[#5a2a0b] via-[#9a3412] to-[#0f5c3a]',
      photo: PHOTO.india,
      photoPos: 'center top',
      softFade: true,
      watermark: Landmark,
    },
    {
      id: 'abroad',
      kicker: 'Top programmes for you',
      kickerIcon: Plane,
      title: 'Study Abroad',
      body: `Partner universities in ${places}, with fees in dollars and rupees from the universities’ own websites, and a guide from application to arrival.`,
      chips: ['Medicine (MBBS)', 'Nursing', 'Cyber security', 'Computer science & AI', 'Dentistry', 'Business & MBA'],
      fact: rows.length > 0 ? `${rows.length} courses in ${data?.countries.length ?? 0} countries` : null,
      actions: [{ to: '/study-abroad', label: 'Explore the world', icon: Plane }],
      tint: 'from-violet-600 via-indigo-700 to-[#0b2a4a]',
      photo: PHOTO.abroad,
      photoPos: 'center 30%',
      watermark: GraduationCap,
    },
    {
      id: 'ai',
      kicker: 'Top skill programmes in AI',
      kickerIcon: Bot,
      title: 'Learn AI with ChatGPT and Claude',
      body: 'Learn to use ChatGPT, Claude and AI agents for real work: build agents, analyse data with AI as your partner, and grow a business with AI at its core. Each programme ends with a real project and a certificate.',
      chips: ['Agentic AI', 'AI-Powered Data Analytics', 'AI-Powered Entrepreneurship', 'Digital Marketing with AI'],
      actions: [
        { to: '/agentic-ai', label: 'Agentic AI', icon: Bot },
        { to: '/practice', label: 'All skill programmes', icon: Sparkles },
      ],
      tint: 'from-[#064e2b] via-[#0b1220] to-[#7c2d12]',
      photo: PHOTO.ai,
      photoPos: 'center center',
      softFade: true,
      watermark: Bot,
    },
    {
      id: 'nursing-albania',
      kicker: 'Trending · Study abroad',
      kickerIcon: HeartPulse,
      title: 'Study Nursing in Albania',
      body: 'A Bachelor’s in Nursing at Our Lady of Good Counsel University in Tirana, taught in Italian, with a joint degree from the University of Rome Tor Vergata: a way to work as a nurse in Italy and the EU.',
      chips: ['Taught in Italian', 'Joint degree with Tor Vergata', 'Clinical training in hospitals'],
      fact: nursing?.fee_usd_year != null ? `${usdWithRupees(nursing.fee_usd_year, rate)} a year` : null,
      actions: [{ to: '/study-abroad/nursing-albania', label: 'See the programme', icon: HeartPulse }],
      tint: 'from-[#8a1f4c] via-[#4a1030] to-[#1a0a1f]',
      photo: programmePhoto({ field: 'Nursing', title: 'Nursing' }, 900),
      watermark: HeartPulse,
    },
    {
      id: 'medicine-georgia',
      kicker: 'Trending · Study abroad',
      kickerIcon: Stethoscope,
      title: 'Medicine in Georgia',
      body: 'Become a doctor with an English-taught MD in Tbilisi and Batumi, on the edge of Europe: six years, with clinical training, at universities whose fees we take from their own websites.',
      chips: [georgiaMed.length > 0 ? `${georgiaMed.length} medicine courses` : 'English-taught MD', '6 years', 'NEET to practise in India'],
      fact: medFrom != null ? `From ${usdWithRupees(medFrom, rate)} a year` : null,
      actions: [{ to: '/study-abroad/country/ge', label: 'Explore Georgia', icon: Stethoscope }],
      tint: 'from-[#0f4c5c] via-[#0b2a4a] to-[#06142e]',
      photo: PHOTO.georgia,
      photoPos: 'center 30%',
      softFade: true,
      watermark: Stethoscope,
    },
  ]
}

/** guest: a visitor on the website's home, whose links go to the public pages (lib/guestLinks.ts). */
export function HomeSlides({ guest = false }: { guest?: boolean }) {
  const data = useGlimpse()
  const list = slides(data)
  const track = useRef<HTMLDivElement>(null)
  const [at, setAt] = useState(0)
  const [paused, setPaused] = useState(false)

  const go = (i: number) => {
    const el = track.current
    if (!el) return
    const n = (i + list.length) % list.length
    el.scrollTo({ left: n * el.clientWidth, behavior: 'smooth' })
  }

  // Turn on its own, unless paused or the student prefers less motion.
  useEffect(() => {
    if (paused || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const t = window.setInterval(() => go(at + 1), 7000)
    return () => window.clearInterval(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at, paused, list.length])

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Featured programmes"
      className="relative"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
    >
      <div
        ref={track}
        onScroll={(e) => {
          const el = e.currentTarget
          setAt(Math.round(el.scrollLeft / Math.max(1, el.clientWidth)))
        }}
        className="flex snap-x snap-mandatory overflow-x-auto scroll-smooth rounded-3xl [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {list.map((s, i) => (
          <SlideCard key={s.id} s={s} label={`${i + 1} of ${list.length}`} guest={guest} />
        ))}
      </div>

      <button
        type="button"
        onClick={() => go(at - 1)}
        aria-label="Previous card"
        className="absolute left-3 top-1/2 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-black/30 text-white ring-1 ring-white/25 backdrop-blur transition-colors hover:bg-black/50 sm:flex"
      >
        <ChevronLeft size={18} />
      </button>
      <button
        type="button"
        onClick={() => go(at + 1)}
        aria-label="Next card"
        className="absolute right-3 top-1/2 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-black/30 text-white ring-1 ring-white/25 backdrop-blur transition-colors hover:bg-black/50 sm:flex"
      >
        <ChevronRight size={18} />
      </button>

      <div className="mt-3 flex justify-center gap-2">
        {list.map((s, i) => (
          <button
            key={s.id}
            type="button"
            onClick={() => go(i)}
            aria-label={`Show ${s.title}`}
            aria-current={i === at}
            className={`h-2 rounded-full transition-all ${i === at ? 'w-6 bg-brand-500' : 'w-2 bg-ink-300 hover:bg-ink-400'}`}
          />
        ))}
      </div>
    </section>
  )
}

function SlideCard({ s, label, guest }: { s: Slide; label: string; guest: boolean }) {
  const Watermark = s.watermark
  return (
    <div
      role="group"
      aria-roledescription="slide"
      aria-label={label}
      className={`relative flex w-full shrink-0 snap-start overflow-hidden bg-gradient-to-br text-white ${s.tint}`}
    >
      {s.photo && (
        <div className="pointer-events-none absolute inset-y-0 right-0 hidden w-[38%] lg:block">
          <img src={s.photo} alt="" loading="lazy" className="h-full w-full object-cover" style={{ objectPosition: s.photoPos ?? 'center 25%' }} />
          <span className={`absolute inset-0 bg-gradient-to-r ${s.softFade ? 'from-black/30 via-transparent' : 'from-black/70 via-black/20'} to-transparent`} />
        </div>
      )}
      {!s.photo && <Watermark aria-hidden size={200} strokeWidth={1.1} className="pointer-events-none absolute -bottom-12 -right-6 text-white/[0.12]" />}
      <div className={`relative flex min-h-[17rem] w-full flex-col justify-center p-6 sm:p-8 sm:px-16 ${s.photo ? 'lg:max-w-[64%]' : ''}`}>
        <p className="inline-flex items-center gap-1.5 self-start rounded-full bg-white/15 px-3 py-1 text-xs font-semibold ring-1 ring-white/20">
          <s.kickerIcon size={13} /> {s.kicker}
        </p>
        <h2 className="mt-3 font-display text-2xl font-semibold leading-tight sm:text-3xl">{s.title}</h2>
        <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-white/90">{s.body}</p>
        <Chips items={s.chips} />
        <div className="mt-5 flex flex-wrap items-center gap-3">
          {s.actions.map((a, i) => (
            <Link
              key={a.to}
              to={guest ? guestPath(a.to) : a.to}
              className={`press inline-flex h-11 items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold transition-transform hover:-translate-y-0.5 ${
                i === 0 ? 'bg-white text-[#14112b] shadow-e2' : 'bg-white/15 text-white ring-1 ring-white/30 hover:bg-white/25'
              }`}
            >
              <a.icon size={16} /> {a.label} <ArrowRight size={15} />
            </Link>
          ))}
          {s.fact && <span className="text-sm font-semibold text-white/90">{s.fact}</span>}
        </div>
      </div>
    </div>
  )
}

function Chips({ items }: { items: string[] }): ReactNode {
  return (
    <ul className="mt-4 flex flex-wrap gap-2">
      {items.map((t) => (
        <li key={t} className="rounded-full bg-white/15 px-3 py-1 text-xs font-medium ring-1 ring-white/20">
          {t}
        </li>
      ))}
    </ul>
  )
}
