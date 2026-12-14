export const A11Y_STORAGE_KEY = "pel:a11y"
/** The former contrast toggle stored "true" here; still honoured until the visitor saves again. */
export const LEGACY_CONTRAST_KEY = "pel-high-contrast"

export const TEXT_SIZES = [100, 125, 150] as const
export type TextSize = (typeof TEXT_SIZES)[number]
export type Contrast = "default" | "high"
export type Reading = "default" | "falc"

export type A11yPreferences = {
  textSize: TextSize
  contrast: Contrast
  reading: Reading
}

export const DEFAULT_PREFERENCES: A11yPreferences = {
  textSize: 100,
  contrast: "default",
  reading: "default",
}

const isTextSize = (value: unknown): value is TextSize => TEXT_SIZES.includes(value as TextSize)

/** Reads the stored choice; null when the visitor never saved one (or it is unreadable). */
export const parsePreferences = (raw: string | null): A11yPreferences | null => {
  if (!raw) return null
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null
    const { textSize, contrast, reading } = parsed as Record<string, unknown>
    return {
      textSize: isTextSize(textSize) ? textSize : DEFAULT_PREFERENCES.textSize,
      contrast: contrast === "high" ? "high" : "default",
      reading: reading === "falc" ? "falc" : "default",
    }
  } catch {
    return null
  }
}

export const serializePreferences = (preferences: A11yPreferences) =>
  JSON.stringify({
    textSize: preferences.textSize,
    contrast: preferences.contrast,
    reading: preferences.reading,
  })

/** iOS Dynamic Type: the body text is 17px at the default setting. */
const IOS_BODY_PX = 17

/** The text size matching the iOS "larger text" setting, which Safari does not apply to pages. */
export const textSizeForDynamicType = (bodyPx: number): TextSize => {
  const ratio = bodyPx / IOS_BODY_PX
  return ratio >= 1.45 ? 150 : ratio >= 1.2 ? 125 : 100
}

/** What the page currently shows: set by the pre-paint script, then by the panel. */
export const readAppliedPreferences = (root: HTMLElement): A11yPreferences => {
  const textSize = Number(root.getAttribute("data-text-size"))
  return {
    textSize: isTextSize(textSize) ? textSize : 100,
    contrast: root.classList.contains("high-contrast") ? "high" : "default",
    reading: root.getAttribute("data-reading") === "falc" ? "falc" : "default",
  }
}

/** Same effect as the pre-paint script (lib/a11y/prepaint.ts). */
export const applyPreferences = (root: HTMLElement, preferences: A11yPreferences) => {
  if (preferences.textSize === 100) root.removeAttribute("data-text-size")
  else root.setAttribute("data-text-size", String(preferences.textSize))
  root.classList.toggle("high-contrast", preferences.contrast === "high")
  if (preferences.reading === "falc") root.setAttribute("data-reading", "falc")
  else root.removeAttribute("data-reading")
}
