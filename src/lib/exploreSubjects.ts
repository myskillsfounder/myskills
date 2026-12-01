import type { Course } from '@/content/courses'

/**
 * The subjects on a phone's Home (components/community/PhoneHome.tsx): one for
 * each course. Choosing one shows its course, and the mentors, internships and
 * institutions that name the subject in what they list.
 */
export type Subject = Course['id'] | 'for-you'

export const SUBJECTS: Record<Course['id'], { label: string; words: RegExp }> = {
  'digital-marketing': { label: 'Marketing', words: /marketing|\bseo\b|\bads?\b|social media|content/i },
  'global-leadership': { label: 'Leadership', words: /leader|communicat|soft skill|life skill|public speaking/i },
  entrepreneurship: { label: 'Business', words: /entrepreneur|start-?up|founder/i },
  'data-analytics': { label: 'Data', words: /analytics|\bdata\b|\bsql\b|power ?bi|python|excel\b/i },
  'agentic-ai': { label: 'AI', words: /\bai\b|agentic|automation|machine learning/i },
}

/** Whether any of these words is about the subject; "For You" is everything. */
export const inSubject = (s: Subject, ...words: string[]) => s === 'for-you' || words.some((w) => SUBJECTS[s].words.test(w))
