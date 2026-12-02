import type { Metadata } from "next"
import { defaultLocale, locales } from "@/lib/i18n/config"

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://pierresenlumieres.fr"

/**
 * Canonical URL of a page in its language, plus its translations. Query strings
 * (filters, search) are left out so filtered lists point to the list itself.
 */
export const localeAlternates = (locale: string, path = ""): Metadata["alternates"] => ({
  canonical: `${SITE_URL}/${locale}${path}`,
  languages: {
    ...Object.fromEntries(locales.map((code) => [code, `${SITE_URL}/${code}${path}`])),
    "x-default": `${SITE_URL}/${defaultLocale}${path}`,
  },
})
