"use client"

import { useEffect, useId, useRef, useState } from "react"
import { useTranslations } from "next-intl"
import { AlertCircle, Check, ChevronDown, Crosshair, Loader2, MapPin, X } from "lucide-react"
import { cn } from "@/lib/utils"
import { BUTTON_SECONDARY, CHIP_SELECTED, FILTER_CHIP } from "@/lib/ui/classes"
import { errorKeyForCode, requestPositionWithRetry, type GeoErrorKey } from "@/lib/geo/position"
import { reportGeolocation } from "@/lib/geo/report"
import { cleanPlaceLabel, type Place } from "@/lib/geo/place-search"
import { formatApproximateCoordinate } from "@/lib/geo/approximate"
import { readNearby } from "@/lib/festival/programme-url"
import { PlaceSearch } from "@/components/geo/place-search"
import { useProgrammeUrl } from "@/components/events/use-programme-url"

/**
 * « Près de moi »: sorts the programme by distance from the device position or, when the
 * device cannot locate itself (no GPS, location services off), from a town the visitor types.
 * The URL only keeps rounded coordinates (about 1 km).
 */
const NearbyButton = () => {
  const t = useTranslations("filters")
  const { params, navigate } = useProgrammeUrl()
  const panelId = useId()
  const activeId = useId()
  const [open, setOpen] = useState(false)
  const [locating, setLocating] = useState(false)
  const [error, setError] = useState<GeoErrorKey | null>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const toggleRef = useRef<HTMLButtonElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const { active: isActive, place: placeLabel } = readNearby(params)

  useEffect(() => {
    if (!open) return
    const closeOnOutside = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener("pointerdown", closeOnOutside)
    return () => document.removeEventListener("pointerdown", closeOnOutside)
  }, [open])

  const close = () => {
    setOpen(false)
    toggleRef.current?.focus()
  }

  const go = (coordinates: { latitude: number; longitude: number } | null, label = "") => {
    const next = new URLSearchParams(params.toString())
    for (const key of ["lat", "lng", "near", "page"]) next.delete(key)
    if (coordinates) {
      next.set("lat", formatApproximateCoordinate(coordinates.latitude))
      next.set("lng", formatApproximateCoordinate(coordinates.longitude))
      if (label) next.set("near", label)
    }
    setError(null)
    navigate(next)
    close()
  }

  const locate = async () => {
    setError(null)
    if (!("geolocation" in navigator)) {
      void reportGeolocation({ source: "nearby", outcome: "unsupported" })
      setError("geoNotSupported")
      searchRef.current?.focus()
      return
    }
    setLocating(true)
    try {
      const { coords } = await requestPositionWithRetry("nearby")
      go(coords)
    } catch (caught) {
      setError(errorKeyForCode((caught as GeolocationPositionError).code ?? 0))
      // The town search is the way out: take the visitor straight to it.
      searchRef.current?.focus()
    } finally {
      setLocating(false)
    }
  }

  const choose = (place: Place) => go(place, cleanPlaceLabel(place.label))

  const label = !isActive
    ? t("nearby")
    : placeLabel
      ? t("nearbyAround", { place: placeLabel })
      : t("nearbyMyPosition")

  return (
    // Below sm the panel spans the whole results line (the nearest positioned parent).
    <div
      ref={rootRef}
      className="flex max-sm:static sm:relative"
      onKeyDown={(event) => {
        if (event.key === "Escape" && open) close()
      }}
    >
      <button
        ref={toggleRef}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-describedby={isActive ? activeId : undefined}
        onClick={() => setOpen((value) => !value)}
        className={cn(FILTER_CHIP, "max-w-[16rem]", isActive && CHIP_SELECTED)}
      >
        {/* The state is said in words and shown by a tick, not by the colour alone. */}
        {isActive ? (
          <Check className="size-4 shrink-0" aria-hidden="true" />
        ) : (
          <MapPin className="size-4 shrink-0" aria-hidden="true" />
        )}
        <span className="truncate">{label}</span>
        <ChevronDown
          className={cn("size-4 shrink-0 transition-transform", open && "rotate-180")}
          aria-hidden="true"
        />
      </button>
      {isActive ? (
        <span id={activeId} className="sr-only">
          {t("nearbyActive")}
        </span>
      ) : null}
      <p role="status" className="sr-only">
        {locating ? t("nearbyLocating") : ""}
      </p>
      {isActive ? (
        <button
          type="button"
          onClick={() => go(null)}
          aria-label={t("nearbyClear")}
          title={t("nearbyClear")}
          className={cn(FILTER_CHIP, "-ml-px min-w-11 justify-center px-0")}
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      ) : null}

      <div
        id={panelId}
        hidden={!open}
        className="border-primary/30 bg-ed-bg-soft absolute inset-x-0 top-full z-30 mt-2 border p-4 shadow-2xl shadow-black/50 sm:inset-x-auto sm:right-0 sm:w-[25rem]"
      >
        <div className="flex items-start justify-between gap-2">
          <p className="text-foreground pt-2.5 font-sans font-semibold">{t("nearbyTitle")}</p>
          <button
            type="button"
            onClick={close}
            className="text-ed-bone hover:text-primary -mt-1 -mr-2 inline-flex size-11 shrink-0 items-center justify-center transition-colors"
          >
            <X className="size-5" aria-hidden="true" />
            <span className="sr-only">{t("nearbyClose")}</span>
          </button>
        </div>
        <button
          type="button"
          onClick={locate}
          disabled={locating}
          className={cn(BUTTON_SECONDARY, "mt-3 min-h-11 w-full")}
        >
          {locating ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <Crosshair className="size-4" aria-hidden="true" />
          )}
          {t(locating ? "nearbyLocating" : "nearbyUseLocation")}
        </button>
        {error ? (
          <p
            role="alert"
            className="mt-3 flex items-start gap-2 border border-red-400/40 bg-red-950/60 px-3 py-2 font-sans text-sm [overflow-wrap:anywhere] text-red-100"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0 text-red-300" aria-hidden="true" />
            <span>
              {t(error)} {t("nearbyFallbackHint")}
            </span>
          </p>
        ) : null}
        <p className="text-ed-bone text-ev-label my-3 flex items-center gap-3 font-sans before:h-px before:flex-1 before:bg-white/10 after:h-px after:flex-1 after:bg-white/10">
          {t("nearbyOr")}
        </p>
        <PlaceSearch onSelect={choose} inputRef={searchRef} label={t("nearbyTown")} />
      </div>
    </div>
  )
}

export { NearbyButton }
