import type { Course } from '@/content/courses'

/**
 * The subjects on a phone's Home (components/community/PhoneHome.tsx): one for
 * each course. Choosing one shows its course, and the mentors, internships and
 * institutions that name the subject in what they list.
 *
 * `ai` is what AI does in the programme, taken from its content (content/
 * courses.ts, docs/programmes): keep it true when a programme changes. `grad`
 * is the course's colour, deep enough for white text.
 */
export type Subject = Course['id'] | 'for-you'

export const SUBJECTS: Record<Course['id'], { label: string; ai: string; grad: string; words: RegExp }> = {
  'digital-marketing': { label: 'Marketing', ai: 'AI coach, AI search and automation', grad: 'from-[#6f63e2] to-[#3d3192]', words: /marketing|\bseo\b|\bads?\b|social media|content/i },
  'global-leadership': { label: 'Leadership', ai: 'Practise with AI as your coach', grad: 'from-[#c2410c] to-[#7c2d12]', words: /leader|communicat|soft skill|life skill|public speaking/i },
  entrepreneurship: { label: 'Business', ai: 'AI tools at every step', grad: 'from-[#be185d] to-[#831843]', words: /entrepreneur|start-?up|founder/i },
  'data-analytics': { label: 'Data', ai: 'AI as your analysis partner', grad: 'from-[#0f766e] to-[#134e4a]', words: /analytics|\bdata\b|\bsql\b|power ?bi|python|excel\b/i },
  'agentic-ai': { label: 'AI', ai: 'Brief, check and direct AI agents', grad: 'from-[#7c3aed] to-[#312e81]', words: /\bai\b|agentic|automation|machine learning/i },
}

/** The order they are shown in. A new course needs adding here. */
export const SUBJECT_ORDER: Course['id'][] = ['agentic-ai', 'digital-marketing', 'data-analytics', 'entrepreneurship', 'global-leadership']

/** Whether any of these words is about the subject; "For You" is everything. */
export const inSubject = (s: Subject, ...words: string[]) => s === 'for-you' || words.some((w) => SUBJECTS[s].words.test(w))
