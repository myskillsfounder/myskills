import { ArrowRight } from 'lucide-react'
import { COURSE_FILTERS, type CourseLike, type StudyProgramme } from '@/lib/studyAbroad'
import { Flag } from './Cards'

/*
 * Real photographs for Study abroad (Paul, 4 Nov 2026: "dont use a cartoon
 * image, use a real image"). All are free under the Unsplash License, which
 * allows this use without attribution; the credits are kept here.
 *   Nursing: a young Indian woman in a white coat with a stethoscope,
 *     by Fotos — unsplash.com/photos/H9lg5Noj660
 *   Trending subject tiles (Paul, 21 Dec 2026: every tile gets a photo):
 *     Medicine: the smiling student in green scrubs from the Home slides
 *       (public/home/medicine-georgia.webp)
 *     Cyber security: coding on a laptop at night — unsplash.com/photos/M1yPeeHZ08w
 *     Computer science & AI: a student learning with ChatGPT and Claude, the Home AI slide
 *       (public/home/ai-programmes-slide.webp)
 *     Dentistry: a dentist with her patient — unsplash.com/photos/z8BIWPwV3zo
 *     Business & MBA: a smiling young man in a blazer — unsplash.com/photos/HrpYHchKb5Y
 *   Cities (Paul, 21 Dec 2026, country pages): Tbilisi at sunset by Neil Sengupta
 *     (emWzYc5XC_A); Tashkent's skyline by Sultonbek Ikromov (t6UpMUYPJwk); Bishkek under
 *     the mountains by Isakov Eldiiar (kzxrNdTZfzs); Baku's Flame Towers by Zulfugar
 *     Karimov (HXGDGFkXSpQ)
 *   Course pages: a doctor with a stethoscope by Fotos (medicine outside Georgia)
 *     and a cardboard architectural model by Daniel Miksha (architecture)
 *   Tirana: the Clock Tower and Et'hem Bey Mosque on Skanderbeg Square,
 *     by Mario Beqollari — unsplash.com/photos/egqGPwY3wLk
 */
const unsplash = (id: string, w: number) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&q=75`

const NURSING = 'photo-1659353888906-adb3e0041693'
const DOCTOR = 'photo-1659353886973-ced1dfeab3ac'
const ARCH_MODEL = 'photo-1794209709298-802541a26ed2'
const CITY: Record<string, string> = {
  al: 'photo-1632353913765-9b56b7b4bd55',
  ge: 'photo-1565008576549-57569a49371d',
  uz: 'photo-1648731009796-1b37953dd8c5',
  kg: 'photo-1671124918725-7e059980d085',
  az: 'photo-1785608149074-3fbacbe1ab6d',
}

/** The photo for a programme's subject, when there is one. */
export function programmePhoto(p: Pick<StudyProgramme, 'field' | 'title'>, w = 900): string | null {
  return /nurs/i.test(`${p.field ?? ''} ${p.title}`) ? unsplash(NURSING, w) : null
}

/** The photo on each trending subject tile (Trending.tsx), by subject id. */
const SUBJECT: Record<string, { src: (w: number) => string; position: string }> = {
  mbbs: { src: () => '/home/medicine-georgia.webp', position: 'center 25%' },
  nursing: { src: (w) => unsplash(NURSING, w), position: 'center 22%' },
  cyber: { src: (w) => unsplash('photo-1753545975907-dcb51efdd0d5', w), position: 'center 40%' },
  computing: { src: () => '/home/ai-programmes-slide.webp', position: 'center 35%' },
  dentistry: { src: (w) => unsplash('photo-1681939282781-341ac4f61996', w), position: 'center 30%' },
  business: { src: (w) => unsplash('photo-1589386417686-0d34b5903d23', w), position: '55% 20%' },
  'architecture-design': { src: (w) => unsplash(ARCH_MODEL, w), position: 'center 50%' },
}

/** A trending subject tile's photo and where to focus it, when it has one. */
export function subjectPhoto(id: string, w = 700): { src: string; position: string } | null {
  const s = SUBJECT[id]
  return s ? { src: s.src(w), position: s.position } : null
}

/**
 * The photo at the top of a course page. The trending subjects use their tile's
 * photo; the Medicine tile's photo has Georgia's flag in it, so medicine
 * elsewhere gets a doctor with a stethoscope. Architecture has its own; other subjects
 * keep the drawn icon.
 */
export function coursePhoto(p: CourseLike): { src: string; position: string } | null {
  if (p.category === 'medicine' && p.country_code !== 'ge') return { src: unsplash(DOCTOR, 1200), position: 'center 25%' }
  if (p.category === 'architecture') return { src: unsplash(ARCH_MODEL, 1200), position: 'center 50%' }
  const f = COURSE_FILTERS.find((c) => c.trending && c.match(p))
  return f ? subjectPhoto(f.id, 1200) : null
}

/** A photo of where a partner university is, by its country, when there is one. */
export function cityPhoto(code: string | null | undefined, w = 1200): string | null {
  return code && CITY[code] ? unsplash(CITY[code], w) : null
}

/**
 * A programme's photo with the journey on it: India to the destination.
 * Draws nothing when the subject has no photo.
 */
export function ProgrammePhoto({
  p,
  className = '',
  position = 'center 22%',
}: {
  p: Pick<StudyProgramme, 'field' | 'title' | 'country_code'>
  className?: string
  position?: string
}) {
  const src = programmePhoto(p)
  if (!src) return null
  return (
    <div className={`relative overflow-hidden bg-ink-200 ${className}`}>
      <img src={src} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" style={{ objectPosition: position }} />
      <span className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1.5 rounded-full bg-white/90 px-2 py-1 text-[11px] font-semibold text-ink-800 shadow-sm">
        <Flag code="in" className="h-3.5 w-5" />
        <ArrowRight size={11} className="text-ink-500" />
        {p.country_code ? <Flag code={p.country_code} className="h-3.5 w-5" /> : <span>Abroad</span>}
      </span>
    </div>
  )
}

/*
 * Each country's colours, behind its card until it has a photo: drawn from
 * its flag, dark enough for white text.
 */
const TINT: Record<string, string> = {
  al: 'from-[#5c0f12] to-[#1f1f1f]',
  az: 'from-[#0b4f8a] via-[#7a1630] to-[#0f5c3a]',
  ge: 'from-[#7a0f14] to-[#2b0a0c]',
  kg: 'from-[#8a1010] to-[#5c3a06]',
  uz: 'from-[#0b5c8a] via-[#123a5c] to-[#0f5c3a]',
}

export const countryTint = (code: string | null | undefined) => (code && TINT[code]) || 'from-[#0b2a4a] to-[#0f4c5c]'
