import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { motion, useMotionValueEvent, useReducedMotion, useScroll, useTransform } from 'framer-motion'
import { ArrowRight, Briefcase, Compass, GraduationCap, Landmark, Plane, Sparkles, type LucideIcon } from 'lucide-react'
import { fetchStudyGlimpse, type StudyGlimpse } from '@/lib/studyAbroad'
import { Flag } from '@/components/studyAbroad/Cards'

/*
 * The marketplace street (Paul, 21 Dec 2026: "a cool animated website with a
 * student getting to scroll through the marketplace, a different experience";
 * bright daytime, a real student, and "Let's plan your career"). A prototype at
 * /explore, linked from nowhere yet.
 *
 * Scrolling down walks a real student (a cut-out photo, public/home/street-student.webp,
 * unsplash.com/photos/RzDIxdZMg4g by Shantanu Kumar) along a street of stalls, one for
 * each part of the marketplace. She stops at each stall, it opens, then she walks on.
 * The stalls are ordinary page content, so they read without the animation, and anyone
 * who has asked for less motion gets them as a plain list.
 */

interface Stall {
  id: string
  name: string
  icon: LucideIcon
  /** The awning and sign colours. */
  awning: string
  sign: string
  line: string
  body: string
  photo: string
  free?: boolean
  cta: { to: string; label: string }
  extra?: (g: StudyGlimpse | null) => ReactNode
}

const STALLS: Stall[] = [
  {
    id: 'clarity',
    name: 'Get clarity',
    icon: Compass,
    awning: '#f59e0b',
    sign: '#b45309',
    line: 'Not sure what to study? Get more clarity about your future.',
    body: 'Take a free aptitude test, then talk privately to a counsellor or career guide about what suits you.',
    photo: '/home/wellness.webp',
    free: true,
    cta: { to: '/signup', label: 'Start for free' },
  },
  {
    id: 'india',
    name: 'Colleges in India',
    icon: Landmark,
    awning: '#ea580c',
    sign: '#9a3412',
    line: 'Top colleges and programmes in India for you.',
    body: 'Fees, entrance exams and dates in one place, and our team helps you with every step until you have a seat.',
    photo: '/home/street-india.webp',
    cta: { to: '/login?next=/study-in-india', label: 'Explore colleges' },
  },
  {
    id: 'abroad',
    name: 'Universities abroad',
    icon: Plane,
    awning: '#7c3aed',
    sign: '#5b21b6',
    line: 'Study abroad at partner universities.',
    body: 'Medicine, nursing, cyber security and more, with fees in dollars and rupees from the universities’ own websites.',
    photo: '/home/study-abroad-flags.webp',
    cta: { to: '/study-abroad', label: 'Explore the world' },
    extra: (g) =>
      g && g.programmes.length > 0 ? (
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm font-semibold text-[#1e1b4b]">
          <span className="flex -space-x-1">
            {g.countries.map((c) => (
              <Flag key={c.code} code={c.code} className="h-4 w-6 ring-2 ring-white" />
            ))}
          </span>
          {g.programmes.length} courses in {g.countries.length} countries
        </div>
      ) : null,
  },
  {
    id: 'skills',
    name: 'Free skill programmes',
    icon: Sparkles,
    awning: '#16a34a',
    sign: '#166534',
    line: 'Learn the skills the AI era asks for.',
    body: 'Agentic AI, AI-Powered Data Analytics, AI-Powered Entrepreneurship and Digital Marketing, using ChatGPT and Claude, each with a real project and a certificate.',
    photo: '/home/ai-programmes.webp',
    free: true,
    cta: { to: '/agentic-ai', label: 'Find top demanded skills' },
  },
  {
    id: 'mentors',
    name: 'Mentors',
    icon: GraduationCap,
    awning: '#2563eb',
    sign: '#1e40af',
    line: 'Plan your career with someone who has done it.',
    body: 'Learn one to one from mentors, led by Paul Thomas, Top Career Coach and Education Consultant.',
    photo: '/home/paul-mentor.webp',
    cta: { to: '/mentors', label: 'Talk to an expert' },
  },
  {
    id: 'internships',
    name: 'Internships',
    icon: Briefcase,
    awning: '#0d9488',
    sign: '#115e59',
    line: 'Get real work experience.',
    body: 'Apply with your CV to internships with partner companies. Our team reads every application.',
    photo: '/home/career.webp',
    cta: { to: '/internships', label: 'See internships' },
  },
]

const N = STALLS.length

function useGlimpse() {
  const [g, setG] = useState<StudyGlimpse | null>(null)
  useEffect(() => {
    let live = true
    fetchStudyGlimpse().then((d) => live && setG(d))
    return () => {
      live = false
    }
  }, [])
  return g
}

function useNarrow() {
  const [narrow, setNarrow] = useState(() => typeof window !== 'undefined' && window.matchMedia('(max-width: 767px)').matches)
  useEffect(() => {
    const m = window.matchMedia('(max-width: 767px)')
    const on = () => setNarrow(m.matches)
    m.addEventListener('change', on)
    return () => m.removeEventListener('change', on)
  }, [])
  return narrow
}

/** Where along the street the student is, in stalls (0 to N-1): she stands at each
 *  stall for the first part of its stretch of scrolling, then walks to the next. */
function walk(p: number) {
  const t = Math.min(Math.max(p, 0), 1) * (N - 1)
  const i = Math.floor(t)
  if (i >= N - 1) return N - 1
  const f = t - i
  const HOLD = 0.4
  if (f < HOLD) return i
  const k = (f - HOLD) / (1 - HOLD)
  return i + k * k * (3 - 2 * k) // smoothstep
}

export function MarketplaceStreet() {
  const reduce = useReducedMotion()
  const g = useGlimpse()
  return (
    <div className="min-h-[100dvh] bg-[#fdf8ef] text-[#1c1917]">
      <TopBar />
      <Intro />
      {reduce ? <StallList g={g} /> : <Street g={g} />}
      <Gate />
    </div>
  )
}

function TopBar() {
  return (
    <header className="fixed inset-x-0 top-0 z-30 flex items-center justify-between px-4 py-3 sm:px-8">
      <Link to="/" className="rounded-full bg-white/80 px-3.5 py-1.5 font-display text-lg font-semibold tracking-tight text-[#1e1b4b] shadow-sm backdrop-blur">
        MySkills
      </Link>
      <nav className="flex items-center gap-2">
        <Link to="/login" className="rounded-full bg-white/80 px-4 py-2 text-sm font-semibold text-[#1e1b4b] shadow-sm backdrop-blur hover:bg-white">
          Log in
        </Link>
        <Link to="/signup" className="rounded-full bg-[#1e1b4b] px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-[#312e81]">
          Sign up free
        </Link>
      </nav>
    </header>
  )
}

function Sky({ children }: { children?: ReactNode }) {
  return (
    <div className="absolute inset-0 overflow-hidden bg-gradient-to-b from-[#7cc4f5] via-[#bfe3fb] to-[#fdf1d8]">
      <span aria-hidden className="absolute right-[12%] top-[10%] h-24 w-24 rounded-full bg-[#ffd75e] shadow-[0_0_80px_30px_rgba(255,214,94,0.55)] sm:h-32 sm:w-32" />
      {children}
    </div>
  )
}

function Cloud({ className }: { className: string }) {
  return (
    <span aria-hidden className={`absolute ${className}`}>
      <span className="absolute left-0 top-3 h-10 w-24 rounded-full bg-white/90" />
      <span className="absolute left-6 top-0 h-14 w-16 rounded-full bg-white/90" />
      <span className="absolute left-14 top-4 h-10 w-20 rounded-full bg-white/90" />
    </span>
  )
}

function Intro() {
  return (
    <section className="relative flex min-h-[100dvh] items-center justify-center overflow-hidden px-5 text-center">
      <Sky>
        <Cloud className="left-[8%] top-[18%] h-16 w-40" />
        <Cloud className="left-[62%] top-[30%] h-16 w-40 scale-75" />
        <Cloud className="left-[30%] top-[70%] h-16 w-40 scale-90 opacity-70" />
      </Sky>
      <div className="relative max-w-3xl">
        <p className="inline-flex items-center gap-1.5 rounded-full bg-white/75 px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-[#7c2d12] shadow-sm">
          <Sparkles size={13} /> The student marketplace
        </p>
        <h1 className="mt-4 font-display text-5xl font-semibold leading-[1.02] tracking-tight text-[#1e1b4b] sm:text-7xl">Let’s plan your career.</h1>
        <p className="mx-auto mt-4 max-w-xl text-lg leading-relaxed text-[#334155] sm:text-xl">
          Get more clarity about your future. Walk through everything MySkills offers: colleges, universities, free skill programmes, mentors and internships. We stay with you at every step.
        </p>
        <p className="mt-10 inline-flex flex-col items-center gap-2 text-sm font-semibold text-[#1e1b4b]">
          Scroll to start walking
          <motion.span
            aria-hidden
            animate={{ y: [0, 8, 0] }}
            transition={{ repeat: Infinity, duration: 1.6, ease: 'easeInOut' }}
            className="flex h-9 w-6 justify-center rounded-full border-2 border-[#1e1b4b]/60 pt-1.5"
          >
            <span className="h-2 w-1 rounded-full bg-[#1e1b4b]/70" />
          </motion.span>
        </p>
      </div>
    </section>
  )
}

function Street({ g }: { g: StudyGlimpse | null }) {
  const ref = useRef<HTMLDivElement>(null)
  const narrow = useNarrow()
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] })
  const pos = useTransform(scrollYProgress, walk)
  const [at, setAt] = useState(0)
  useMotionValueEvent(pos, 'change', (v) => setAt(Math.round(v)))

  // Spacing between stalls, stall width and where the stall she stands at begins,
  // in viewport widths. On a computer the stall stands clear of her, to her right.
  const S = narrow ? 100 : 62
  const W = narrow ? 88 : 48
  const L = narrow ? 6 : 27
  const x = useTransform(pos, (v) => `${-v * S}vw`)
  const hills = useTransform(pos, (v) => `${-v * S * 0.15}vw`)
  const city = useTransform(pos, (v) => `${-v * S * 0.35}vw`)
  const road = useTransform(pos, (v) => `${-v * S}vw`)
  // A step's bounce while she walks, still while she stands.
  const bob = useTransform(pos, (v) => -Math.abs(Math.sin(v * Math.PI * 7)) * 10)
  const tilt = useTransform(pos, (v) => Math.sin(v * Math.PI * 7) * 1.6)

  return (
    <section ref={ref} aria-label="The marketplace street" style={{ height: `${N * 110}vh` }} className="relative">
      <div className="sticky top-0 h-[100dvh] overflow-hidden">
        <Sky />
        {/* Far hills and a city, moving slower than the street */}
        <motion.div aria-hidden style={{ x: hills }} className="absolute bottom-[30%] left-0 h-[22%] w-[400vw]">
          <div className="h-full w-full bg-[radial-gradient(ellipse_at_10%_100%,#9fd39a_0_30%,transparent_31%),radial-gradient(ellipse_at_35%_100%,#8cc98a_0_26%,transparent_27%),radial-gradient(ellipse_at_62%_100%,#a6d8a0_0_32%,transparent_33%),radial-gradient(ellipse_at_88%_100%,#8cc98a_0_28%,transparent_29%)] bg-[length:100vw_100%] bg-repeat-x" />
        </motion.div>
        <motion.div aria-hidden style={{ x: city }} className="absolute bottom-[30%] left-0 flex h-[26%] w-[600vw] items-end gap-[3vw] pl-[4vw] opacity-60">
          {Array.from({ length: 48 }, (_, i) => (
            <span key={i} className="block w-[5vw] rounded-t-md bg-[#c7d7ea]" style={{ height: `${35 + ((i * 37) % 60)}%` }} />
          ))}
        </motion.div>

        {/* The pavement and the road */}
        <div aria-hidden className="absolute inset-x-0 bottom-[22%] h-[8%] bg-[#e9dcc4] shadow-[inset_0_6px_0_#d6c5a6]" />
        <div aria-hidden className="absolute inset-x-0 bottom-0 h-[22%] bg-[#57534e]">
          <motion.span
            style={{ backgroundPositionX: road }}
            className="absolute inset-x-0 top-[42%] h-1.5 bg-[linear-gradient(90deg,#fde68a_0_50%,transparent_50%_100%)] bg-[length:12vw_100%] bg-repeat-x"
          />
        </div>

        {/* The stalls */}
        <motion.ul className="absolute bottom-[26%] left-0 flex h-[60%] items-end" style={{ x, paddingLeft: `${L}vw` }} aria-label="Stalls">
          {STALLS.map((s, i) => (
            <li key={s.id} className="relative h-full shrink-0" style={{ width: `${S}vw` }}>
              <StallFront s={s} open={at === i} g={g} width={`${W}vw`} cardOnTop={narrow} />
            </li>
          ))}
          <li className="shrink-0" style={{ width: '100vw' }} />
        </motion.ul>

        {/* The student, walking on the pavement in front of the stalls */}
        <motion.img
          src="/home/street-student.webp"
          alt=""
          style={{ y: bob, rotate: tilt }}
          className={`pointer-events-none absolute z-10 drop-shadow-[0_14px_10px_rgba(0,0,0,0.25)] ${
            narrow ? 'bottom-[2%] left-[-4%] h-[30%]' : 'bottom-[4%] left-[3%] h-[58%]'
          }`}
        />

        {/* How far along she is */}
        <div className="absolute inset-x-0 top-16 z-20 flex justify-center px-4">
          <div className="flex items-center gap-3 rounded-full bg-white/85 px-4 py-2 text-sm font-semibold text-[#1e1b4b] shadow-md backdrop-blur">
            <span>
              {at + 1} of {N} explored · {STALLS[at].name}
            </span>
            <span className="flex gap-1">
              {STALLS.map((s, i) => (
                <span key={s.id} className={`h-2 rounded-full transition-all ${i <= at ? 'w-4' : 'w-2 bg-[#cbd5e1]'}`} style={i <= at ? { background: s.awning } : undefined} />
              ))}
            </span>
          </div>
        </div>
      </div>
    </section>
  )
}

function StallFront({ s, open, g, width, cardOnTop }: { s: Stall; open: boolean; g: StudyGlimpse | null; width: string; cardOnTop: boolean }) {
  return (
    <div className="relative flex h-full flex-col justify-end" style={{ width }}>
      {/* The sign on poles */}
      <div className="relative mx-auto flex w-[86%] items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-white shadow-lg" style={{ background: s.sign }}>
        <s.icon size={20} />
        <span className="font-display text-lg font-semibold sm:text-xl">{s.name}</span>
        {s.free && (
          <motion.span
            animate={{ rotate: [-6, 6, -6] }}
            transition={{ repeat: Infinity, duration: 2.4, ease: 'easeInOut' }}
            className="absolute -right-3 -top-4 rounded-md bg-[#fde047] px-2 py-0.5 text-xs font-extrabold uppercase tracking-wide text-[#713f12] shadow"
          >
            Free
          </motion.span>
        )}
      </div>
      {/* The striped awning */}
      <div
        className="relative mt-2 h-10 rounded-t-lg shadow-md sm:h-12"
        style={{ backgroundImage: `repeating-linear-gradient(90deg, ${s.awning} 0 28px, #fffaf0 28px 56px)` }}
      >
        <span className="absolute inset-x-0 -bottom-3 h-3 bg-[radial-gradient(circle_at_14px_0,currentColor_13px,transparent_14px)] bg-[length:28px_12px] bg-repeat-x" style={{ color: s.awning }} />
      </div>
      {/* The shop: the photo in the window, and what is on offer opening on the counter */}
      <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-b-xl border-x-8 border-b-8 bg-white shadow-xl" style={{ borderColor: '#f5ead6' }}>
        <img src={s.photo} alt="" loading="lazy" className="h-full w-full flex-1 object-cover" />
        <motion.div
          initial={false}
          animate={open ? { y: 0, opacity: 1 } : { y: cardOnTop ? '-30%' : '70%', opacity: 0 }}
          transition={{ type: 'spring', stiffness: 160, damping: 22 }}
          className={`absolute inset-x-3 ${cardOnTop ? 'top-3' : 'bottom-3'} rounded-2xl bg-white/95 p-4 shadow-2xl backdrop-blur sm:inset-x-4 sm:p-5`}
          aria-hidden={!open}
        >
          <StallText s={s} g={g} tabbable={open} />
        </motion.div>
      </div>
    </div>
  )
}

function StallText({ s, g, tabbable = true }: { s: Stall; g: StudyGlimpse | null; tabbable?: boolean }) {
  return (
    <>
      <p className="font-display text-lg font-semibold leading-snug text-[#1e1b4b] sm:text-xl">{s.line}</p>
      <p className="mt-1.5 text-sm leading-relaxed text-[#475569]">{s.body}</p>
      {s.extra?.(g)}
      <Link
        to={s.cta.to}
        tabIndex={tabbable ? 0 : -1}
        className="mt-3 inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-semibold text-white shadow-md transition-transform hover:-translate-y-0.5"
        style={{ background: s.sign }}
      >
        {s.cta.label} <ArrowRight size={15} />
      </Link>
    </>
  )
}

/** The same stalls without the walk, for anyone who has asked for less motion. */
function StallList({ g }: { g: StudyGlimpse | null }) {
  return (
    <section aria-label="The marketplace" className="mx-auto grid max-w-5xl gap-5 px-5 py-14 sm:grid-cols-2">
      {STALLS.map((s) => (
        <article key={s.id} className="overflow-hidden rounded-2xl bg-white shadow-lg">
          <div className="flex items-center gap-2 px-5 py-3 text-white" style={{ background: s.sign }}>
            <s.icon size={18} />
            <h2 className="font-display text-lg font-semibold">{s.name}</h2>
            {s.free && <span className="ml-auto rounded bg-[#fde047] px-2 py-0.5 text-xs font-extrabold uppercase text-[#713f12]">Free</span>}
          </div>
          <img src={s.photo} alt="" loading="lazy" className="h-40 w-full object-cover" />
          <div className="p-5">
            <StallText s={s} g={g} />
          </div>
        </article>
      ))}
    </section>
  )
}

function Gate() {
  return (
    <section className="relative overflow-hidden px-5 py-24 text-center">
      <Sky />
      <div className="relative mx-auto max-w-2xl rounded-[2rem] border-8 border-[#f5ead6] bg-white/90 p-8 shadow-2xl backdrop-blur sm:p-12">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#7c2d12]">You walked the whole street</p>
        <h2 className="mt-3 font-display text-4xl font-semibold leading-tight tracking-tight text-[#1e1b4b] sm:text-5xl">Let’s plan your career, together.</h2>
        <p className="mx-auto mt-3 max-w-md text-[#475569]">Sign up free. Tell us what you want to study, and we stay with you at every step.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link to="/signup" className="inline-flex items-center gap-2 rounded-xl bg-[#1e1b4b] px-6 py-3 font-semibold text-white shadow-lg hover:bg-[#312e81]">
            Sign up free <ArrowRight size={16} />
          </Link>
          <Link to="/login" className="inline-flex items-center rounded-xl bg-white px-6 py-3 font-semibold text-[#1e1b4b] shadow ring-1 ring-[#1e1b4b]/15 hover:bg-[#f8fafc]">
            Log in
          </Link>
        </div>
      </div>
    </section>
  )
}

