import { isIndexable } from "@/lib/seo/indexing"

/**
 * Demo pages and the simulated moderation exist everywhere except the real site.
 * Production is the only deployment with SITE_INDEXING=on. Read at request time.
 */
export const isDemoSite = (): boolean => !isIndexable()

/** Event of the preprod whose review form is open for the demo. */
export const DEMO_REVIEW_EVENT_SLUG = "demo-avis-visiteurs"
