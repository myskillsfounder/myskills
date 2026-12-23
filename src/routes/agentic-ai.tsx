import { createFileRoute } from '@tanstack/react-router'
import { Bot } from 'lucide-react'
import { EngineCoursePage } from '@/components/landing/EngineCoursePage'
import { AGENTIC_AI, COURSES } from '@/content/courses'

/**
 * AI Foundation's public page (called Agentic AI until 23 Dec 2026; the address
 * stays /agentic-ai so old links work). (Paul, 21 Nov 2026: "agentic AI, this should teach
 * students how to work better with AI"), like /data-analytics. Its lessons run
 * on the course engine (/programmes/agentic-ai, signed in); this page is the
 * way in, and its button opens the aptitude test, which a visitor can take
 * before signing up.
 */
export const Route = createFileRoute('/agentic-ai')({
  component: AgenticAiPage,
})

const course = COURSES.find((c) => c.id === 'agentic-ai')!

function AgenticAiPage() {
  return (
    <EngineCoursePage
      course={course}
      content={AGENTIC_AI}
      icon={Bot}
      accent={{ title: 'from-violet-300 to-indigo-200', band: 'from-violet-500/20 to-brand-500/20' }}
      glow="rgba(167,139,250,0.14)"
      closing={{
        title: 'Start with how you already use AI',
        body: 'The aptitude test shows your strongest AI habit; your modules start with the rest.',
      }}
    />
  )
}
