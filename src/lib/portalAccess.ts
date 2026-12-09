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
      'Your courses in front of students planning where to study',
      'Listed alongside other colleges and edtech brands',
      'The MySkills team handles enquiries and sends you students who fit',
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
      'Reach students choosing a college in India or abroad',
      'Your brand alongside other edtech brands on MySkills',
      'The MySkills team works with you directly',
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
      'Meet students who have practised and earned a score',
      'See each student’s Global Readiness Score and certificates',
      'The MySkills team screens applicants, so you see a shortlist',
    ],
  },
  {
    value: 'mentor',
    label: 'A mentor',
    short: 'Mentor',
    blurb: 'Guide students to a better future.',
    introHint: 'Your experience, and a LinkedIn link if you have one. It helps us verify you quickly.',
    perks: [
      'Your profile in front of students looking for guidance',
      'Guide them through sessions, live classes and project reviews',
      'The MySkills team arranges everything around you',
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
      'A listing students find on MySkills',
      'Your institute alongside other edtech brands',
      'Student ratings that build trust',
    ],
  },
  {
    value: 'wellness',
    label: 'A counsellor',
    short: 'Counsellor',
    blurb: 'Support students privately when practice alone can’t fix it.',
    introHint: 'Your qualifications and registration, and how you work with students.',
    perks: [
      'The MySkills team brings students to you',
      'What you discuss stays private',
      'The MySkills team works with you directly',
    ],
  },
  {
    value: 'guidance',
    label: 'A career guide',
    short: 'Career guide',
    blurb: 'Help students work out which track to take and what comes next.',
    introHint: 'Your background in careers or hiring, and a LinkedIn link if you have one.',
    perks: [
      'The MySkills team brings students to you',
      'See a student’s score and progress to guide them well',
      'The MySkills team works with you directly',
    ],
  },
]

export const isPortalRole = (v: unknown): v is PortalRole => PORTAL_ROLES.some((r) => r.value === v)

export const roleLabel = (r: PortalRole) => PORTAL_ROLES.find((x) => x.value === r)?.label.replace(/^An? /, '') ?? r
