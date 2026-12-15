import type { Locale } from "@/lib/i18n/config"
import { EMPTY_SKIN_TEXTS, type SkinTexts } from "@/lib/skins/texts"

/**
 * Default texts live with the skin so that removing its folder removes them too.
 * Editors override them from the theme form ("Période et habillage").
 */
const COPY = {
  fr: {
    title: "Millénaire de Guillaume le Conquérant",
    dates: "1027 – 2027",
    cta: "Les événements du millénaire",
    discover: "Découvrir le millénaire",
  },
  en: {
    title: "Millennium of William the Conqueror",
    dates: "1027 – 2027",
    cta: "Millennium events",
    discover: "Discover the millennium",
  },
} as const

/** Without published events the default link text invites to discover the theme instead. */
export const millenniumCopy = (
  locale: Locale,
  texts: SkinTexts = EMPTY_SKIN_TEXTS,
  hasEvents = true
) => {
  const copy = COPY[locale] ?? COPY.fr
  return {
    title: texts.title ?? copy.title,
    dates: texts.dates ?? copy.dates,
    cta: texts.cta ?? (hasEvents ? copy.cta : copy.discover),
  }
}
