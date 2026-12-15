"use client"

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react"
import { useLocale, useTranslations } from "next-intl"
import { AlertCircle, RotateCcw, Route } from "lucide-react"
import { Link } from "@/lib/i18n/routing"
import { cn } from "@/lib/utils"
import { BUTTON_PRIMARY, BUTTON_QUIET, BUTTON_SECONDARY } from "@/lib/ui/classes"
import { loadTravelBook } from "@/lib/actions/travel-book"
import {
  MAX_STOPS_PER_DAY,
  dayLabel,
  groupTravelBook,
  resolveVisitDay,
} from "@/lib/travel-book/favorites"
import { useFavorites } from "@/lib/travel-book/use-favorites"
import { isLocated, planTravelBook } from "@/lib/travel-book/itinerary"
import { useStartPoint } from "@/lib/travel-book/use-start-point"
import { useTripPrefs } from "@/lib/travel-book/use-trip-prefs"
import { DEFAULT_TRIP_PREFS, type TripPrefs } from "@/lib/travel-book/trip-prefs"
import { useRoutePlan, type RouteRequest } from "@/lib/travel-book/use-route-plan"
import { dayTimes } from "@/lib/travel-book/schedule"
import { TravelBookList } from "@/components/travel-book/travel-book-list"
import { TravelBookMap } from "@/components/travel-book/travel-book-map"
import { PrintButton, ShareTravelBook } from "@/components/travel-book/travel-book-actions"
import { StartPointPicker } from "@/components/travel-book/start-point-picker"
import { TripPrefsFields, TripSetup } from "@/components/travel-book/trip-setup"
import type { TravelBookEvent } from "@/lib/queries/travel-book"

const noop = () => () => {}
// About 100 m: enough for a driving time, and the exact address never leaves the browser.
const roundCoordinate = (value: number) => Number(value.toFixed(3))

type MyTravelBookProps = {
  /** A routing server is set: the parcours asks it for theoretical road times. */
  roadTimes?: boolean
}

/** The visitor's own parcours, read from this browser's storage. */
export const MyTravelBook = ({ roadTimes = false }: MyTravelBookProps) => {
  const t = useTranslations("travelBook")
  const locale = useLocale()
  const { ids, days: storedDays, toggle, removeMany, setDay, rememberDays } = useFavorites()
  const { start, setStart } = useStartPoint()
  const { prefs, setPrefs } = useTripPrefs()
  const trip = prefs ?? DEFAULT_TRIP_PREFS
  // False during SSR and hydration: storage can only be read in the browser.
  const hydrated = useSyncExternalStore(
    noop,
    () => true,
    () => false
  )
  const [loaded, setLoaded] = useState<{ key: string; events: TravelBookEvent[] } | null>(null)
  // The key that failed to load: a new selection or a retry clears it.
  const [failed, setFailed] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [status, setStatus] = useState("")
  const focusAfterRemoval = useRef<string | null>(null)
  const key = ids.join(",")
  // Read inside the load effect without reloading the events each time a day changes.
  const storedDaysRef = useRef(storedDays)
  useEffect(() => {
    storedDaysRef.current = storedDays
  }, [storedDays])

  useEffect(() => {
    if (!hydrated || ids.length === 0) return
    let cancelled = false
    loadTravelBook(ids, locale)
      .then((events) => {
        if (cancelled) return
        setFailed(null)
        setLoaded({ key, events })
        // Stops saved before days were stored, or on a day the event no longer has.
        const current = storedDaysRef.current
        rememberDays(
          events.map((event) => ({
            id: event.id,
            day: resolveVisitDay(current[event.id], event.visitDays),
          }))
        )
      })
      .catch(() => {
        // Offline or server error: the saved ids stay untouched, the visitor can retry.
        if (!cancelled) setFailed(key)
      })
    return () => {
      cancelled = true
    }
  }, [hydrated, ids, key, locale, rememberDays, attempt])

  // ids and loaded keep their identity between renders, so the map is not rebuilt for nothing.
  const events = useMemo(
    () => (loaded ? loaded.events.filter((event) => ids.includes(event.id)) : null),
    [loaded, ids]
  )
  const groups = useMemo(
    () =>
      events
        ? groupTravelBook(events, "date", locale, (event) =>
            resolveVisitDay(storedDays[event.id], event.visitDays)
          )
        : [],
    [events, locale, storedDays]
  )
  const plan = useMemo(() => planTravelBook(groups, start, trip), [groups, start, trip])
  const routeRequest = useMemo((): RouteRequest | null => {
    if (!roadTimes || !prefs) return null
    const located = plan.map((day) =>
      day.stops
        .map(({ event }) => event)
        .filter(isLocated)
        .map((event) => event.id)
    )
    // A day needs two points to drive between: the start and a stop, or two stops.
    if (!located.some((day) => day.length >= (start ? 1 : 2))) return null
    return {
      start: start
        ? { latitude: roundCoordinate(start.latitude), longitude: roundCoordinate(start.longitude) }
        : null,
      returnToStart: prefs.returnToStart,
      days: located,
    }
  }, [roadTimes, prefs, plan, start])
  const routes = useRoutePlan(routeRequest)
  const times = useMemo(
    () =>
      plan.map((day, index) =>
        routes.status === "ready" ? dayTimes(day.stops, routes.days[index] ?? null) : null
      ),
    [plan, routes]
  )
  const ordered = useMemo(() => plan.flatMap((day) => day.stops.map((stop) => stop.event)), [plan])
  const days = groups.filter((group) => group.label !== null).length
  const startName = start ? (start.label ?? t("startMyPosition")) : null
  // Only after a valid answer for this very selection: a network error never removes a stop.
  const missingIds =
    events && loaded?.key === key
      ? ids.filter((id) => !loaded.events.some((event) => event.id === id))
      : []
  const missing = missingIds.length

  const saveNote = (persisted: boolean) => (persisted ? "" : ` ${t("notPersisted")}`)

  const finishSetup = (answers: TripPrefs) => {
    focusAfterRemoval.current = "plan"
    setPrefs(answers)
  }

  const removeMissing = () => {
    const persisted = removeMany(missingIds)
    setStatus(`${t("statusRemovedMissing", { count: missing })}${saveNote(persisted)}`)
  }

  const moveToDay = (event: TravelBookEvent, day: string) => {
    const { outcome, persisted } = setDay(event.id, day)
    setStatus(
      outcome === "dayFull"
        ? t("dayFull", { max: MAX_STOPS_PER_DAY })
        : `${t("statusMoved", { title: event.title, day: dayLabel(day, locale) })}${saveNote(persisted)}`
    )
  }

  const remove = (event: TravelBookEvent) => {
    const index = ordered.findIndex((stop) => stop.id === event.id)
    const next = ordered[index + 1] ?? ordered[index - 1]
    focusAfterRemoval.current = next ? next.id : "title"
    const { persisted } = toggle(event.id, null)
    setStatus(`${t("statusRemoved")}${saveNote(persisted)}`)
  }

  // Runs once the removed stop has left the DOM.
  useEffect(() => {
    const target = focusAfterRemoval.current
    if (!target) return
    focusAfterRemoval.current = null
    const element =
      target === "title"
        ? document.getElementById("parcours-title")
        : target === "plan"
          ? document.getElementById("parcours-day-0")
          : document.querySelector<HTMLElement>(`[data-remove-stop="${CSS.escape(target)}"]`)
    element?.focus()
  }, [key, prefs])

  // Server HTML, hydration and the wait for the events share this block, so the
  // page keeps its height until the real state is known (no layout shift).
  const loading = (
    <p role="status" className="text-ed-bone text-ev-body mt-8 min-h-[60vh]">
      {t("loading")}
    </p>
  )

  const content = !hydrated ? (
    loading
  ) : ids.length === 0 ? (
    <div className="border-primary/20 mt-8 min-h-[60vh] border-t py-12 text-center">
      <Route className="text-primary mx-auto size-10" strokeWidth={1.5} aria-hidden="true" />
      <p className="text-foreground font-display mt-4 text-2xl font-medium">{t("empty")}</p>
      <p className="text-ed-bone text-ev-body mx-auto mt-2 max-w-[48ch]">{t("emptyHint")}</p>
      <Link href="/evenements" className={cn(BUTTON_PRIMARY, "mt-6")}>
        {t("browse")}
      </Link>
    </div>
  ) : failed === key ? (
    <div
      role="alert"
      className="mt-8 flex min-h-[60vh] flex-col items-start gap-4 border-t border-red-400/30 py-8"
    >
      <p className="text-foreground text-ev-body flex items-start gap-2">
        <AlertCircle className="mt-1 size-5 shrink-0 text-red-300" aria-hidden="true" />
        {t("loadError", { count: ids.length })}
      </p>
      <button
        type="button"
        onClick={() => setAttempt((value) => value + 1)}
        className={BUTTON_SECONDARY}
      >
        <RotateCcw className="size-4" aria-hidden="true" />
        {t("retry")}
      </button>
    </div>
  ) : events === null ? (
    loading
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
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 print:hidden">
          <p className="text-ed-bone text-ev-meta">{t("unavailable", { count: missing })}</p>
          <button type="button" onClick={removeMissing} className={BUTTON_QUIET}>
            {t("removeMissing", { count: missing })}
          </button>
        </div>
      ) : null}
      {prefs === null ? (
        <TripSetup
          start={start}
          onStartChange={setStart}
          sendsStart={roadTimes}
          onDone={finishSetup}
        />
      ) : (
        <>
          <StartPointPicker start={start} onChange={setStart} sendsStart={roadTimes}>
            <TripPrefsFields prefs={prefs} onChange={setPrefs} hasStart={start !== null} />
          </StartPointPicker>
          <div className="mt-8 lg:grid lg:grid-cols-12 lg:gap-x-12">
            <div className="lg:col-span-5">
              <TravelBookList
                days={plan}
                startName={startName}
                onRemove={remove}
                dayOf={(event) => resolveVisitDay(storedDays[event.id], event.visitDays)}
                onMoveToDay={moveToDay}
                times={times}
                roads={roadTimes ? routes.status : "off"}
                navApp={trip.navApp}
                start={start}
                returnToStart={trip.returnToStart}
              />
            </div>
            <div className="mt-10 lg:sticky lg:top-[calc(var(--header-offset)+1.5rem)] lg:col-span-7 lg:mt-0 lg:self-start">
              <TravelBookMap
                days={plan}
                start={start}
                startName={startName}
                times={times}
                returnToStart={trip.returnToStart}
              />
            </div>
          </div>
        </>
      )}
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
