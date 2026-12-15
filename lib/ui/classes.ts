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
