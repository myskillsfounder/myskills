import type { StudyProgramme } from '@/lib/studyAbroad'

/**
 * What every course page says about its subject, so no course page is ever
 * empty (Paul, 21 Dec 2026: "put information on the course and do it for every
 * course"). It is general to the subject, not to one university: the page says
 * so, and the university's official curriculum has the final word. A course's
 * own `details`, when the team writes them, are shown as well.
 */
export interface CourseGuide {
  /** What a course like this usually covers. */
  subjects: string[]
  /** Who can apply, from India. */
  eligibility: string
  /** Where it leads. */
  leadsTo: string[]
  /** One thing worth knowing before applying, when there is one. */
  goodToKnow?: string
}

type GuideCourse = Pick<StudyProgramme, 'title' | 'category' | 'degree'>

const MASTERS_ELIGIBILITY =
  'A bachelor’s degree, usually in a related subject, with your transcripts. English good enough for a course taught in English: a test score helps, and some universities interview you instead.'

const GUIDES: Record<string, CourseGuide> = {
  medicine: {
    subjects: [
      'Anatomy',
      'Physiology',
      'Biochemistry',
      'Pathology',
      'Pharmacology',
      'Microbiology',
      'Internal medicine',
      'Surgery',
      'Paediatrics',
      'Obstetrics & gynaecology',
      'Hospital rotations',
    ],
    eligibility:
      'Class 12 with Physics, Chemistry and Biology (at least 50%, or 40% for reserved categories), aged 17 by 31 December of the year you join, and a qualifying NEET-UG score. India’s National Medical Commission needs NEET if you want to practise in India later.',
    leadsTo: [
      'Practise in India after the licensing exam (FMGE today, NExT when it starts)',
      'Specialise with an MD or MS',
      'Other countries’ routes, such as USMLE (USA) or PLAB (UK)',
    ],
    goodToKnow:
      'To practise in India, the National Medical Commission’s 2021 rules ask for a course taught in English, of at least 54 months, with a 12-month internship at the same university. Your mentor checks this course against those rules with you.',
  },
  dentistry: {
    subjects: [
      'Dental anatomy',
      'Oral pathology',
      'Dental materials',
      'Prosthodontics',
      'Orthodontics',
      'Periodontics',
      'Oral & maxillofacial surgery',
      'Clinical practice with patients',
    ],
    eligibility:
      'Class 12 with Physics, Chemistry and Biology. If you plan to practise in India, check the Dental Council of India’s rules for foreign degrees before you apply: your mentor goes through them with you.',
    leadsTo: ['Practise as a dentist after the licensing steps where you want to work', 'Specialise with a master’s in a dental speciality'],
  },
  nursing: {
    subjects: [
      'Anatomy & physiology',
      'Fundamentals of nursing',
      'Pharmacology',
      'Adult health nursing',
      'Child health nursing',
      'Mental health nursing',
      'Community health',
      'Hospital placements',
    ],
    eligibility: 'Class 12, usually with Biology, and English good enough for a course taught in English.',
    leadsTo: ['Register as a nurse where you want to work, after its licensing steps', 'A master’s in nursing or a nursing speciality'],
  },
  cyber: {
    subjects: [
      'Programming',
      'Computer networks',
      'Operating systems',
      'Cryptography',
      'Network security',
      'Ethical hacking',
      'Digital forensics',
      'Security operations',
    ],
    eligibility: 'Class 12 with Mathematics, and English good enough for a course taught in English.',
    leadsTo: ['Security analyst, penetration tester or SOC analyst roles', 'A master’s in cyber security or computer science'],
  },
  computing: {
    subjects: [
      'Programming',
      'Data structures & algorithms',
      'Databases',
      'Computer networks',
      'Operating systems',
      'Software engineering',
      'AI & machine learning',
      'Final-year project',
    ],
    eligibility: 'Class 12 with Mathematics, and English good enough for a course taught in English.',
    leadsTo: ['Software developer, data analyst or AI engineer roles', 'A master’s in computer science, data science or AI'],
  },
  engineering: {
    subjects: ['Engineering mathematics', 'Physics', 'Engineering drawing & CAD', 'Core subjects of your branch', 'Laboratory work', 'Final-year project'],
    eligibility: 'Class 12 with Physics and Mathematics, and English good enough for a course taught in English.',
    leadsTo: ['Engineer roles in your branch', 'A master’s in engineering or management'],
  },
  business: {
    subjects: ['Accounting', 'Economics', 'Marketing', 'Finance', 'Management & organisations', 'Business law', 'Business analytics'],
    eligibility: 'Class 12 in any stream, and English good enough for a course taught in English.',
    leadsTo: ['Roles in business, finance, marketing or operations', 'An MBA or a master’s in finance or management'],
  },
  architecture: {
    subjects: ['Design studio', 'History of architecture', 'Building structures', 'Building technology & materials', 'Urban planning', 'CAD & BIM'],
    eligibility: 'Class 12, usually with Mathematics. Some universities ask for a portfolio or a drawing test.',
    leadsTo: ['Architecture and design practices, after the registration steps where you want to work', 'A master’s in architecture or urban design'],
  },
  design: {
    subjects: ['Drawing & visualisation', 'Colour & form', 'Design history', 'Digital design tools', 'Studio projects', 'Your portfolio'],
    eligibility: 'Class 12 in any stream. Many design schools ask for a portfolio.',
    leadsTo: ['Design roles in fashion, interiors, products or graphics', 'A master’s in design'],
  },
  science: {
    subjects: ['Core science subjects', 'Mathematics & statistics', 'Laboratory work', 'Research methods', 'Final-year project'],
    eligibility: 'Class 12 with the science subjects the course builds on, and English good enough for a course taught in English.',
    leadsTo: ['Laboratory, research and industry roles', 'A master’s or a research degree'],
  },
  other: {
    subjects: [],
    eligibility: 'Class 12 for a bachelor’s degree, and English good enough for a course taught in English.',
    leadsTo: ['A master’s in a related subject'],
  },
}

/** The subject guide for a course: cyber security has its own, master's courses their own entry rules. */
export function courseGuide(p: GuideCourse): CourseGuide {
  const key = /cyber/i.test(p.title) ? 'cyber' : (p.category ?? 'other')
  const g = GUIDES[key] ?? GUIDES.other
  if (p.degree === 'master') {
    return { ...g, eligibility: MASTERS_ELIGIBILITY, leadsTo: g.leadsTo.filter((l) => !/^A master/.test(l)).concat('A doctorate (PhD), if you want to research') }
  }
  return g
}

/** Who can apply, one line per kind of degree or subject on a subject's page. */
export interface SubjectGuide {
  subjects: string[]
  eligibility: { who: string; text: string }[]
  leadsTo: string[]
  goodToKnow?: string
}

/**
 * The same guide for a whole subject's page (Study abroad → Nursing), from the
 * courses on it. Master's courses add their own entry rules; the Master's list
 * itself mixes subjects, so it only gets those rules.
 */
export function subjectGuide(filter: string, rows: GuideCourse[]): SubjectGuide {
  const masters = rows.some((p) => p.degree === 'master')
  const masterRule = { who: 'For a master’s', text: MASTERS_ELIGIBILITY }
  if (filter === 'masters') return { subjects: [], eligibility: [masterRule], leadsTo: ['A doctorate (PhD), if you want to research'] }

  const kinds = [...new Map(rows.filter((p) => p.degree !== 'master').map((p) => [p.category ?? 'other', p])).values()]
  const guides = kinds.map((p) => ({ category: p.category ?? 'other', guide: courseGuide(p) }))
  if (guides.length === 0) return { subjects: [], eligibility: masters ? [masterRule] : [], leadsTo: [] }
  const first = guides.length > 1 || masters
  return {
    subjects: [...new Set(guides.flatMap((g) => g.guide.subjects))],
    eligibility: [
      ...guides.map((g) => ({
        who: !first ? '' : guides.length > 1 ? `For ${g.category}` : 'For a first degree',
        text: g.guide.eligibility,
      })),
      ...(masters ? [masterRule] : []),
    ],
    leadsTo: [...new Set(guides.flatMap((g) => g.guide.leadsTo))],
    goodToKnow: guides.find((g) => g.guide.goodToKnow)?.guide.goodToKnow,
  }
}
