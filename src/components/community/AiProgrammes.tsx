import { Link } from '@tanstack/react-router'
import { ArrowRight, Atom, Bot, Cpu, Sparkles } from 'lucide-react'
import { COURSES, type Course } from '@/content/courses'

/*
 * Programmes in AI on Home (Paul, 17 Dec 2026: "show top programmes in AI,
 * Agentic AI, and futuristic courses such as deeptech for students"). The AI
 * programmes are open now; the futuristic ones are not built yet, so they say
 * "Coming soon" and take nobody's details.
 */

/** Open now, Agentic AI first. */
const AI_ORDER: Course['id'][] = ['agentic-ai', 'data-analytics', 'entrepreneurship', 'digital-marketing']

/** Not built yet: named so students see what is coming. */
const COMING = [
  { title: 'Deep Tech', body: 'How AI chips, robotics, quantum and biotech work, and the problems they are solving.', icon: Atom, bg: 'linear-gradient(135deg, #0f172a, #0e7490)' },
  { title: 'Robotics', body: 'Sensors, motors and code: how machines see, decide and move.', icon: Bot, bg: 'linear-gradient(135deg, #1e1b4b, #4338ca)' },
  { title: 'AI Engineering', body: 'Build apps on top of AI models: prompts, tools, data and testing.', icon: Cpu, bg: 'linear-gradient(135deg, #3b0764, #9d174d)' },
]

/** guest: a visitor on the website's home: light headings on its dark page, and the public course list instead of the Workbook. */
export function AiProgrammes({ guest = false }: { guest?: boolean }) {
  const all = guest ? '/courses' : '/practice'
  const open = AI_ORDER.map((id) => COURSES.find((c) => c.id === id)).filter((c): c is Course => !!c && c.status === 'open')
  return (
    <section aria-labelledby="ai-programmes">
      <div className="mb-4 flex items-end justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 to-indigo-700 text-white shadow-e1">
            <Sparkles size={20} />
          </span>
          <div className="min-w-0">
            <h2 id="ai-programmes" className={`font-display text-xl font-semibold tracking-tight sm:text-2xl ${guest ? 'text-white' : 'text-ink-900'}`}>
              Top Programmes in AI
            </h2>
            <p className={`mt-0.5 text-sm ${guest ? 'text-white/70' : 'text-ink-600'}`}>Skills for the AI era, each with a real project and a certificate.</p>
          </div>
        </div>
        <Link to={all} className={`group inline-flex shrink-0 items-center gap-1 text-sm font-semibold ${guest ? 'text-[#c9bfff] hover:text-white' : 'text-brand-700 hover:text-brand-800'}`}>
          {guest ? 'All programmes' : 'Your Workbook'}
          <ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" />
        </Link>
      </div>

      {/* The ChatGPT and Claude scene from the Home slides (Paul, 21 Dec 2026). */}
      <Link to={all} aria-label="Find top demanded skills: all skill programmes" className="theme-light group relative mb-4 block overflow-hidden rounded-2xl shadow-e1">
        <img src="/home/ai-programmes.webp" alt="A student at a laptop learning AI with ChatGPT and Claude" loading="lazy" className="h-48 w-full object-cover transition-transform duration-500 group-hover:scale-[1.02] sm:h-72" style={{ objectPosition: 'center 16%' }} />
      </Link>

      <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-4">
        {open.map((c) => (
          <Link
            key={c.id}
            to={c.page ?? all}
            className={`theme-light group relative flex min-h-[12rem] flex-col overflow-hidden rounded-2xl bg-gradient-to-br p-5 text-white shadow-e1 transition-all hover:-translate-y-1 hover:shadow-e2 ${c.tile}`}
          >
            <c.icon aria-hidden size={110} strokeWidth={1.2} className="pointer-events-none absolute -bottom-5 -right-4 text-white/15" />
            <span className="relative flex items-center justify-between gap-2">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/20 ring-1 ring-white/25">
                <c.icon size={20} />
              </span>
              {c.id === 'agentic-ai' && <span style={{ background: '#ffffff', color: '#312e81' }} className="rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide">New</span>}
            </span>
            <span className="relative mt-auto pt-4">
              <span className="block font-display text-lg font-semibold leading-tight">{c.title}</span>
              <span className="mt-1 line-clamp-2 block text-[13px] leading-snug text-white/85">{c.tagline}</span>
              <span className="mt-2 block text-[11px] font-medium text-white/75">{c.facts.join(' · ')}</span>
            </span>
          </Link>
        ))}
      </div>

      <p className="mb-3 mt-6 text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-500">Coming soon · the future of tech</p>
      <div className="grid gap-3 sm:grid-cols-3 sm:gap-4">
        {COMING.map((f) => (
          <div key={f.title} style={{ backgroundImage: f.bg }} className="theme-light relative flex min-h-[8.5rem] flex-col overflow-hidden rounded-2xl p-5 text-white shadow-e1">
            <f.icon aria-hidden size={90} strokeWidth={1.2} className="pointer-events-none absolute -bottom-4 -right-3 text-white/10" />
            <span className="relative flex items-center gap-2">
              <f.icon size={18} className="text-cyan-200" />
              <span className="font-display text-base font-semibold">{f.title}</span>
              <span className="ml-auto rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ring-1 ring-white/20">Coming soon</span>
            </span>
            <span className="relative mt-2 text-[13px] leading-snug text-white/80">{f.body}</span>
          </div>
        ))}
      </div>
    </section>
  )
}
