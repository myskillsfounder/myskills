import { Link } from '@tanstack/react-router'
import { ArrowRight, Globe2 } from 'lucide-react'

/** The way in to Institutions & products (agents' listings, Paul 9 Dec 2026):
 *  one slim card, so the grids of tiles stay as they are. */
export function ListingsLink({ className = '' }: { className?: string }) {
  return (
    <Link to="/community/listings" className={`card lift group flex items-center gap-4 p-4 sm:p-5 ${className}`}>
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500 to-indigo-700 text-white shadow-e1">
        <Globe2 size={20} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-display text-base font-semibold leading-tight text-ink-900">Colleges, universities &amp; products</span>
        <span className="mt-0.5 block text-sm leading-snug text-ink-600">From our partners, in India and abroad. Ask the team about any of them.</span>
      </span>
      <ArrowRight size={18} className="shrink-0 text-brand-700 transition-transform group-hover:translate-x-0.5" />
    </Link>
  )
}
