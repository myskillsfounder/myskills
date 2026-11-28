/**
 * Post-build SEO generation. Run automatically by `npm run build`.
 *
 * Emits into dist/:
 *   robots.txt                     — crawl rules + sitemap pointer
 *   sitemap.xml                    — static routes + every published blog post
 *   index.html                     — landing page, with real meta tags
 *   blog/index.html                — blog listing
 *   blog/<slug>/index.html         — one per post, with the article inlined
 *
 * WHY PRERENDER. The app is a client-rendered SPA: the shipped index.html is an
 * empty <div id="root">. Google can execute JS, but it's a slow second pass —
 * and Bing, LinkedIn, WhatsApp, Slack and most LLM crawlers don't run JS at
 * all. Blog posts are fetched from Supabase in the browser, so to those
 * crawlers every article is a blank page.
 *
 * This writes the title, description, canonical, Open Graph tags and the
 * article body straight into the HTML. React replaces the container contents
 * on mount, so users still get the SPA; crawlers get the content.
 *
 * No headless browser involved — this is string templating over the built
 * shell, which keeps it fast and dependency-free.
 *
 * Requires VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY in the environment (the
 * same public values the app uses). If they're missing or the fetch fails, the
 * script still writes the static routes and warns — a broken build is worse
 * than a sitemap that's missing blog posts.
 */
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
// Same OUT_DIR the build used (vite.config.ts), so the prerendered pages land
// next to the bundle they belong to.
const DIST = join(ROOT, process.env.OUT_DIR ?? 'dist')

/**
 * Minimal .env loader, mirroring Vite's own precedence for this build's mode.
 *
 * WHY THIS EXISTS: `vite build` loads .env files into `import.meta.env` for
 * the bundled app, but that never touches `process.env` for the plain Node
 * process that runs next as part of `npm run build`. Without this, a value
 * that's genuinely set in `.env` is invisible here -- which is why the
 * sitemap silently dropped every blog post even though the running app was
 * talking to Supabase just fine.
 *
 * Precedence, low to high (matches Vite): .env < .env.[mode] < .env.local <
 * .env.[mode].local < a real, already-exported process.env value.
 */
function parseEnvFile(path, into) {
  if (!existsSync(path)) return
  for (const line of readFileSync(path, 'utf8').split('\n')) {
    const t = line.trim()
    if (!t || t.startsWith('#')) continue
    const eq = t.indexOf('=')
    if (eq === -1) continue
    const key = t.slice(0, eq).trim()
    let value = t.slice(eq + 1).trim()
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1)
    }
    into[key] = value
  }
}

function loadEnv(mode) {
  const fromFiles = {}
  for (const file of ['.env', `.env.${mode}`, '.env.local', `.env.${mode}.local`]) {
    parseEnvFile(join(ROOT, file), fromFiles)
  }
  // Real environment variables (already exported before this process ran)
  // always win over anything read from a file, same as Vite.
  return { ...fromFiles, ...process.env }
}

const env = loadEnv(process.env.NODE_ENV === 'development' ? 'development' : 'production')

const SITE_URL = (env.VITE_SITE_URL ?? 'https://myskills.org.in').replace(/\/$/, '')
const SITE_NAME = 'MySkills'
const OG_IMAGE = `${SITE_URL}/og-image.png`

// No fallback URL here on purpose -- this used to default to the old
// self-hosted instance, which is retired. A missing value should produce a
// clear warning and an empty post list, not a silent request to a dead host.
const SUPABASE_URL = (env.VITE_SUPABASE_URL ?? '').replace(/\/$/, '')
const SUPABASE_ANON_KEY = env.VITE_SUPABASE_ANON_KEY ?? ''

/* Keep in sync with PAGE_SEO / SITEMAP_ROUTES in src/lib/seo.ts. */
const STATIC_PAGES = [
  {
    path: '/',
    changefreq: 'weekly',
    priority: '1.0',
    title: 'MySkills — Study Online Together: Live Study Rooms for Students',
    description: 'Join a live study room, ask your doubts and get it done together. Plus internships, mentors, study abroad and partner institutions. Free for students.',
  },
  {
    path: '/courses',
    changefreq: 'weekly',
    priority: '0.9',
    title: 'Courses — Digital Marketing, Leadership, Entrepreneurship, Data Analytics & Agentic AI | MySkills',
    description:
      'Every MySkills course in one place: a free aptitude test first, short modules with an AI coach, and a project graded by a real mentor. Free to start.',
  },
  {
    path: '/mentors',
    changefreq: 'weekly',
    priority: '0.8',
    title: 'Mentors — Learn from Top Industry Leaders | MySkills',
    description:
      'Learn from top industry leaders in entrepreneurship, AI product development, growth hacking and leadership: live sessions, 1:1 time and a project they grade.',
  },
  {
    path: '/study-abroad',
    changefreq: 'weekly',
    priority: '0.8',
    title: 'Study Abroad — Partner Universities, Applications & Test Prep | MySkills',
    description:
      'Study abroad without the guesswork: partner universities, help with your applications and the tests you need, all in the platform where you learn.',
  },
  {
    path: '/internships',
    changefreq: 'weekly',
    priority: '0.8',
    title: 'Internships for Students — Real Work Experience | MySkills',
    description:
      'Your first internship, hands-on and real: partner companies reviewed by our team, apply with your Global Readiness Score, and get your work signed off.',
  },
  {
    path: '/agentic-ai',
    changefreq: 'weekly',
    priority: '0.9',
    title: 'Agentic AI Course for Students in India: Work Better with AI | MySkills',
    description:
      'Learn to work well with AI assistants and agents: brief them clearly, check what they produce, keep data safe and build a simple AI workflow. 11 hands-on modules on free tools, Indian cases and a mentor-graded project. Free aptitude test.',
  },
  {
    path: '/data-analytics',
    changefreq: 'weekly',
    priority: '0.9',
    title: 'Data Analytics Course for Students in India: SQL, Python & Dashboards | MySkills',
    description:
      'Turn business data into decisions with spreadsheets, SQL, Python, dashboards and AI, on free tools and a real practice dataset. 10 modules and a mentor-graded project. Free aptitude test.',
  },
  {
    path: '/entrepreneurship',
    changefreq: 'weekly',
    priority: '0.9',
    title: 'AI-Powered Entrepreneurship Course for Students in India | MySkills',
    description:
      'Take your business idea from a guess to its first paying customers: 7 modules with AI tools at every step, Indian examples, and a mentor-graded project. Free aptitude test.',
  },
  {
    path: '/digital-marketing',
    changefreq: 'weekly',
    priority: '0.9',
    title: 'Learn Digital Marketing Online — Free Practice & Certification | MySkills',
    description:
      'Learn digital marketing online with 1:1 expert mentor support. Practice real-world scenarios across SEO, Google Ads, Meta Ads and analytics, then earn a free certificate.',
  },
  {
    path: '/career-readiness',
    changefreq: 'weekly',
    priority: '0.9',
    title: 'Global Leadership Programme: Learn with AI & Mentors | MySkills',
    description:
      'Learn goal setting, communication, leadership, agile and growth mindset in five short modules. Practise with an AI coach and get mentor feedback. Free to start.',
  },
  {
    path: '/signup',
    changefreq: 'monthly',
    priority: '0.8',
    title: 'Create your free account | MySkills',
    description:
      'Create a free MySkills account: join a live study room, ask your doubts and get it done together. Plus internships, mentors and study abroad.',
  },
  {
    path: '/blog',
    changefreq: 'daily',
    priority: '0.9',
    title: 'MySkills Blog — Learning, Careers and Skills in the Age of AI',
    description:
      'Clear, practical articles on how people learn, how careers are changing and how to build real skills with AI, from the MySkills team.',
  },
  {
    path: '/community',
    changefreq: 'weekly',
    priority: '0.7',
    title: 'Partner with MySkills | Community',
    description:
      'Mentor a student, host an intern, or bring your institution on board. Every way to partner with MySkills — apply in a few minutes.',
  },
  {
    path: '/become-a-mentor',
    changefreq: 'monthly',
    priority: '0.6',
    title: 'Become a mentor | MySkills',
    description:
      'Help students across India build real digital marketing skills. Apply to mentor on MySkills — no account needed, just a few minutes.',
  },
  {
    path: '/become-a-partner-institution',
    changefreq: 'monthly',
    priority: '0.6',
    title: 'Partner your institution with MySkills',
    description:
      'Run digital marketing courses or training programs? Apply to be a verified MySkills partner institution and reach students looking for classroom learning.',
  },
  {
    path: '/become-an-internship-partner',
    changefreq: 'monthly',
    priority: '0.6',
    title: 'Offer internships through MySkills',
    description:
      'Hire from a pipeline of students who’ve already practised real scenarios and earned a score. Tell us what internship roles your company is offering.',
  },
  {
    path: '/privacy',
    changefreq: 'yearly',
    priority: '0.3',
    title: 'Privacy Policy | MySkills',
    description: 'What information MySkills collects, how it’s used, and the choices you have about it.',
  },
  {
    path: '/terms',
    changefreq: 'yearly',
    priority: '0.3',
    title: 'Terms of Service | MySkills',
    description: 'The terms that cover your use of MySkills.',
  },
]

/* The partner pages' words come from one file, shared with the React pages
 * (src/content/partner-pages.json), so the prerendered text and the visible
 * text can't drift apart. */
const PARTNERS = JSON.parse(readFileSync(join(ROOT, 'src/content/partner-pages.json'), 'utf8'))
/* Likewise the Global Leadership Programme page (src/content/career-readiness.json). */
const CAREER = JSON.parse(readFileSync(join(ROOT, 'src/content/career-readiness.json'), 'utf8'))
{
  const page = STATIC_PAGES.find((p) => p.path === CAREER.path)
  if (page) {
    page.title = CAREER.seoTitle
    page.description = CAREER.seoDescription
  }
}
for (const key of ['hub', 'mentors', 'institutions', 'companies']) {
  const page = STATIC_PAGES.find((p) => p.path === PARTNERS[key].path)
  if (page) {
    page.title = PARTNERS[key].seoTitle
    page.description = PARTNERS[key].seoDescription
    page.priority = '0.8'
  }
}

/**
 * Signed-in app routes. Listed so the intent is explicit, never emitted.
 *
 * /community is NOT here even though it's auth-gated for part of its
 * audience: its index page is a public marketing page for signed-out
 * visitors (see routes/community/index.tsx), so it belongs in the sitemap
 * above, not disallowed. /community/mentors — the actually-private sub-page —
 * has no dedicated meta of its own and is correctly left out of both lists,
 * same as every other unlisted app route.
 */
const PRIVATE_ROUTES = [
  '/dashboard', '/practice', '/profile', '/certificate', '/wellness',
  '/feedback', '/games', '/learning', '/internships',
  '/resources', '/tests', '/onboarding', '/assessment', '/login',
  '/forgot-password', '/reset-password',
]

const esc = (s = '') =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/* -- data ------------------------------------------------------------------ */

async function fetchPosts() {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    const missing = [!SUPABASE_URL && 'VITE_SUPABASE_URL', !SUPABASE_ANON_KEY && 'VITE_SUPABASE_ANON_KEY']
      .filter(Boolean)
      .join(' and ')
    console.warn(`[seo] ${missing} not set — sitemap will omit blog posts.`)
    return []
  }
  const url =
    `${SUPABASE_URL}/rest/v1/blog_posts` +
    `?select=slug,title,description,content,thumbnail_url,published_at,updated_at` +
    `&status=eq.published&order=published_at.desc`
  try {
    const res = await fetch(url, {
      headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` },
    })
    if (!res.ok) throw new Error(`${res.status} ${res.statusText}`)
    return await res.json()
  } catch (err) {
    console.warn(`[seo] Could not fetch blog posts (${err.message}) — sitemap will omit them.`)
    return []
  }
}

/* -- partner pages: prerendered text + structured data --------------------- */

const list = (items) => `<ul>${items.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`
const faqHtml = (faqs) =>
  `<h2>Questions</h2>${faqs.map((f) => `<h3>${esc(f.q)}</h3><p>${esc(f.a)}</p>`).join('')}`

/** Plain semantic HTML of a partner landing page — the same words the React
 *  page renders, for crawlers that don't run JavaScript. React replaces it on
 *  mount, so visitors never see this copy. */
function partnerBodyHtml(p) {
  return `<main>
<nav aria-label="Breadcrumb"><a href="/">Home</a> › <a href="/community">Partner with MySkills</a> › ${esc(p.eyebrow.replace(/^For /, ''))}</nav>
<h1>${esc(p.h1)}</h1><p>${esc(p.intro)}</p>
<h2>${esc(p.benefitsTitle)}</h2><ul>${p.benefits.map((b) => `<li><h3>${esc(b.title)}</h3><p>${esc(b.body)}</p></li>`).join('')}</ul>
<h2>${esc(p.stepsTitle)}</h2><ol>${p.steps.map((x) => `<li><h3>${esc(x.title)}</h3><p>${esc(x.body)}</p></li>`).join('')}</ol>
<h2>${esc(p.lookingForTitle)}</h2>${list(p.lookingFor)}
${faqHtml(p.faqs)}
<p><a href="#apply">${esc(p.cta)}</a></p>
</main>`
}

/** The hub: an intro, the ways to partner, each linking to its page (or the sign-up, for those with no page). */
function hubBodyHtml(hub) {
  return `<main>
<h1>${esc(hub.h1)} ${esc(hub.h1Accent)}</h1><p>${esc(hub.intro)}</p>
${hub.sections
  .map(
    (sec) =>
      `<section id="${esc(sec.anchor)}"><h2>${esc(sec.title)}</h2><p>${esc(sec.summary)}</p>${list(sec.bullets)}<p><a href="${PARTNERS[sec.key]?.path ?? '/community-portal/signup'}">${esc(sec.cta)}</a></p></section>`,
  )
  .join('')}
<section><h2>${esc(hub.proofTitle)}</h2><p>${esc(hub.proofIntro)}</p><ul>${hub.proof.map((x) => `<li><h3>${esc(x.title)}</h3><p>${esc(x.body)}</p></li>`).join('')}</ul></section>
<section><h2>${esc(hub.howTitle)}</h2><ol>${hub.howSteps.map((x) => `<li><h3>${esc(x.title)}</h3><p>${esc(x.body)}</p></li>`).join('')}</ol></section>
${faqHtml(hub.faqs)}
<p><a href="/community-portal/signup">${esc(hub.primaryCta)}</a></p>
</main>`
}

/** WebPage + BreadcrumbList + FAQPage. The questions are all visible on the
 *  page, which is what Google requires of FAQ markup. */
function partnerJsonLd({ page, url, name, crumb, faqs }) {
  const crumbs = [{ name: 'Home', url: `${SITE_URL}/` }]
  if (crumb) crumbs.push({ name: 'Partner with MySkills', url: `${SITE_URL}/community` }, { name: crumb, url })
  else crumbs.push({ name: 'Partner with MySkills', url })
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        '@id': url,
        url,
        name,
        description: page.seoDescription,
        isPartOf: { '@type': 'WebSite', name: SITE_NAME, url: SITE_URL },
        publisher: { '@type': 'Organization', name: SITE_NAME, url: SITE_URL },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: crumbs.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, item: c.url })),
      },
      {
        '@type': 'FAQPage',
        mainEntity: faqs.map((f) => ({
          '@type': 'Question',
          name: f.q,
          acceptedAnswer: { '@type': 'Answer', text: f.a },
        })),
      },
    ],
  }
}

/** Global Leadership Programme: the page's text, and Course + breadcrumb data. */
function careerReadinessExtras() {
  const url = `${SITE_URL}${CAREER.path}`
  const bodyHtml = `<main>
<nav aria-label="Breadcrumb"><a href="/">Home</a> › ${esc(CAREER.name)}</nav>
<h1>${esc(CAREER.name)}</h1><p>${esc(CAREER.tagline)}</p><p>${esc(CAREER.intro)}</p>
<h2>${esc(CAREER.insideTitle)}</h2><p>${esc(CAREER.insideIntro)}</p>
<ol>${CAREER.modules
    .map((m) => `<li><h3>${esc(m.title)}</h3><p>${esc(m.body)}</p><p>${esc(m.ai)}</p></li>`)
    .join('')}</ol>
<h2>${esc(CAREER.outcomesTitle)}</h2>${list(CAREER.outcomes)}
<p><a href="/signup">Create a free account to start</a></p>
</main>`
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Course',
        '@id': url,
        url,
        name: CAREER.name,
        description: CAREER.seoDescription,
        inLanguage: 'en',
        isAccessibleForFree: true,
        provider: { '@type': 'Organization', name: SITE_NAME, url: SITE_URL },
        // "Five short modules, about four hours" is what the page itself says.
        hasCourseInstance: { '@type': 'CourseInstance', courseMode: 'online', courseWorkload: 'PT4H' },
        teaches: CAREER.modules.map((m) => m.title),
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
          { '@type': 'ListItem', position: 2, name: CAREER.name, item: url },
        ],
      },
    ],
  }
  return { [CAREER.path]: { bodyHtml, jsonLd } }
}

/** path -> { bodyHtml, jsonLd } for the four partner pages. */
function partnerPageExtras() {
  const out = {}
  const hub = PARTNERS.hub
  out[hub.path] = {
    bodyHtml: hubBodyHtml(hub),
    jsonLd: partnerJsonLd({ page: hub, url: `${SITE_URL}${hub.path}`, name: hub.seoTitle, faqs: hub.faqs }),
  }
  for (const key of ['mentors', 'institutions', 'companies']) {
    const p = PARTNERS[key]
    const crumb = { mentors: 'Mentors', institutions: 'Partner institutions', companies: 'Internship partners' }[key]
    out[p.path] = {
      bodyHtml: partnerBodyHtml(p),
      jsonLd: partnerJsonLd({ page: p, url: `${SITE_URL}${p.path}`, name: p.seoTitle, crumb, faqs: p.faqs }),
    }
  }
  return out
}

/* -- sitemap + robots ------------------------------------------------------ */

function buildSitemap(posts) {
  const today = new Date().toISOString().slice(0, 10)

  const urls = [
    ...STATIC_PAGES.map(
      (p) => `  <url>
    <loc>${SITE_URL}${p.path === '/' ? '/' : p.path}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>${p.changefreq}</changefreq>
    <priority>${p.priority}</priority>
  </url>`,
    ),
    ...posts.map((p) => {
      const lastmod = (p.updated_at ?? p.published_at ?? '').slice(0, 10) || today
      return `  <url>
    <loc>${SITE_URL}/blog/${esc(p.slug)}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.7</priority>
  </url>`
    }),
  ]

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join('\n')}
</urlset>
`
}

function buildRobots() {
  return `# ${SITE_NAME} — https://www.robotstxt.org/robotstxt.html
User-agent: *
Allow: /

# The signed-in app pages (/practice, /dashboard and so on) are NOT listed
# here on purpose. Each one is served with a "noindex" tag, and Google can
# only see that tag if it is allowed to fetch the page. Blocking them here
# kept them out of the crawl but left their bare URLs showing in results.

# Never index bare asset bundles.
Disallow: /assets/

Sitemap: ${SITE_URL}/sitemap.xml
`
}

/* -- prerendered HTML ------------------------------------------------------ */

/**
 * Post bodies are authored as raw HTML in /admin/blog (src/lib/admin.ts —
 * "HTML — it's injected directly into the page"), not Markdown. This used to
 * run content through a Markdown-to-HTML converter, which just HTML-escaped
 * every real tag into literal, visible text in the prerendered output — a
 * silent bug that only started to matter once these prerendered pages were
 * actually reachable (see the nginx fix that made that true).
 *
 * Same allowlist-style defense-in-depth as sanitizeBlogHtml in
 * src/lib/blog.ts, reimplemented with regex here since this runs in plain
 * Node with no DOMParser — not worth a DOM-emulation dependency for a build
 * script. Less bullet-proof than a real parser against adversarial markup,
 * but this is a second layer behind RLS-gated admin-only writes and the
 * client's own DOMParser-based sanitizer, which is what users actually see
 * once React mounts and replaces this content.
 */
function sanitizeHtmlForPrerender(html = '') {
  let out = html
  // Strip dangerous elements, tags and contents alike.
  out = out.replace(
    /<(script|style|iframe|object|embed|form|input|button|textarea|select|link|meta|base|svg|math)\b[\s\S]*?<\/\1\s*>/gi,
    '',
  )
  out = out.replace(
    /<\/?(script|style|iframe|object|embed|form|input|button|textarea|select|link|meta|base|svg|math)\b[^>]*>/gi,
    '',
  )
  // Strip event handler attributes and inline styles.
  out = out.replace(/\s(on\w+|style)\s*=\s*"[^"]*"/gi, '')
  out = out.replace(/\s(on\w+|style)\s*=\s*'[^']*'/gi, '')
  // Neutralize javascript: URLs.
  out = out.replace(/\s(href|src)\s*=\s*"\s*javascript:[^"]*"/gi, '')
  out = out.replace(/\s(href|src)\s*=\s*'\s*javascript:[^']*'/gi, '')
  return out
}

/**
 * The head for a signed-in app page: the shell, marked noindex. The app pages
 * used to be blocked in robots.txt instead, which stops Google reading a page
 * but not listing its URL — /practice was showing in results with no
 * description and a login wall behind it. Served like this, Google can fetch
 * the page, read the tag and drop it. React replaces these tags when the app
 * mounts, and lib/seo.ts keeps app pages noindex at runtime too.
 */
function noindexHead(path) {
  return `    <title>${SITE_NAME}</title>
    <meta name="robots" content="noindex, nofollow" />
    <link rel="canonical" href="${SITE_URL}${path}" />`
}

function head({ title, description, url, image, type = 'website', jsonLd }) {
  return `    <title>${esc(title)}</title>
    <meta name="description" content="${esc(description)}" />
    <link rel="canonical" href="${url}" />
    <meta name="robots" content="index, follow, max-image-preview:large" />
    <meta property="og:site_name" content="${SITE_NAME}" />
    <meta property="og:type" content="${type}" />
    <meta property="og:title" content="${esc(title)}" />
    <meta property="og:description" content="${esc(description)}" />
    <meta property="og:url" content="${url}" />
    <meta property="og:image" content="${image}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${esc(title)}" />
    <meta name="twitter:description" content="${esc(description)}" />
    <meta name="twitter:image" content="${image}" />
${jsonLd ? `    <script type="application/ld+json">${JSON.stringify(jsonLd)}</script>` : ''}`
}

/* -- crawlable bodies -------------------------------------------------------
 * Google renders JavaScript late, and Bing, link previews and most AI crawlers
 * don't at all: to them a head-only page was an empty <div id="root"> with no
 * text and no links, the home page included. Every public page now carries its
 * own heading and description (the same words as its meta tags, so nothing to
 * drift) and the site's main links, so a crawler can read it and walk on. */

/** The site's main public pages, linked from every prerendered page. */
const SITE_LINKS = [
  ['/', 'Home'],
  ['/signup', 'Study Online'],
  ['/courses', 'Courses'],
  ['/internships', 'Internships'],
  ['/mentors', 'Mentors'],
  ['/study-abroad', 'Study abroad'],
  ['/become-a-partner-institution', 'For institutions'],
  ['/community', 'Partner With Us'],
  ['/blog', 'Blog'],
]

/** The four course pages, in the footer's order. */
const COURSE_PATHS = ['/digital-marketing', '/career-readiness', '/entrepreneurship', '/data-analytics', '/agentic-ai']

function siteNavHtml() {
  return `<nav aria-label="MySkills"><ul>${SITE_LINKS.map(([href, label]) => `<li><a href="${href}">${esc(label)}</a></li>`).join('')}</ul></nav>`
}

/** "Mentors — Learn from…| MySkills" -> "Mentors". */
const pageHeading = (title) => title.split(/ \| | — |: /)[0]

function courseListHtml() {
  return `<ul>${COURSE_PATHS.map((path) => STATIC_PAGES.find((p) => p.path === path))
    .filter(Boolean)
    .map((c) => `<li><h3><a href="${c.path}">${esc(pageHeading(c.title))}</a></h3><p>${esc(c.description)}</p></li>`)
    .join('')}</ul>`
}

/** A head-only page's body: its heading, its description, and the way on. */
function simpleBodyHtml(page) {
  const courses = page.path === '/courses' ? courseListHtml() : ''
  const start = page.path === '/signup' ? '' : '<p><a href="/signup">Study Online, free for students</a></p>'
  return `<main><h1>${esc(pageHeading(page.title))}</h1><p>${esc(page.description)}</p>${courses}${start}</main>${siteNavHtml()}`
}

/** The front door (src/components/landing/FrontDoor.tsx): keep its words in step. */
const FRONT_DOOR_CARDS = [
  ['/internships', 'Internships', 'Your first internship with a partner company: hands-on, real experience.'],
  ['/mentors', 'Mentors', '1:1 and group sessions with industry experts who guide your next step.'],
  ['/become-a-partner-institution', 'Institutions', 'Colleges and schools partner with MySkills to support their students.'],
  ['/study-abroad', 'Study Abroad', 'Guidance on partner universities, applications and test prep.'],
]

function homeBodyHtml() {
  return `<main><h1>Study online with the biggest online community of learners</h1>
<p>AI is changing every career. We help you keep up.</p>
<p>Join a live study room, ask your doubts, and get it done together.</p>
<p><a href="/signup">Study Online</a></p>
<h2>Plus the support every student gets</h2><ul>${FRONT_DOOR_CARDS.map(([href, title, body]) => `<li><h3><a href="${href}">${esc(title)}</a></h3><p>${esc(body)}</p></li>`).join('')}</ul>
<h2>Courses</h2>${courseListHtml()}</main>${siteNavHtml()}`
}

/**
 * Swap the shell's head/body for page-specific content.
 *
 * The prerendered markup goes *inside* #root. React clears the container when
 * it mounts, so users see the real app and crawlers see the content — no
 * cloaking: the text is the page's own.
 *
 * While the app loads it is invisible, though: on a phone the unstyled text
 * flashed up before the app replaced it and looked like code. If the app never
 * mounts (no JavaScript), it shows after a few seconds, so the page is never
 * left blank.
 */
function renderPage(shell, { headHtml, bodyHtml }) {
  let out = shell

  // Strip EVERY SEO tag the shell carries before injecting the page's own.
  // Without this the output ends up with two <title>s and two canonicals, and
  // a crawler is free to believe the wrong one — which would point every blog
  // post at the homepage.
  const strip = [
    /\n?[^\S\n]*<title>[\s\S]*?<\/title>/gi,
    /\n?[^\S\n]*<meta\s+name="description"[\s\S]*?\/?>/gi,
    /\n?[^\S\n]*<meta\s+name="robots"[\s\S]*?\/?>/gi,
    /\n?[^\S\n]*<link\s+rel="canonical"[\s\S]*?\/?>/gi,
    /\n?[^\S\n]*<meta\s+property="og:[\s\S]*?\/?>/gi,
    /\n?[^\S\n]*<meta\s+name="twitter:[\s\S]*?\/?>/gi,
  ]
  for (const re of strip) out = out.replace(re, '')

  // Also drop any HTML comments left dangling around the removed tags.
  out = out.replace(/\n?[^\S\n]*<!--[\s\S]*?-->/g, '')

  out = out.replace('</head>', `${headHtml}\n  </head>`)

  if (bodyHtml) {
    out = out.replace(
      '</head>',
      `  <style>.seo-prerender{visibility:hidden;animation:seo-show 0s 4s forwards}@keyframes seo-show{to{visibility:visible}}</style>\n  </head>`,
    )
    out = out.replace('<div id="root"></div>', `<div id="root"><div class="seo-prerender">${bodyHtml}</div></div>`)
  }
  return out
}

function write(relPath, contents) {
  const full = join(DIST, relPath)
  mkdirSync(dirname(full), { recursive: true })
  writeFileSync(full, contents, 'utf8')
}

/* -- main ------------------------------------------------------------------ */

async function main() {
  const shellPath = join(DIST, 'index.html')
  if (!existsSync(shellPath)) {
    console.error('[seo] dist/index.html not found — run vite build first.')
    process.exit(1)
  }
  const shell = readFileSync(shellPath, 'utf8')
  const posts = await fetchPosts()

  write('robots.txt', buildRobots())
  write('sitemap.xml', buildSitemap(posts))

  // Landing page: metadata + Organization/WebSite structured data.
  const home = STATIC_PAGES.find((p) => p.path === '/')
  write(
    'index.html',
    renderPage(shell, {
      headHtml: head({
        title: home.title,
        description: home.description,
        url: `${SITE_URL}/`,
        image: OG_IMAGE,
        jsonLd: {
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'EducationalOrganization',
              '@id': `${SITE_URL}/#organization`,
              name: SITE_NAME,
              url: SITE_URL,
              logo: `${SITE_URL}/favicon.png`,
              description: home.description,
            },
            {
              '@type': 'WebSite',
              '@id': `${SITE_URL}/#website`,
              name: SITE_NAME,
              url: SITE_URL,
              inLanguage: 'en-IN',
              publisher: { '@id': `${SITE_URL}/#organization` },
            },
          ],
        },
      }),
      bodyHtml: homeBodyHtml(),
    }),
  )

  // Signed-in app pages: the plain shell with a noindex tag (see noindexHead).
  for (const route of PRIVATE_ROUTES) {
    write(`${route.slice(1)}/index.html`, renderPage(shell, { headHtml: noindexHead(route) }))
  }

  const blog = STATIC_PAGES.find((p) => p.path === '/blog')
  write(
    'blog/index.html',
    renderPage(shell, {
      headHtml: head({
        title: blog.title,
        description: blog.description,
        url: `${SITE_URL}/blog`,
        image: OG_IMAGE,
      }),
      bodyHtml: posts.length
        ? `<main><h1>${esc(blog.title)}</h1><ul>${posts
            .map(
              (p) =>
                `<li><a href="/blog/${esc(p.slug)}">${esc(p.title)}</a> — ${esc(p.description)}</li>`,
            )
            .join('')}</ul></main>`
        : '',
    }),
  )

  for (const p of posts) {
    const url = `${SITE_URL}/blog/${p.slug}`
    write(
      `blog/${p.slug}/index.html`,
      renderPage(shell, {
        headHtml: head({
          title: `${p.title} | ${SITE_NAME}`,
          description: p.description,
          url,
          image: p.thumbnail_url || OG_IMAGE,
          type: 'article',
          jsonLd: {
            '@context': 'https://schema.org',
            '@type': 'BlogPosting',
            headline: p.title,
            description: p.description,
            image: p.thumbnail_url || OG_IMAGE,
            datePublished: p.published_at,
            dateModified: p.updated_at ?? p.published_at,
            mainEntityOfPage: url,
            publisher: { '@type': 'Organization', name: SITE_NAME, url: SITE_URL },
          },
        }),
        bodyHtml: `<article><h1>${esc(p.title)}</h1><p>${esc(p.description)}</p>${sanitizeHtmlForPrerender(
          p.content,
        )}</article>`,
      }),
    )
  }

  // Every other public static page (signup, community, become-a-mentor,
  // privacy, terms) has its own title/description in STATIC_PAGES but never
  // got its own prerendered file — home and blog were the only two. Without
  // one, a non-JS crawler requesting any of these URLs falls through to
  // dist/index.html (the SPA's static-file-serving fallback for unmatched
  // paths) and sees the HOMEPAGE's title, description and canonical tag —
  // the same duplicate-content bug the blog prerender fix addressed, just
  // for these pages instead. Head metadata only, no bodyHtml: unlike blog
  // posts these are ordinary marketing pages whose real content is better
  // left to the client render, and duplicating five different page layouts
  // as hand-templated static HTML here isn't worth the maintenance drift.
  const otherStaticPages = STATIC_PAGES.filter((p) => p.path !== '/' && p.path !== '/blog')
  // The four partner pages are the exception to "head only": they're the pages
  // people land on from search, so they carry their real text and structured
  // data too (see partnerPageExtras).
  const extras = { ...partnerPageExtras(), ...careerReadinessExtras() }
  for (const page of otherStaticPages) {
    const extra = extras[page.path]
    write(
      `${page.path.slice(1)}/index.html`,
      renderPage(shell, {
        headHtml: head({
          title: page.title,
          description: page.description,
          url: `${SITE_URL}${page.path}`,
          image: OG_IMAGE,
          jsonLd: extra?.jsonLd,
        }),
        bodyHtml: extra?.bodyHtml ?? simpleBodyHtml(page),
      }),
    )
  }

  console.log(
    `[seo] wrote robots.txt, sitemap.xml (${STATIC_PAGES.length + posts.length} urls), ` +
      `and ${posts.length + 2 + otherStaticPages.length} prerendered pages -> ${SITE_URL}`,
  )
}

main()
