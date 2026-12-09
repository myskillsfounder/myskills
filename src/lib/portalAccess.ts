/**
 * The kinds of partner someone can ask to be, for the "Partner with us"
 * request form (lib/partnerRequests.ts). Partners don't sign up or sign in:
 * the team works with them directly.
 */

export type PortalRole = 'college' | 'consultant' | 'internships' | 'mentor' | 'institutions' | 'wellness' | 'guidance'

/** Where a college is: it decides the desk (Study in India or Study abroad). */
export type PartnerDestination = 'india' | 'abroad'

export interface PortalRoleInfo {
  value: PortalRole
  /** "A mentor": completes "I am…". */
  label: string
  /** "Mentor": a heading. */
  short: string
  /** One line under the heading on the role card. */
  blurb: string
  /** The name field for a company or institution; absent for a person. */
  organisation?: string
  /** What to put in "about you", for this role. */
  introHint: string
  /** What working with MySkills students looks like, for the side panel. */
  perks: string[]
}

/** What someone can ask to be. Same keys as the portal's sections. */
export const PORTAL_ROLES: PortalRoleInfo[] = [
  {
    value: 'college',
    label: 'A college or university',
    short: 'College',
    blurb: 'Reach students who want to study with you, in India or abroad.',
    organisation: 'College or university name',
    introHint: 'The courses you offer, your city and country, and your website.',
    perks: [
      'Your courses shown to students looking to study in India or abroad',
      'The MySkills team handles enquiries and passes on students who are a fit',
      'One person at MySkills to work with',
    ],
  },
  {
    value: 'consultant',
    label: 'An education consultant',
    short: 'Education consultant',
    blurb: 'Work with MySkills to help students choose and join the right college.',
    organisation: 'Consultancy name',
    introHint: 'The countries and colleges you work with, how long you have done it, and your website.',
    perks: [
      'The MySkills team works with you directly',
      'Students’ enquiries about the colleges you work with reach you through the team',
      'One person at MySkills to work with',
    ],
  },
  {
    value: 'internships',
    label: 'A company offering internships',
    short: 'Company',
    blurb: 'Offer internships to students who can show what they’ve done.',
    organisation: 'Company name',
    introHint: 'What the company does, the kinds of roles you could offer, and your website.',
    perks: [
      'Meet students who have practised real scenarios and earned a score',
      'See each student’s Global Readiness Score and certificates',
      'A signed-off internship earns the student points in their score',
    ],
  },
  {
    value: 'mentor',
    label: 'A mentor',
    short: 'Mentor',
    blurb: 'Guide students one to one and vouch for the skills they earn.',
    introHint: 'Your experience, and a LinkedIn link if you have one. It helps us verify you quickly.',
    perks: [
      'See a student’s aptitude report before you say yes',
      'Sessions on your schedule; pause new requests any time',
      'Award skill badges and verify projects with your name on them',
    ],
  },
  {
    value: 'institutions',
    label: 'A training institute',
    short: 'Training institute',
    blurb: 'Be listed for students looking for classroom learning.',
    organisation: 'Institute name',
    introHint: 'The courses you run, your city, and your website or Google listing.',
    perks: [
      'A verified partner listing that students can find',
      'Keep track of the students enrolled with you',
      'Student ratings that build trust with future students',
    ],
  },
  {
    value: 'wellness',
    label: 'A counsellor',
    short: 'Counsellor',
    blurb: 'Support students privately when practice alone can’t fix it.',
    introHint: 'Your qualifications and registration, and how you work with students.',
    perks: [
      'The MySkills team assigns students to you',
      'You log only the date of each session: what you discuss is never recorded',
      'You see a student’s contact details and nothing more',
    ],
  },
  {
    value: 'guidance',
    label: 'A career guide',
    short: 'Career guide',
    blurb: 'Help students work out which track to take and what comes next.',
    introHint: 'Your background in careers or hiring, and a LinkedIn link if you have one.',
    perks: [
      'The MySkills team assigns students to you',
      'See a student’s score, certificates and progress to guide them well',
      'Log each session by date, nothing more',
    ],
  },
]

export const isPortalRole = (v: unknown): v is PortalRole => PORTAL_ROLES.some((r) => r.value === v)

export const roleLabel = (r: PortalRole) => PORTAL_ROLES.find((x) => x.value === r)?.label.replace(/^An? /, '') ?? r
