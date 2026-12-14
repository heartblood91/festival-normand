"use client"

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react"
import { useLocale, useTranslations } from "next-intl"
import { Route } from "lucide-react"
import { Link } from "@/lib/i18n/routing"
import { cn } from "@/lib/utils"
import { BUTTON_PRIMARY } from "@/lib/ui/classes"
import { loadTravelBook } from "@/lib/actions/travel-book"
import { groupTravelBook, stopDay } from "@/lib/travel-book/favorites"
import { useFavorites } from "@/lib/travel-book/use-favorites"
import { planTravelBook } from "@/lib/travel-book/itinerary"
import { useStartPoint } from "@/lib/travel-book/use-start-point"
import { TravelBookList } from "@/components/travel-book/travel-book-list"
import { TravelBookMap } from "@/components/travel-book/travel-book-map"
import { PrintButton, ShareTravelBook } from "@/components/travel-book/travel-book-actions"
import { StartPointPicker } from "@/components/travel-book/start-point-picker"
import type { TravelBookEvent } from "@/lib/queries/travel-book"

const noop = () => () => {}

/** The visitor's own parcours, read from this browser's storage. */
export const MyTravelBook = () => {
  const t = useTranslations("travelBook")
  const locale = useLocale()
  const { ids, toggle, rememberDays } = useFavorites()
  const { start, setStart } = useStartPoint()
  // False during SSR and hydration: storage can only be read in the browser.
  const hydrated = useSyncExternalStore(
    noop,
    () => true,
    () => false
  )
  const [loaded, setLoaded] = useState<{ key: string; events: TravelBookEvent[] } | null>(null)
  const [status, setStatus] = useState("")
  const focusAfterRemoval = useRef<string | null>(null)
  const key = ids.join(",")

  useEffect(() => {
    if (!hydrated || ids.length === 0) return
    let cancelled = false
    loadTravelBook(ids, locale).then((events) => {
      if (cancelled) return
      setLoaded({ key, events })
      // Stops saved before days were stored now count against their day.
      rememberDays(events.map((event) => ({ id: event.id, day: stopDay(event.dateStart) })))
    })
    return () => {
      cancelled = true
    }
  }, [hydrated, ids, key, locale, rememberDays])

  // ids and loaded keep their identity between renders, so the map is not rebuilt for nothing.
  const events = useMemo(
    () => (loaded ? loaded.events.filter((event) => ids.includes(event.id)) : null),
    [loaded, ids]
  )
  const groups = useMemo(
    () => (events ? groupTravelBook(events, "date", locale) : []),
    [events, locale]
  )
  const plan = useMemo(() => planTravelBook(groups, start), [groups, start])
  const ordered = useMemo(() => plan.flatMap((day) => day.stops.map((stop) => stop.event)), [plan])
  const days = groups.filter((group) => group.label !== null).length
  const startName = start ? (start.label ?? t("startMyPosition")) : null
  const missing = events && loaded?.key === key ? ids.length - events.length : 0

  const remove = (event: TravelBookEvent) => {
    const index = ordered.findIndex((stop) => stop.id === event.id)
    const next = ordered[index + 1] ?? ordered[index - 1]
    focusAfterRemoval.current = next ? next.id : "title"
    toggle(event.id, null)
    setStatus(t("statusRemoved"))
  }

  // Runs once the removed stop has left the DOM.
  useEffect(() => {
    const target = focusAfterRemoval.current
    if (!target) return
    focusAfterRemoval.current = null
    const element =
      target === "title"
        ? document.getElementById("parcours-title")
        : document.querySelector<HTMLElement>(`[data-remove-stop="${CSS.escape(target)}"]`)
    element?.focus()
  }, [key])

  const content = !hydrated ? null : ids.length === 0 ? (
    <div className="border-primary/20 mt-8 border-t py-12 text-center">
      <Route className="text-primary mx-auto size-10" strokeWidth={1.5} aria-hidden="true" />
      <p className="text-foreground font-display mt-4 text-2xl font-medium">{t("empty")}</p>
      <p className="text-ed-bone text-ev-body mx-auto mt-2 max-w-[48ch]">{t("emptyHint")}</p>
      <Link href="/evenements" className={cn(BUTTON_PRIMARY, "mt-6")}>
        {t("browse")}
      </Link>
    </div>
  ) : events === null ? (
    <p role="status" className="text-ed-bone text-ev-body mt-8">
      {t("loading")}
    </p>
  ) : (
    <>
      <div className="border-primary/20 mt-8 flex flex-wrap items-center gap-3 border-y py-4 print:border-0 print:py-0">
        <p className="text-foreground text-ev-data basis-full font-semibold sm:mr-auto sm:basis-auto">
          {t("count", { count: ordered.length })}
          {days > 0 ? ` · ${t("days", { count: days })}` : null}
        </p>
        <ShareTravelBook eventIds={ordered.map((event) => event.id)} />
        <PrintButton />
      </div>
      {missing > 0 ? (
        <p className="text-ed-bone text-ev-meta mt-3">{t("unavailable", { count: missing })}</p>
      ) : null}
      <StartPointPicker start={start} onChange={setStart} />
      <div className="mt-8 lg:grid lg:grid-cols-12 lg:gap-x-12">
        <div className="lg:col-span-5">
          <TravelBookList days={plan} startName={startName} onRemove={remove} />
        </div>
        <div className="mt-10 lg:sticky lg:top-[calc(var(--header-offset)+1.5rem)] lg:col-span-7 lg:mt-0 lg:self-start">
          <TravelBookMap days={plan} start={start} startName={startName} />
        </div>
      </div>
    </>
  )

  return (
    <div className="mx-auto max-w-7xl px-4 pb-16 md:px-6">
      {content}
      {/* Outside the states, so the removal message survives the switch to the empty state. */}
      <p role="status" className="sr-only">
        {status}
      </p>
    </div>
  )
}
