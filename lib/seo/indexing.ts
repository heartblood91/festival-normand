type IndexingEnv = { SITE_INDEXING?: string; VERCEL_ENV?: string }

/**
 * Whether search engines may index this deployment. Only production opts in, with
 * SITE_INDEXING=on; staging, previews and local runs stay out of the index. Read at
 * request time so one image can serve both. A Vercel production deployment counts
 * too while SITE_INDEXING is unset.
 */
export const isIndexable = (
  env: IndexingEnv = {
    SITE_INDEXING: process.env.SITE_INDEXING,
    VERCEL_ENV: process.env.VERCEL_ENV,
  }
): boolean => {
  const setting = env.SITE_INDEXING?.trim().toLowerCase()
  if (setting) return setting === "on"
  return env.VERCEL_ENV === "production"
}

export const NOINDEX_HEADER = "noindex, nofollow"
