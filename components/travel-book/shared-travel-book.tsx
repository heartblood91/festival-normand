import { getLocale, getTranslations } from "next-intl/server"
import { Link } from "@/lib/i18n/routing"
import { cn } from "@/lib/utils"
import { BUTTON_PRIMARY, BUTTON_SECONDARY } from "@/lib/ui/classes"
import { groupTravelBook, stopDay } from "@/lib/travel-book/favorites"
import { planTravelBook } from "@/lib/travel-book/itinerary"
import { TravelBookList } from "@/components/travel-book/travel-book-list"
import { TravelBookMap } from "@/components/travel-book/travel-book-map"
import { ImportTravelBook, PrintButton } from "@/components/travel-book/travel-book-actions"
import type { TravelBookEvent } from "@/lib/queries/travel-book"

type SharedTravelBookProps = { events: TravelBookEvent[]; missing: number; invalid: boolean }

/** A parcours opened from a share link: read-only, with an import button. */
export const SharedTravelBook = async ({ events, missing, invalid }: SharedTravelBookProps) => {
  const t = await getTranslations("travelBook")
  const locale = await getLocale()

  if (invalid) {
    return (
      <div className="mx-auto max-w-7xl px-4 pb-16 md:px-6">
        <p className="text-foreground text-ev-body mt-8">{t("invalidLink")}</p>
        <Link href="/parcours" className={cn(BUTTON_SECONDARY, "mt-6")}>
          {t("openMine")}
        </Link>
      </div>
    )
  }

  if (events.length === 0) {
    return (
      <div className="mx-auto max-w-7xl px-4 pb-16 md:px-6">
        <p className="text-foreground text-ev-body mt-8">
          {t("sharedUnavailable", { count: missing })}
        </p>
        <Link href="/evenements" className={cn(BUTTON_PRIMARY, "mt-6")}>
          {t("browse")}
        </Link>
      </div>
    )
  }

  const groups = groupTravelBook(events, "date", locale)
  // A share link carries the stops only: each visitor sets their own start point.
  const plan = planTravelBook(groups, null)
  const ordered = plan.flatMap((day) => day.stops.map((stop) => stop.event))
  const days = groups.filter((group) => group.label !== null).length

  return (
    <div className="mx-auto max-w-7xl px-4 pb-16 md:px-6">
      <div className="border-primary/20 mt-8 flex flex-wrap items-center gap-3 border-y py-4 print:border-0 print:py-0">
        <p className="text-foreground text-ev-data basis-full font-semibold sm:mr-auto sm:basis-auto">
          {t("count", { count: ordered.length })}
          {days > 0 ? ` · ${t("days", { count: days })}` : null}
        </p>
        <ImportTravelBook
          stops={ordered.map((event) => ({ id: event.id, day: stopDay(event.dateStart) }))}
        />
        <PrintButton />
      </div>
      {missing > 0 ? (
        <p className="text-ed-bone text-ev-meta mt-3">
          {t("sharedUnavailable", { count: missing })}
        </p>
      ) : null}
      <div className="mt-8 lg:grid lg:grid-cols-12 lg:gap-x-12">
        <div className="lg:col-span-5">
          <TravelBookList days={plan} startName={null} />
        </div>
        <div className="mt-10 lg:sticky lg:top-[calc(var(--header-offset)+1.5rem)] lg:col-span-7 lg:mt-0 lg:self-start">
          <TravelBookMap days={plan} start={null} startName={null} />
        </div>
      </div>
    </div>
  )
}
