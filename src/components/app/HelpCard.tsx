import { Mail } from 'lucide-react'

/** Where a student writes for help (Paul, 29 Nov 2026). */
export const HELP_EMAIL = 'founder@myskills.org.in'

/**
 * "Need help?" at the foot of the sidebar: our email, so a student can write
 * to the team (Paul, 29 Nov 2026: "if a user needs help, give them our email
 * and they can write an email to us"). Opens their mail app with a subject.
 */
export function HelpCard({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <a
      href={`mailto:${HELP_EMAIL}?subject=${encodeURIComponent('Help with MySkills')}`}
      onClick={onNavigate}
      className="group relative block overflow-hidden rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 p-3.5 text-white shadow-e2 transition-transform duration-300 hover:-translate-y-0.5"
    >
      <span aria-hidden className="pointer-events-none absolute -right-6 -top-8 h-24 w-24 rounded-full bg-white/10" />
      <p className="relative text-[13px] font-semibold">Need help?</p>
      <p className="relative mt-0.5 text-[11px] leading-snug text-white/80">Email us and the team will get back to you.</p>
      <p className="relative mt-2.5 flex items-center gap-2 rounded-lg bg-white/15 px-2.5 py-2 text-[12px] font-semibold">
        <Mail size={14} className="shrink-0" />
        <span className="truncate">{HELP_EMAIL}</span>
      </p>
    </a>
  )
}
