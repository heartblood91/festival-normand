import type { MetadataRoute } from "next"
import { connection } from "next/server"
import { locales } from "@/lib/i18n/config"
import { isIndexable } from "@/lib/seo/indexing"

const BASE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://pierresenlumieres.fr"

// Per request: the same build serves production and staging.
const robots = async (): Promise<MetadataRoute.Robots> => {
  await connection()
  if (!isIndexable()) return { rules: [{ userAgent: "*", disallow: "/" }] }
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        // Every URL carries its locale prefix, admin included.
        disallow: ["/admin/", "/api/", ...locales.map((locale) => `/${locale}/admin/`)],
      },
    ],
    sitemap: `${BASE_URL}/sitemap.xml`,
  }
}

export default robots
