import { BarChart3, Bot, Globe2, Megaphone, Rocket, type LucideIcon } from 'lucide-react'

/**
 * The courses on the standard website (routes/courses.tsx), in one place.
 * AI Marketing and Global Leadership are built into the app; the others
 * run on the course engine, and their words here are taken from their
 * programme files in docs/programmes/ (keep them in step when those change).
 */
export interface Course {
  id: 'digital-marketing' | 'global-leadership' | 'entrepreneurship' | 'data-analytics' | 'agentic-ai'
  title: string
  tagline: string
  /** Which half of the Global Readiness Score it builds. */
  kind: 'personal' | 'professional'
  /** Open now, or taking names until it opens. */
  status: 'open' | 'soon'
  /** Its own page on the website. */
  page?: '/digital-marketing' | '/career-readiness' | '/entrepreneurship' | '/data-analytics' | '/agentic-ai'
  /** The aptitude test that starts it (open to visitors). */
  test?: string
  facts: string[]
  skills: string[]
  earn: string[]
  icon: LucideIcon
  tile: string
}

export const COURSES: Course[] = [
  // Order on the Learn Skills page (Paul, 21 Dec 2026): AI Marketing and AI Foundation
  // first, then Entrepreneurship and Data Analytics.
  {
    id: 'digital-marketing',
    title: 'AI Marketing',
    tagline: 'Marketing for the AI era: SEO, Google and Meta ads, content, analytics, marketing automations, and AI agents that handle marketing tasks for you, practised on real business scenarios with an AI coach.',
    kind: 'professional',
    status: 'open',
    page: '/digital-marketing',
    test: '/aptitude-assessment',
    facts: ['8 skill tracks', 'Beginner to advanced', 'Free to start'],
    skills: ['SEO & AEO', 'Google & Meta Ads', 'Marketing automation', 'AI agents'],
    earn: ['Foundation certificate', 'Mentor-graded project', 'Professional points'],
    icon: Megaphone,
    tile: 'from-brand-400 to-brand-700',
  },
  {
    id: 'agentic-ai',
    title: 'AI Foundation',
    tagline: 'Work well with AI assistants and agents: decide what to hand over, brief them clearly, check everything, and own the result.',
    kind: 'professional',
    status: 'open',
    page: '/agentic-ai',
    test: '/programmes/agentic-ai/aptitude',
    facts: ['11 modules', 'About 24 hours', 'Beginner'],
    skills: ['Briefing AI', 'Checking AI output', 'Safe and private use', 'No-code automation'],
    earn: ['Foundation certificate', 'Portfolio project', 'Professional points'],
    icon: Bot,
    tile: 'from-violet-400 to-indigo-600',
  },
  {
    id: 'entrepreneurship',
    title: 'AI-Powered Entrepreneurship',
    tagline: 'Take your own idea from a guess to its first paying customers, with AI at every step and Indian examples.',
    kind: 'professional',
    status: 'open',
    page: '/entrepreneurship',
    test: '/programmes/ai-powered-entrepreneurship/aptitude',
    facts: ['7 modules', 'About 18 hours', 'Beginner'],
    skills: ['Idea validation', 'Selling', 'Low-budget marketing', 'Startup money'],
    earn: ['Foundation certificate', 'Mentor-graded project', 'Professional points'],
    icon: Rocket,
    tile: 'from-rose-400 to-pink-600',
  },
  {
    id: 'data-analytics',
    title: 'AI-Powered Data Analytics',
    tagline: 'Turn raw business data into decisions with spreadsheets, SQL, Python, dashboards and AI assistants, on free tools and real practice data.',
    kind: 'professional',
    status: 'open',
    page: '/data-analytics',
    test: '/programmes/data-analytics/aptitude',
    facts: ['10 modules', 'About 36 hours', 'Beginner'],
    skills: ['Spreadsheets', 'SQL', 'Python', 'Dashboards'],
    earn: ['Foundation certificate', 'Portfolio project', 'Professional points'],
    icon: BarChart3,
    tile: 'from-emerald-400 to-teal-600',
  },
  {
    id: 'global-leadership',
    title: 'Global Leadership',
    tagline: 'Self-awareness, communication, decisions and leading people: the 14 skills employers hire for.',
    kind: 'personal',
    status: 'open',
    page: '/career-readiness',
    test: '/career-readiness-assessment',
    facts: ['14 modules', 'Every student', 'Free to start'],
    skills: ['Communication', 'Decision-making', 'Leadership', 'Coping with stress'],
    earn: ['Mentor-graded project', 'Personal points'],
    icon: Globe2,
    tile: 'from-amber-400 to-orange-500',
  },
]

/** What a course-engine programme's own page shows (components/landing/
 *  EngineCoursePage.tsx), taken from its programme file. */
export interface EngineCourseContent {
  summary: string
  audience: string
  outcomes: string[]
  modules: { title: string; minutes: number }[]
  project: string
  /** How long the project takes, for the facts box. */
  projectTime: string
  /** Learning hours, when the modules' minutes don't add up to them (Digital
   *  Marketing's tracks are practised far longer than their lessons). */
  hours?: number
  /** What the modules are called on the page: "modules" unless said. */
  unit?: string
}

/** AI-Powered Entrepreneurship's own page (routes/entrepreneurship.tsx),
 *  from docs/programmes/Entrepreneurship/ai-powered-entrepreneurship.json. */
export const ENTREPRENEURSHIP: EngineCourseContent = {
  projectTime: 'About 2 weeks',
  summary:
    'Take your own business idea from a guess to its first paying customers, with free AI tools at every step and Indian examples from campus ventures to D2C (direct-to-consumer) brands.',
  audience: 'Students and recent graduates in India starting their first venture. No business experience needed.',
  outcomes: [
    'Test a business idea through real customer conversations and judge how strong the evidence is',
    'Build a no-code first version of a product and test it with five users against a goal set in advance',
    'Win first customers by selling in messages, collecting payment by UPI, and growing through marketing, your network and referrals',
    'Price an offer and plan unit economics, cash flow and first funding in rupees',
    'Plan a founding team: one owner for each area and, if you have co-founders, a written equity split with vesting',
    'Use free AI tools to research, draft and practise, and check everything they produce',
  ],
  modules: [
    { title: 'Evaluate an idea with evidence', minutes: 82 },
    { title: 'Build and test a scrappy MVP', minutes: 82 },
    { title: 'Sell to your first customers', minutes: 82 },
    { title: 'Market on a tiny budget', minutes: 82 },
    { title: 'Network and grow through people', minutes: 82 },
    { title: 'Price and manage money', minutes: 92 },
    { title: 'Build your team', minutes: 82 },
  ],
  project:
    'Over about two weeks, with your mentor’s guidance, take one real idea from a guess to evidence: talk to at least 5 real people in your customer group, win at least one commitment, and write a one-page plan your mentor grades.',
}

/** AI-Powered Data Analytics' own page (routes/data-analytics.tsx), from
 *  docs/programmes/Data analytics/ai-powered-data-analytics.json (published
 *  27 Oct 2026; workbooks added 21 Nov 2026). Keep the two in step when the
 *  programme changes. */
export const DATA_ANALYTICS: EngineCourseContent = {
  summary:
    'Turn raw business data into decisions with spreadsheets, SQL, Python, dashboards and AI assistants, and learn to check what the AI produces. Every module uses free tools and one practice dataset from Masala Mart, a fictional Indian spice brand.',
  audience: 'Students and graduates in India who want a data analyst internship, or to use data well in whatever they do. No coding experience needed.',
  outcomes: [
    'Turn a vague business question into an analysis plan with a clear decision',
    'Clean, combine and summarise data in spreadsheets, SQL and Python (pandas)',
    'Tell a real change from noise using spread, samples and simple A/B tests',
    'Build a dashboard that tracks what matters and flags problems early',
    'Use AI assistants to work faster, and check everything they produce',
    'Present a recommendation a manager can act on, backed by a portfolio project',
  ],
  modules: [
    { title: 'Thinking like an analyst', minutes: 72 },
    { title: 'Spreadsheets that answer questions', minutes: 102 },
    { title: 'Cleaning messy data', minutes: 102 },
    { title: 'SQL foundations: asking a database questions', minutes: 102 },
    { title: 'SQL for real questions: joins and windows', minutes: 102 },
    { title: 'Statistics that change decisions', minutes: 87 },
    { title: 'Python and pandas for analysis', minutes: 102 },
    { title: 'Dashboards people use', minutes: 102 },
    { title: 'AI as your analysis partner', minutes: 87 },
    { title: 'From numbers to decisions', minutes: 72 },
  ],
  project:
    'Over 3 to 4 weeks, with your mentor, analyse 12 months of data for a real or realistic Indian business and recommend one change that would grow revenue or cut costs: a cleaned dataset, the analysis, a dashboard, an AI log and a one-page memo your mentor grades.',
  projectTime: 'About 3–4 weeks',
}

/** AI Foundation's own page (called Agentic AI until 23 Dec 2026; the address and
 *  id stay agentic-ai, routes/agentic-ai.tsx), from
 *  docs/programmes/Agentic AI/agentic-ai.json (course team, 21 Nov 2026).
 *  Keep the two in step when the programme changes. */
export const AGENTIC_AI: EngineCourseContent = {
  summary:
    'Learn to work well with AI assistants and agents: decide what to hand over, brief them clearly, break work into checked steps, and check everything before you use it. Every module uses free tools (Gemini, ChatGPT or Claude, any one), Indian workplace cases and a short interactive workbook.',
  audience: 'Students and graduates in any field who want to use AI well in college, in an internship and at work. No coding needed.',
  outcomes: [
    'Decide which parts of a task to hand to an AI assistant or agent, and which to keep',
    'Brief an AI with a goal, context, audience, limits, an example and an output format',
    'Check AI output for wrong facts, sources and numbers, and keep a verification log',
    'Protect personal and confidential data, and set approval points so an agent can’t pay, send or delete without a person’s yes',
    'Build and test a simple no-code AI workflow with a human check',
    'Disclose AI use honestly and own the result you hand in',
  ],
  modules: [
    { title: 'Assistants, workflows and agents', minutes: 80 },
    { title: 'Briefing an AI well', minutes: 85 },
    { title: 'Checking AI output', minutes: 90 },
    { title: 'Privacy and confidential data at work', minutes: 80 },
    { title: 'What to hand to AI, and when not to', minutes: 80 },
    { title: 'Breaking work into steps', minutes: 85 },
    { title: 'Research with AI: sources you can trust', minutes: 90 },
    { title: 'Files, tools and connectors', minutes: 80 },
    { title: 'Honest work: disclosure, copyright and AI labels', minutes: 80 },
    { title: 'Agents that act: approvals and prompt injection', minutes: 85 },
    { title: 'Build a no-code AI workflow with a human check', minutes: 105 },
  ],
  project:
    'Over 2 to 3 weeks, with your mentor, design, test and hand over an AI-assisted workflow for a real small organisation (a kirana store, a clinic, a coaching centre, an NGO or a college club): one weekly task, with AI steps, person steps and a human check, tested on at least 5 inputs, with the owner’s permission.',
  projectTime: 'About 2–3 weeks',
}

/** AI Marketing's own page (routes/digital-marketing.tsx), from
 *  docs/programmes/Digital marketing/digital-marketing.json and the skill
 *  tracks in lib/skillTracks.ts. */
export const DIGITAL_MARKETING: EngineCourseContent = {
  summary:
    'Eight skill tracks of real business scenarios, from marketing fundamentals to analytics, marketing automation and AI agents, practised with an AI coach. Then the Foundation assessment and a project with a mentor.',
  audience: 'Students and graduates in India who want to work in marketing in the AI era, or to market their own work well. No experience needed.',
  outcomes: [
    'Make the marketing decisions a real business faces, and explain why',
    'Plan, run and measure campaigns on Google and Meta',
    'Get found in search and AI answers with SEO and AEO',
    'Set up marketing automations that send replies, tag leads and remind your team on their own',
    'Hand marketing tasks to AI agents, with clear limits and a check before anything goes out',
    'Use content, analytics and AI tools the way employers expect',
    'Earn the Foundation certificate and a mentor-graded project',
  ],
  modules: [
    { title: 'Marketing Fundamentals', minutes: 30 },
    { title: 'Market Research', minutes: 30 },
    { title: 'Meta Ads', minutes: 30 },
    { title: 'Google Ads', minutes: 30 },
    { title: 'SEO & AEO', minutes: 30 },
    { title: 'Analytics', minutes: 30 },
    { title: 'Content Marketing', minutes: 30 },
    { title: 'Marketing Automation & AI Agents', minutes: 35 },
  ],
  project: 'A marketing project for a real or realistic business, guided and graded by a mentor on relevance, quality, how you apply the skills, and presentation.',
  projectTime: 'With a mentor',
  hours: 40,
  unit: 'skill tracks',
}

/** Global Leadership's own page (routes/career-readiness.tsx), from
 *  content/career-readiness.json (which the prerender also reads) and the
 *  modules' minutes in lib/careerReadinessContent.ts. */
export const GLOBAL_LEADERSHIP: EngineCourseContent = {
  summary:
    'Skills get you shortlisted; how you know yourself, think, decide, work with people and handle pressure gets you hired. Learn and practise all fourteen in writing, with AI as your coach, and get a mentor’s honest feedback.',
  audience: 'Every student. One module for each skill in the Leadership Aptitude Test: the first five are the core, the other nine build the rest of WHO’s life skills.',
  outcomes: [
    'Clear, measurable goals, and a plan to reach them',
    'Confident communication in writing, presentations and interviews',
    'Leadership experience you can point to, not just describe',
    'Hands-on fluency with agile ways of working',
    'A growth mindset backed by habits, not slogans',
    'Mentor feedback on your progress, not just automated scores',
  ],
  modules: [
    { title: 'Goal Setting', minutes: 45 },
    { title: 'Communication', minutes: 45 },
    { title: 'Leadership', minutes: 45 },
    { title: 'Agile Methodology', minutes: 45 },
    { title: 'Growth Mindset', minutes: 45 },
    { title: 'Self-Awareness', minutes: 25 },
    { title: 'Empathy', minutes: 25 },
    { title: 'Critical Thinking', minutes: 25 },
    { title: 'Creative Thinking', minutes: 25 },
    { title: 'Decision-Making', minutes: 25 },
    { title: 'Problem-Solving', minutes: 25 },
    { title: 'Interpersonal Relationships', minutes: 25 },
    { title: 'Coping with Stress', minutes: 25 },
    { title: 'Coping with Emotions', minutes: 25 },
  ],
  project: 'Once the five core modules are done, a project you lead and a mentor reviews: your written work in every module is the evidence, not an automated score.',
  projectTime: 'With a mentor',
}
