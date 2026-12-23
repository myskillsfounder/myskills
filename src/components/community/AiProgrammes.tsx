import { Link } from '@tanstack/react-router'
import { ArrowRight, Atom, Bot, Cpu, Sparkles } from 'lucide-react'
import { COURSES, type Course } from '@/content/courses'

/*
 * Programmes in AI on Home (Paul, 17 Dec 2026: "show top programmes in AI,
 * Agentic AI, and futuristic courses such as deeptech for students"). The AI
 * programmes are open now; the futuristic ones are not built yet, so they say
 * "Coming soon" and take nobody's details.
 */

/** Open now, AI Foundation first. */
const AI_ORDER: Course['id'][] = ['agentic-ai', 'data-analytics', 'entrepreneurship', 'digital-marketing']

/** Not built yet: named so students see what is coming. */
const COMING = [
  { title: 'Deep Tech', body: 'How AI chips, robotics, quantum and biotech work, and the problems they are solving.', icon: Atom, photo: '/home/ai/deep-tech.webp' },
  { title: 'Robotics', body: 'Sensors, motors and code: how machines see, decide and move.', icon: Bot, photo: '/home/ai/robotics.webp' },
  { title: 'AI Engineering', body: 'Build apps on top of AI models: prompts, tools, data and testing.', icon: Cpu, photo: '/home/ai/ai-engineering.webp' },
]

/** A real photo per open programme (Paul, 21 Dec 2026: AI chips and data centres as the look). */
const PHOTO: Partial<Record<Course['id'], string>> = {
  'agentic-ai': '/home/ai/agentic-ai.webp',
  'data-analytics': '/home/ai/data-analytics.webp',
  entrepreneurship: '/home/ai/entrepreneurship.webp',
  'digital-marketing': '/home/ai/digital-marketing.webp',
}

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

      {/* An AI chip banner in the look of Paul's reference images (21 Dec 2026): the photo on the right, the words on the dark left. */}
      <Link to={all} aria-label="Top skills for the AI era: all skill programmes" className="theme-light group relative mb-4 flex min-h-[13rem] overflow-hidden rounded-2xl bg-[#04050d] text-white shadow-e1 ring-1 ring-white/10 sm:min-h-[18rem]">
        <img
          src="/home/ai/ai-banner.webp"
          alt=""
          loading="lazy"
          className="absolute inset-y-0 right-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.03] sm:w-[68%]"
          style={{ objectPosition: 'center 45%' }}
        />
        <span aria-hidden className="absolute inset-0 bg-gradient-to-r from-[#04050d] via-[#04050d]/85 to-transparent sm:via-[#04050d]/60 sm:via-40%" />
        <span className="relative flex max-w-lg flex-col justify-center p-6 sm:p-10">
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-cyan-400/15 px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-cyan-200 ring-1 ring-cyan-300/30">
            <Cpu size={13} /> The AI era
          </span>
          <span className="mt-3 block font-display text-2xl font-semibold leading-tight sm:text-4xl">
            Learn the skills <span className="bg-gradient-to-r from-cyan-300 to-violet-300 bg-clip-text text-transparent">AI runs on</span>
          </span>
          <span className="mt-2 block text-sm leading-relaxed text-white/75 sm:text-base">
            Work with AI agents, turn data into decisions and build your own idea, with tools like ChatGPT and Claude.
          </span>
          <span className="mt-4 inline-flex w-fit items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-sm font-semibold text-[#0b0a14] transition-transform group-hover:translate-x-0.5">
            See all programmes <ArrowRight size={15} />
          </span>
        </span>
      </Link>

      <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-4">
        {open.map((c) => (
          <Link
            key={c.id}
            to={c.page ?? all}
            className="theme-light group relative flex min-h-[20rem] flex-col overflow-hidden rounded-2xl bg-[#0b0a14] text-white shadow-e1 ring-1 ring-white/10 transition-all hover:-translate-y-1 hover:shadow-e2"
          >
            {/* The photo on top, clear like the reference images; the words below it on the dark card. */}
            <span className="relative block h-36 overflow-hidden sm:h-40">
              {PHOTO[c.id] && (
                <img src={PHOTO[c.id]} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
              )}
              <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-[#0b0a14] via-transparent to-transparent" />
              <span aria-hidden className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${c.tile}`} />
              <span className="absolute inset-x-0 top-0 flex items-center justify-between gap-2 p-3">
                <span className={`flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br shadow-e1 ring-1 ring-white/30 ${c.tile}`}>
                  <c.icon size={20} />
                </span>
                {c.id === 'agentic-ai' && <span style={{ background: '#ffffff', color: '#312e81' }} className="rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide">New</span>}
              </span>
            </span>
            <span className="relative flex flex-1 flex-col p-5 pt-3">
              <span className="block font-display text-lg font-semibold leading-tight">{c.title}</span>
              <span className="mt-1 line-clamp-2 block text-[13px] leading-snug text-white/85">{c.tagline}</span>
              <span className="mt-2 block text-[11px] font-medium text-white/70">{c.facts.join(' · ')}</span>
              <span className="mt-auto inline-flex items-center gap-1 pt-3 text-[13px] font-semibold text-white">
                See the programme
                <ArrowRight size={14} className="transition-transform group-hover:translate-x-0.5" />
              </span>
            </span>
          </Link>
        ))}
      </div>

      <p className={`mb-3 mt-6 text-[11px] font-semibold uppercase tracking-[0.16em] ${guest ? 'text-white/60' : 'text-ink-500'}`}>Coming soon · the future of tech</p>
      <div className="grid gap-3 sm:grid-cols-3 sm:gap-4">
        {COMING.map((f) => (
          <div key={f.title} className="theme-light relative flex min-h-[10rem] flex-col overflow-hidden rounded-2xl bg-[#0b0a14] p-5 text-white shadow-e1 ring-1 ring-white/10">
            <img src={f.photo} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
            <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-[#07060d] via-[#07060d]/60 to-transparent" />
            <span className="relative flex items-center gap-2">
              <f.icon size={18} className="text-cyan-200" />
              <span className="font-display text-base font-semibold">{f.title}</span>
              <span className="ml-auto rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ring-1 ring-white/20 backdrop-blur-sm">Coming soon</span>
            </span>
            <span className="relative mt-auto pt-6 text-[13px] leading-snug text-white/85">{f.body}</span>
          </div>
        ))}
      </div>
    </section>
  )
}
