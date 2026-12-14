import type { ComponentType } from "react"
import type { Locale } from "@/lib/i18n/config"
import type { SkinTexts } from "@/lib/skins/texts"

/** Places of the public layout where a skin can add content. */
export type SkinSlot = "beforeHeader" | "afterHeader" | "beforeFooter"

export type SkinSlotProps = {
  locale: Locale
  themeSlug: string
  slot: SkinSlot
  /** Logo chosen in the theme form; null lets the skin use its bundled example. */
  logo: string | null
  /** Ribbon texts from the theme form, already localized; null keeps the skin's default. */
  texts: SkinTexts
  /** The theme lists public events this edition; without any the link invites to discover it. */
  hasEvents: boolean
}

export type SkinSlots = Partial<Record<SkinSlot, ComponentType<SkinSlotProps>>>
