"use client"

import { useEffect, useId, useRef, useState, type ReactNode } from "react"
import { useTranslations } from "next-intl"
import { AlertCircle, Crosshair, Loader2 } from "lucide-react"
import { cn } from "@/lib/utils"
import { BUTTON_QUIET, BUTTON_SECONDARY } from "@/lib/ui/classes"
import { errorKeyForCode, requestPositionWithRetry, type GeoErrorKey } from "@/lib/geo/position"
import { reportGeolocation } from "@/lib/geo/report"
import type { Place } from "@/lib/geo/place-search"
import { toStartPoint, type StartPoint } from "@/lib/travel-book/start-point"
import { PlaceSearch } from "@/components/geo/place-search"

type StartPointPickerProps = {
  start: StartPoint | null
  onChange: (point: StartPoint | null) => void
  /** Heading of the block; the first setup question uses its own wording and level. */
  title?: string
  level?: "h2" | "h3"
  /** Inside the setup questions: no rule of its own. */
  framed?: boolean
  /** Driving times are on: say where the start point goes. */
  sendsStart?: boolean
  /** Shown under the start point, such as the other trip settings. */
  children?: ReactNode
}

const srOnly = (chunks: ReactNode) => <span className="sr-only">{chunks}</span>

/** Where the visitor sets off from: a town or an address, the device position, or nothing. */
export const StartPointPicker = ({
  start,
  onChange,
  title,
  level: Heading = "h2",
  framed = true,
  sendsStart = false,
  children,
}: StartPointPickerProps) => {
  const t = useTranslations("travelBook")
  const tGeo = useTranslations("filters")
  const titleId = useId()
  const panelId = useId()
  const [editing, setEditing] = useState(false)
  const [locating, setLocating] = useState(false)
  const [error, setError] = useState<GeoErrorKey | null>(null)
  const [status, setStatus] = useState("")
  const searchRef = useRef<HTMLInputElement>(null)
  const changeRef = useRef<HTMLButtonElement>(null)
  const locateRef = useRef<HTMLButtonElement>(null)
  const focusNext = useRef<"change" | "locate" | null>(null)
  const open = start === null || editing
  const name = start ? (start.label ?? t("startMyPosition")) : null

  // Runs once the summary or the controls are back in the DOM.
  useEffect(() => {
    const target = focusNext.current
    if (!target) return
    focusNext.current = null
    ;(target === "change" ? changeRef : locateRef).current?.focus()
  }, [start, editing])

  const choose = (point: StartPoint) => {
    setError(null)
    setEditing(false)
    focusNext.current = "change"
    onChange(point)
    setStatus(t("startSet", { place: point.label ?? t("startMyPosition") }))
  }

  const fail = (key: GeoErrorKey) => {
    setError(key)
    // The search is the way out: take the visitor straight to it.
    searchRef.current?.focus()
  }

  const locate = async () => {
    setError(null)
    if (!("geolocation" in navigator)) {
      void reportGeolocation({ source: "start", outcome: "unsupported" })
      fail("geoNotSupported")
      return
    }
    setLocating(true)
    try {
      const { coords } = await requestPositionWithRetry("start")
      const point = toStartPoint(coords)
      if (point) choose(point)
      else fail("geoError")
    } catch (caught) {
      fail(errorKeyForCode((caught as GeolocationPositionError).code ?? 0))
    } finally {
      setLocating(false)
    }
  }

  const pickPlace = (place: Place) => {
    const point = toStartPoint(place, place.label)
    if (point) choose(point)
  }

  const clear = () => {
    setError(null)
    setEditing(false)
    focusNext.current = "locate"
    onChange(null)
    setStatus(t("startCleared"))
  }

  return (
    <section
      aria-labelledby={titleId}
      className={cn(
        framed && "border-primary/20 border-b py-6 print:border-0 print:py-2",
        start === null && "print:hidden"
      )}
    >
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <Heading id={titleId} className="text-foreground font-sans text-lg font-semibold">
          {title ?? t("startTitle")}
        </Heading>
        {name ? (
          <>
            <p className="text-ed-bone text-ev-data min-w-0 break-words">
              {t.rich("startCurrent", {
                place: name,
                strong: (chunks) => <strong className="text-foreground">{chunks}</strong>,
              })}
            </p>
            <div className="flex gap-4 print:hidden">
              <button
                ref={changeRef}
                type="button"
                aria-expanded={editing}
                aria-controls={panelId}
                onClick={() => setEditing((value) => !value)}
                className={BUTTON_QUIET}
              >
                {t.rich("startChange", { sr: srOnly })}
              </button>
              <button type="button" onClick={clear} className={BUTTON_QUIET}>
                {t.rich("startClear", { sr: srOnly })}
              </button>
            </div>
          </>
        ) : null}
      </div>
      {start === null ? <p className="text-ed-bone text-ev-meta mt-1">{t("startHint")}</p> : null}
      {sendsStart && open ? (
        <p className="text-ed-mute text-ev-meta mt-1 print:hidden">{t("startPrivacy")}</p>
      ) : null}
      <div
        id={panelId}
        hidden={!open}
        className="mt-4 flex flex-col gap-3 md:flex-row md:items-start md:gap-4 print:hidden"
      >
        <button
          ref={locateRef}
          type="button"
          onClick={locate}
          disabled={locating}
          // Level with the search field, below its label.
          className={cn(BUTTON_SECONDARY, "min-h-11 shrink-0 md:mt-7")}
        >
          {locating ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <Crosshair className="size-4" aria-hidden="true" />
          )}
          {t(locating ? "startLocating" : "startLocate")}
        </button>
        <p className="text-ed-bone text-ev-label flex items-center gap-3 font-sans before:h-px before:flex-1 before:bg-white/10 after:h-px after:flex-1 after:bg-white/10 md:mt-7 md:min-h-11 md:before:hidden md:after:hidden">
          {t("startOr")}
        </p>
        <PlaceSearch
          onSelect={pickPlace}
          label={t("startSearchLabel")}
          autoComplete="street-address"
          inputRef={searchRef}
          className="w-full md:max-w-md"
        />
      </div>
      <div role="status">
        {error && open ? (
          <p className="mt-3 flex items-start gap-2 border border-red-400/40 bg-red-950/60 px-3 py-2 font-sans text-sm text-red-100">
            <AlertCircle className="mt-0.5 size-4 shrink-0 text-red-300" aria-hidden="true" />
            <span>
              {tGeo(error)} {t("startFallback")}
            </span>
          </p>
        ) : null}
      </div>
      {children}
      <p role="status" className="sr-only">
        {status}
      </p>
    </section>
  )
}
