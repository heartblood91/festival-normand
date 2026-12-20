"use client"

import { useMemo, useRef, useState, type ReactNode } from "react"
import { useLocale, useTranslations } from "next-intl"
import { ExternalLink, LoaderCircle, LocateFixed } from "lucide-react"
import { BUTTON_QUIET, BUTTON_SECONDARY } from "@/lib/ui/classes"
import { distanceKm } from "@/lib/geo/distance"
import { errorKeyForCode, requestPositionWithRetry, type GeoErrorKey } from "@/lib/geo/position"
import { reportGeolocation } from "@/lib/geo/report"
import { hideUserPosition } from "@/lib/geo/user-position"
import type { Place } from "@/lib/geo/place-search"
import { PlaceSearch } from "@/components/geo/place-search"
import { EventMapWrapper } from "@/components/event-detail/event-map-wrapper"
import type { NeighbourEvent } from "@/lib/queries/events"
import { formatCity } from "@/lib/text/title-case"

type GettingThereProps = {
  venue: {
    title: string
    location: string
    postalCode: string
    city: string
    /** Null when the event has no usable Normandy coordinates: no map, no "Me situer". */
    latitude: number | null
    longitude: number | null
  }
  directionsHref: string | null
  suggestions: NeighbourEvent[]
  neighbours: NeighbourEvent[]
  mapLabel: string
  /** The nearby list, rendered by the server. */
  children?: ReactNode
}

type LocateState =
  | { status: "idle" }
  | { status: "locating" }
  | {
      status: "located"
      position: { latitude: number; longitude: number }
      distance: number
      /** Set when the visitor typed a town instead of sharing the device position. */
      place?: string
    }
  | { status: "error"; key: GeoErrorKey }

/** Map, address, Itinéraire and "Me situer"; the position stays in memory, never stored. */
export const GettingThere = ({
  venue,
  directionsHref,
  suggestions,
  neighbours,
  mapLabel,
  children,
}: GettingThereProps) => {
  const t = useTranslations()
  const locale = useLocale()
  const locateRef = useRef<HTMLButtonElement>(null)
  const [state, setState] = useState<LocateState>({ status: "idle" })
  const { latitude, longitude } = venue
  const located = latitude !== null && longitude !== null
  const hasMap = located

  // The map rebuilds itself when labels change: a new object on each render would reset it.
  const labels = useMemo(
    () => ({ venue: t("events.mapVenue"), visitor: t("events.mapVisitor"), map: mapLabel }),
    [t, mapLabel]
  )

  const locate = async () => {
    if (!located || state.status === "locating") return
    if (!("geolocation" in navigator)) {
      void reportGeolocation({ source: "getting-there", outcome: "unsupported" })
      setState({ status: "error", key: "geoNotSupported" })
      return
    }
    setState({ status: "locating" })
    try {
      const { coords } = await requestPositionWithRetry("getting-there")
      const position = { latitude: coords.latitude, longitude: coords.longitude }
      setState({
        status: "located",
        position,
        distance: distanceKm(position, { latitude, longitude }),
      })
    } catch (error) {
      const code = (error as GeolocationPositionError | undefined)?.code ?? 0
      setState({ status: "error", key: errorKeyForCode(code) })
    }
  }

  // Fallback when the device cannot locate itself: distance from a town the visitor types.
  const choosePlace = (place: Place) => {
    if (!located) return
    const position = { latitude: place.latitude, longitude: place.longitude }
    setState({
      status: "located",
      position,
      distance: distanceKm(position, { latitude, longitude }),
      place: place.label,
    })
    locateRef.current?.focus()
  }

  const hide = () => {
    // A device position also shows as the blue dot on every map: hide it there too.
    if (state.status === "located" && !state.place) hideUserPosition()
    setState({ status: "idle" })
    // The hide button disappears: keep the focus on the button that brings the position back.
    locateRef.current?.focus()
  }

  const roundedDistance =
    state.status !== "located"
      ? 0
      : state.distance < 10
        ? Math.round(state.distance * 10) / 10
        : Math.round(state.distance)
  const statusText =
    state.status === "idle"
      ? t("events.locateHint")
      : state.status === "locating"
        ? t("events.locating")
        : state.status !== "located"
          ? ""
          : state.place
            ? state.distance < 1
              ? t("events.distanceUnderOneKmFromPlace", { place: state.place })
              : t("events.distanceFromPlace", { distance: roundedDistance, place: state.place })
            : state.distance < 1
              ? t("events.distanceUnderOneKm")
              : t("events.distanceFromYou", { distance: roundedDistance })
  const errorText =
    state.status === "error"
      ? `${t(`filters.${state.key}`)} ${t("filters.nearbyFallbackHint")}`
      : ""
  const locating = state.status === "locating"
  const visitorPosition = state.status === "located" ? state.position : null
  const visitorPlace = state.status === "located" ? state.place : undefined
  // A new object on each render would re-frame the map.
  const visitor = useMemo(
    () => (visitorPosition ? { ...visitorPosition, place: visitorPlace } : null),
    [visitorPosition, visitorPlace]
  )

  return (
    <div className="lg:grid lg:grid-cols-12 lg:gap-x-12">
      {hasMap ? (
        <div className="lg:col-span-7">
          <EventMapWrapper
            latitude={latitude}
            longitude={longitude}
            title={venue.title}
            locale={locale}
            suggestions={suggestions}
            neighbours={neighbours}
            labels={labels}
            visitor={visitor}
          />
        </div>
      ) : null}
      <div className={hasMap ? "mt-8 lg:col-span-5 lg:mt-0" : "lg:col-span-12"}>
        <p className="text-ed-mute text-ev-label font-medium">{t("events.address")}</p>
        <address className="mt-1.5 not-italic">
          <span className="text-foreground text-ev-data block font-medium break-words">
            {venue.location}
          </span>
          <span className="text-ed-bone text-ev-meta block">
            {venue.postalCode} {formatCity(venue.city)}
          </span>
        </address>
        <div className="mt-5 flex flex-wrap gap-3">
          {directionsHref ? (
            <a
              href={directionsHref}
              target="_blank"
              rel="noopener noreferrer"
              className={BUTTON_SECONDARY}
            >
              {t("events.directions")}
              <ExternalLink className="size-5" aria-hidden="true" />
              <span className="sr-only"> {t("a11y.newTab")}</span>
            </a>
          ) : null}
          {located ? (
            <button
              ref={locateRef}
              type="button"
              onClick={locate}
              aria-disabled={locating ? true : undefined}
              className={BUTTON_SECONDARY}
            >
              {locating ? (
                <LoaderCircle className="size-5 motion-safe:animate-spin" aria-hidden="true" />
              ) : (
                <LocateFixed className="size-5" aria-hidden="true" />
              )}
              {t(locating ? "events.locating" : "events.locate")}
            </button>
          ) : null}
          {state.status === "located" ? (
            <button type="button" onClick={hide} className={BUTTON_QUIET}>
              {t("events.hideLocation")}
            </button>
          ) : null}
        </div>
        {located ? (
          <>
            <p role="status" className="text-ed-bone text-ev-meta mt-3 min-h-6">
              {statusText}
            </p>
            <p role="alert" className="text-ev-meta text-red-300 empty:hidden">
              {errorText}
            </p>
            {state.status === "error" ? (
              <PlaceSearch
                onSelect={choosePlace}
                label={t("filters.nearbyTown")}
                className="mt-4"
              />
            ) : null}
          </>
        ) : null}
        {children}
      </div>
    </div>
  )
}
