import type { Locale } from "./config"

const LOCALE_PREFIX = /^\/(fr|en)(?=[/?#]|$)/

/**
 * Editor content links to site pages with a locale prefix ("/fr/inscription"). On the other
 * language the visitor must stay in their language, so the prefix follows the active locale.
 */
export const localizeHref = (href: string | undefined, locale: Locale): string | undefined =>
  href && LOCALE_PREFIX.test(href) ? href.replace(LOCALE_PREFIX, `/${locale}`) : href
