import { createFileRoute } from '@tanstack/react-router'
import { MarketplaceStreet } from '@/components/street/MarketplaceStreet'

/**
 * A prototype of the new signed-out site (Paul, 21 Dec 2026): a student walks
 * the marketplace street. Linked from nowhere and left out of the search index
 * (lib/seo.ts noindexes pages it does not list) until Paul decides.
 */
export const Route = createFileRoute('/explore')({
  component: MarketplaceStreet,
})
