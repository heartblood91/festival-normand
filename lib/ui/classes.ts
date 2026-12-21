// Shared visitor-facing control styles (event page, parcours). Square corners on purpose.
const CONTROL =
  "inline-flex min-h-12 items-center justify-center gap-2 px-5 font-sans text-ev-button font-semibold transition-colors duration-150 disabled:opacity-50 print:hidden"

export const BUTTON_PRIMARY = `${CONTROL} bg-primary text-primary-foreground hover:bg-ed-amber-soft`

export const BUTTON_SECONDARY = `${CONTROL} border border-primary/60 text-primary hover:bg-primary/10`

/** Columns of the event page's facts strip; its actions reuse them to line up. */
export const ESSENTIALS_GRID = "lg:grid-cols-[1.35fr_1.25fr_1fr_1fr]"

export const BUTTON_QUIET =
  "inline-flex min-h-11 items-center gap-2 font-sans text-ev-button font-semibold text-primary underline-offset-4 hover:underline"

export const ICON_BUTTON =
  "border-primary/40 bg-ed-bg-deep/80 text-foreground hover:border-primary hover:text-primary inline-flex size-11 shrink-0 items-center justify-center rounded-full border backdrop-blur-sm transition-colors"

export const HEADING_2 =
  "text-foreground font-display text-[1.625rem] leading-[1.15] font-medium text-balance md:text-[2rem]"

export const HEADING_3 = "text-foreground font-sans text-lg font-semibold md:text-xl"

export const FIELD =
  "border-primary/60 bg-ed-bg-soft text-foreground w-full border px-3 py-2.5 font-sans text-base"

export const CONTAINER = "mx-auto w-full max-w-7xl px-4 md:px-6"

export const CHIP =
  "border-primary/50 text-primary hover:bg-primary/10 text-ev-label inline-flex min-h-11 items-center gap-1.5 border px-3 font-medium transition-colors md:pointer-fine:min-h-8"

// Programme toolbar: chips as tall as the selects beside them (44px), whatever the pointer.
export const FILTER_CHIP =
  "border-primary/50 text-primary hover:bg-primary/10 text-ev-meta inline-flex min-h-11 items-center gap-1.5 border px-3 font-sans font-medium whitespace-nowrap transition-colors"

export const CHIP_SELECTED =
  "bg-primary text-primary-foreground border-primary hover:bg-ed-amber-soft"

// ── Admin ────────────────────────────────────────────────────────────────────────────────────
// Text is always neutral ink. Amber only marks the primary button (Button's default variant),
// the active item, the focus ring and small count badges; `lib/ui/admin-ink.test.ts` checks it.

export const ADMIN_FOCUS =
  "focus-visible:ring-2 focus-visible:ring-amber-500/60 focus-visible:outline-none"

export const ADMIN_H1 =
  "text-foreground font-display text-[1.625rem] leading-tight font-medium text-balance md:text-[1.75rem]"

export const ADMIN_H2 = "text-foreground font-display text-xl leading-snug font-medium text-balance"

export const ADMIN_H3 = "text-foreground text-base leading-snug font-semibold"

/** Link inside a sentence or a cell: ink, told apart by its underline. */
export const ADMIN_LINK = `text-foreground rounded-sm underline decoration-white/40 underline-offset-4 transition-colors hover:decoration-amber-500 ${ADMIN_FOCUS}`

/** Stand-alone link with a full touch target ("Tout voir", "Retour à la liste"). */
export const ADMIN_LINK_QUIET = `inline-flex min-h-11 items-center gap-1.5 text-sm font-medium ${ADMIN_LINK}`

/** Link drawn as an outlined button (pagination, filters to other views). */
export const ADMIN_LINK_BUTTON = `text-foreground inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-white/15 px-4 text-sm font-medium transition-colors hover:bg-white/5 ${ADMIN_FOCUS}`

/** Native select, input or textarea outside the shadcn fields. */
export const ADMIN_FIELD =
  "text-foreground placeholder:text-muted-foreground min-h-11 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm focus-visible:border-amber-500/60 focus-visible:ring-2 focus-visible:ring-amber-500/40 focus-visible:outline-none"

/** Something to notice (a proposal, a warning): a thin amber edge around neutral text. */
export const ADMIN_NOTE = "text-foreground rounded-lg border border-amber-500/40 bg-white/5"

/** Filter chips and view tabs. */
export const ADMIN_CHIP = `text-muted-foreground hover:text-foreground inline-flex min-h-11 items-center gap-2 rounded-lg border border-white/15 px-3 text-sm transition-colors hover:bg-white/5 ${ADMIN_FOCUS}`

export const ADMIN_CHIP_SELECTED = "border-amber-500 bg-white/5 font-medium text-foreground"

/** Small neutral label (source, status, "généré par IA"). */
export const ADMIN_TAG =
  "text-foreground inline-flex items-center gap-1 rounded-full border border-white/20 px-2 py-0.5 text-xs font-medium whitespace-nowrap"
