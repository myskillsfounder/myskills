/**
 * Where a visitor (signed out) goes from a link on the app's Home, now that the
 * website's home shows the same slides and doors (Paul, 21 Dec 2026: "make home
 * page like this, with dedicated pages we had from before"): the page's public
 * version, or sign-up where there is none yet.
 */
export function guestPath(to: string): string {
  if (to === '/practice') return '/courses'
  if (to === '/community/mentors') return '/mentors'
  if (to === '/community/internships') return '/internships'
  // A programme's or country's own page needs an account; the visitor's study abroad page lists them all.
  if (to.startsWith('/study-abroad/')) return '/study-abroad'
  if (to === '/study-in-india' || to === '/wellness') return '/signup'
  return to
}
