/**
 * SEO metadata — one source of truth for both the runtime (SPA navigation)
 * and the build-time prerender script.
 *
 * WHY THIS EXISTS. The app is a client-rendered SPA: every URL serves the same
 * `index.html`, so without this every page shares one title and description,
 * and link previews on WhatsApp/LinkedIn/Slack show the same generic card.
 *
 * CANONICAL HOST. Both `myskills.org.in` and `www.myskills.org.in` currently
 * resolve, which search engines treat as two sites with duplicate content.
 * `SITE_URL` below is the one that counts; `public/.htaccess` 301-redirects the
 * other to it. Change both together if the canonical host ever changes.
 */

import partners from '@/content/partner-pages.json'
import career from '@/content/career-readiness.json'

/** Canonical origin, no trailing slash. Overridable at build time. */
export const SITE_URL = (
  import.meta.env.VITE_SITE_URL ?? 'https://myskills.org.in'
).replace(/\/$/, '')

export const SITE_NAME = 'MySkills'
export const DEFAULT_OG_IMAGE = `${SITE_URL}/og-image.png`

export interface PageSeo {
  title: string
  description: string
  /** Omit to fall back to DEFAULT_OG_IMAGE. */
  image?: string
  /** `noindex` for pages that shouldn't appear in search results. */
  noindex?: boolean
}

/**
 * Metadata per public route.
 *
 * Only routes listed here are indexable. Everything else — the whole signed-in
 * app — is marked noindex at runtime, because those pages are useless to a
 * search visitor (they'd hit a login wall) and dilute crawl budget.
 */
export const PAGE_SEO: Record<string, PageSeo> = {
  '/': {
    title: 'MySkills — Study Online Together: Live Study Rooms for Students',
    description: 'Join a live study room, ask your doubts and get it done together. Plus internships, mentors, study abroad and partner institutions. Free for students.',
  },
  '/courses': {
    title: 'Courses — AI Marketing, Leadership, Entrepreneurship, Data Analytics & Agentic AI | MySkills',
    description:
      'Every MySkills course in one place: a free aptitude test first, short modules with an AI coach, and a project graded by a real mentor. Free to start.',
  },
  '/mentors': {
    title: 'Mentors — Learn from Top Industry Leaders | MySkills',
    description:
      'Learn from top industry leaders in entrepreneurship, AI product development, growth hacking and leadership: live sessions, 1:1 time and a project they grade.',
  },
  '/study-abroad': {
    title: 'Study Abroad — Partner Universities, Applications & Test Prep | MySkills',
    description:
      'Study abroad without the guesswork: partner universities, help with your applications and the tests you need, all in the platform where you learn.',
  },
  '/internships': {
    title: 'Internships for Students — Real Work Experience | MySkills',
    description:
      'Your first internship, hands-on and real: partner companies reviewed by our team, apply with your Global Readiness Score, and get your work signed off.',
  },
  '/agentic-ai': {
    title: 'Agentic AI Course for Students in India: Work Better with AI | MySkills',
    description:
      'Learn to work well with AI assistants and agents: brief them clearly, check what they produce, keep data safe and build a simple AI workflow. 11 hands-on modules on free tools, Indian cases and a mentor-graded project. Free aptitude test.',
  },
  '/data-analytics': {
    title: 'Data Analytics Course for Students in India: SQL, Python & Dashboards | MySkills',
    description:
      'Turn business data into decisions with spreadsheets, SQL, Python, dashboards and AI, on free tools and a real practice dataset. 10 modules and a mentor-graded project. Free aptitude test.',
  },
  '/entrepreneurship': {
    title: 'AI-Powered Entrepreneurship Course for Students in India | MySkills',
    description:
      'Take your business idea from a guess to its first paying customers: 7 modules with AI tools at every step, Indian examples, and a mentor-graded project. Free aptitude test.',
  },
  '/digital-marketing': {
    title: 'Learn AI Marketing Online — Free Practice & Certification | MySkills',
    description:
      'Learn AI marketing online with 1:1 expert mentor support. Practise real business scenarios across SEO, Google and Meta ads, analytics, marketing automation and AI agents, then earn a free certificate.',
  },
  [career.path]: { title: career.seoTitle, description: career.seoDescription },
  '/blog': {
    title: 'MySkills Blog — Learning, Careers and Skills in the Age of AI',
    description:
      'Clear, practical articles on how people learn, how careers are changing and how to build real skills with AI, from the MySkills team.',
  },
  '/login': {
    title: 'Sign in | MySkills',
    description: 'Sign in to MySkills and pick up where you left off.',
    noindex: true,
  },
  '/forgot-password': {
    title: 'Reset your password | MySkills',
    description: 'Request a link to reset your MySkills account password.',
    noindex: true,
  },
  '/reset-password': {
    title: 'Set a new password | MySkills',
    description: 'Set a new password for your MySkills account.',
    noindex: true,
  },
  '/signup': {
    title: 'Create your free account | MySkills',
    description:
      'Create a free MySkills account: join a live study room, ask your doubts and get it done together. Plus internships, mentors and study abroad.',
  },
  // The four partner pages share their words with the page components and
  // the prerender script: src/content/partner-pages.json.
  [partners.mentors.path]: { title: partners.mentors.seoTitle, description: partners.mentors.seoDescription },
  [partners.institutions.path]: { title: partners.institutions.seoTitle, description: partners.institutions.seoDescription },
  [partners.companies.path]: { title: partners.companies.seoTitle, description: partners.companies.seoDescription },
  [partners.hub.path]: { title: partners.hub.seoTitle, description: partners.hub.seoDescription },
  '/privacy': {
    title: 'Privacy Policy | MySkills',
    description: 'What information MySkills collects, how it’s used, and the choices you have about it.',
  },
  '/terms': {
    title: 'Terms of Service | MySkills',
    description: 'The terms that cover your use of MySkills.',
  },
}

/** Routes that belong in the sitemap, with their crawl hints. */
export const SITEMAP_ROUTES: { path: string; changefreq: string; priority: string }[] = [
  { path: '/', changefreq: 'weekly', priority: '1.0' },
  { path: '/courses', changefreq: 'weekly', priority: '0.9' },
  { path: '/entrepreneurship', changefreq: 'weekly', priority: '0.9' },
  { path: '/digital-marketing', changefreq: 'weekly', priority: '0.9' },
  { path: '/career-readiness', changefreq: 'weekly', priority: '0.9' },
  { path: '/signup', changefreq: 'monthly', priority: '0.8' },
  { path: '/blog', changefreq: 'daily', priority: '0.9' },
  { path: '/community', changefreq: 'weekly', priority: '0.8' },
  { path: '/become-a-mentor', changefreq: 'monthly', priority: '0.8' },
  { path: '/become-a-partner-institution', changefreq: 'monthly', priority: '0.8' },
  { path: '/become-an-internship-partner', changefreq: 'monthly', priority: '0.8' },
  { path: '/privacy', changefreq: 'yearly', priority: '0.3' },
  { path: '/terms', changefreq: 'yearly', priority: '0.3' },
]

/** Absolute URL for a path. */
export function absoluteUrl(path: string): string {
  return `${SITE_URL}${path.startsWith('/') ? path : `/${path}`}`
}

/* -- runtime DOM updates --------------------------------------------------- */

function setMeta(selector: string, attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(selector)
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute(attr, key)
    document.head.appendChild(el)
  }
  el.setAttribute('content', content)
}

function setLink(rel: string, href: string) {
  let el = document.head.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`)
  if (!el) {
    el = document.createElement('link')
    el.setAttribute('rel', rel)
    document.head.appendChild(el)
  }
  el.setAttribute('href', href)
}

/**
 * Apply metadata for the current page. Called on every navigation, because in
 * an SPA the document head persists across route changes.
 */
export function applySeo(path: string, override?: Partial<PageSeo>) {
  const base = PAGE_SEO[path]
  // Unlisted paths are signed-in app pages: title them, but keep them out of
  // the index.
  const seo: PageSeo = {
    title: base?.title ?? `${SITE_NAME} — Study Online Together`,
    description: base?.description ?? PAGE_SEO['/'].description,
    noindex: base ? base.noindex : true,
    ...override,
  }

  document.title = seo.title
  const url = absoluteUrl(path)
  const image = seo.image ?? DEFAULT_OG_IMAGE

  setMeta('meta[name="description"]', 'name', 'description', seo.description)
  setLink('canonical', url)

  setMeta('meta[property="og:title"]', 'property', 'og:title', seo.title)
  setMeta('meta[property="og:description"]', 'property', 'og:description', seo.description)
  setMeta('meta[property="og:url"]', 'property', 'og:url', url)
  setMeta('meta[property="og:image"]', 'property', 'og:image', image)
  setMeta('meta[property="og:type"]', 'property', 'og:type', override?.image ? 'article' : 'website')

  setMeta('meta[name="twitter:title"]', 'name', 'twitter:title', seo.title)
  setMeta('meta[name="twitter:description"]', 'name', 'twitter:description', seo.description)
  setMeta('meta[name="twitter:image"]', 'name', 'twitter:image', image)

  setMeta(
    'meta[name="robots"]',
    'name',
    'robots',
    seo.noindex ? 'noindex, nofollow' : 'index, follow, max-image-preview:large',
  )
}
