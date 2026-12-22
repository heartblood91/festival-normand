import {
  buildEdition,
  formatNight,
  type Edition,
  type EditionMode,
  type FestivalNight,
} from "@/lib/festival/edition"

export const DEMO_MOMENTS = ["pendant", "apres"] as const
export type DemoMoment = (typeof DEMO_MOMENTS)[number]

export const isDemoMoment = (value: string): value is DemoMoment =>
  DEMO_MOMENTS.includes(value as DemoMoment)

export type DemoScene = {
  edition: Edition
  mode: EditionMode
  tonight: FestivalNight | null
  notice: string
}

// The last edition held, the only one with photos to show.
const LAST_EDITION = buildEdition({ year: 2026, dateStart: "2026-05-29", dateEnd: "2026-05-31" })

/** What the home page shows at another moment of the festival; nothing is saved. */
export const demoScene = (moment: DemoMoment, current: Edition): DemoScene => {
  if (moment === "apres") {
    return {
      edition: LAST_EDITION,
      mode: "bilan",
      tonight: null,
      notice: `l'accueil après le festival, avec l'édition ${LAST_EDITION.year} comme exemple.`,
    }
  }
  const tonight = current.nights[1] ?? current.nights[0]
  return {
    edition: current,
    mode: "upcoming",
    tonight,
    notice: `l'accueil pendant le festival, comme si nous étions le ${formatNight(tonight, "fr", "full").toLowerCase()} ${current.year}.`,
  }
}
