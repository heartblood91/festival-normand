"use client"

import { useEffect, useEffectEvent, useMemo, useRef } from "react"
import { useLocale, useTranslations } from "next-intl"
import maplibregl from "maplibre-gl"
import type { FeatureCollection, Point } from "geojson"
import "maplibre-gl/dist/maplibre-gl.css"
import { mapLocale } from "@/lib/map/map-locale"
import { MAP_FONT_BOLD, MAP_STYLE, setupMapLabels } from "@/lib/map/style"
import { MAP_COLORS } from "@/lib/map/colors"
import { formatEventDate } from "@/lib/utils/format-date"
import type { MapEventItem } from "@/lib/queries/events"
import { NORMANDY_LNG_LAT_BOUNDS } from "@/lib/geo/normandy"
import { idsInView, placedEvents } from "@/lib/map/placed-events"
import { formatCity } from "@/lib/text/title-case"
import { Notice } from "@/components/editorial/notice"
import { addUserLocation } from "@/lib/map/user-location"
import { useUserLocationLabels } from "@/components/map/use-user-location-labels"

/** What the page may ask of a map once it is usable. */
export type MapControls = {
  /** Centre the map on an event and open its popup; Escape or closing it returns the focus. */
  showEvent: (id: string) => void
  /** Frame every event again, as when the map opened. */
  showAll: () => void
}

type EventsMapProps = {
  events: MapEventItem[]
  /** Frame the whole region instead of zooming on the events. */
  showWholeNormandy?: boolean
  /** Require ctrl/⌘ + scroll to zoom, so the page keeps scrolling over the map. */
  cooperativeGestures?: boolean
  className?: string
  /** Called with the controls once the map is usable, and with null when it goes away. */
  onReady?: (controls: MapControls | null) => void
  /** Called with the ids of the events inside the view, after each move. */
  onViewportChange?: (ids: string[]) => void
  /** Where screen reader users find the same events as a list: the programme's « Liste »
   * toggle, or (home page) the department links next to the map. */
  listHint?: "toggle" | "departments"
}

type PopupProps = {
  title: string
  slug: string
  categoryLabel: string
  city: string
  dateStart: string
  timeStart: string
}

// Past the cluster zoom (12), so the shown event stands as its own pin.
const SHOW_EVENT_ZOOM = 13

const escapeHtml = (str: string): string =>
  str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")

/** Rasterizes each marker image once; markers that fail to load fall back to a pin. */
const loadMarkers = async (map: maplibregl.Map, urls: string[]): Promise<Set<string>> => {
  const loaded = await Promise.all(
    urls.map(async (url) => {
      try {
        const img = new Image(64, 80)
        img.crossOrigin = "anonymous"
        img.src = url
        await img.decode()
        if (!map.hasImage(url)) map.addImage(url, img, { pixelRatio: 2 })
        return url
      } catch {
        return null
      }
    })
  )
  return new Set(loaded.filter((url): url is string => url !== null))
}

const popupHtml = (props: PopupProps, href: string, linkLabel: string) => {
  const meta = [props.categoryLabel, props.city, props.dateStart, props.timeStart].filter(Boolean)
  const { amber, cream, bone, panel, panelBorder } = MAP_COLORS
  return `<div style="background:${panel};border:1px solid ${panelBorder};padding:14px 16px 8px;font-family:var(--font-sans),Inter,sans-serif;">
    <h3 style="font-size:0.9375rem;font-weight:600;line-height:1.35;margin:0 24px 6px 0;color:${cream};">${escapeHtml(props.title)}</h3>
    <p style="font-size:0.8125rem;line-height:1.5;margin:0;color:${bone};">${meta.map(escapeHtml).join(" · ")}</p>
    <a href="${escapeHtml(href)}" style="display:inline-flex;align-items:center;min-height:44px;font-size:0.9375rem;font-weight:600;color:${amber};text-underline-offset:4px;">${escapeHtml(linkLabel)}</a>
  </div>`
}

const EventsMap = ({
  events,
  showWholeNormandy = false,
  cooperativeGestures = false,
  className = "border-primary/20 h-[500px] w-full border md:h-[650px]",
  onReady,
  onViewportChange,
  listHint = "toggle",
}: EventsMapProps) => {
  const locale = useLocale()
  const t = useTranslations()
  const mapContainer = useRef<HTMLDivElement>(null)
  const mapRef = useRef<maplibregl.Map | null>(null)
  const locationLabels = useUserLocationLabels()

  // Stable across renders: a new array would tear the map down and build it again.
  const validEvents = useMemo(() => placedEvents(events), [events])
  const reportReady = useEffectEvent((controls: MapControls | null) => onReady?.(controls))
  const reportView = useEffectEvent((ids: string[]) => onViewportChange?.(ids))

  useEffect(() => {
    if (!mapContainer.current || mapRef.current) return

    const map = new maplibregl.Map({
      container: mapContainer.current,
      style: MAP_STYLE,
      center: [-0.5, 48.8],
      zoom: 7,
      scrollZoom: true,
      cooperativeGestures,
      locale: mapLocale(locale),
    })

    map.addControl(new maplibregl.NavigationControl(), "top-right")
    const removeUserLocation = addUserLocation(map, locationLabels)
    map.once("style.load", () => setupMapLabels(map, locale))

    const popupProps = (event: (typeof validEvents)[number]): PopupProps => ({
      title: event.title,
      slug: event.slug,
      categoryLabel: t(`categories.${event.category}`),
      city: event.city ? formatCity(event.city) : "",
      dateStart: event.dateStart ? formatEventDate(event.dateStart, locale) : "",
      timeStart: event.timeStart?.slice(0, 5) || "",
    })

    let popup: maplibregl.Popup | null = null
    // The opener gets the focus back when the popup closes (close button, Escape, map click).
    const showPopup = (coords: [number, number], props: PopupProps, opener?: HTMLElement) => {
      const previous = popup
      popup = null
      previous?.remove()
      const current = new maplibregl.Popup({
        offset: 15,
        closeButton: true,
        closeOnClick: true,
        maxWidth: "280px",
        className: "pel-popup",
      })
        .setLngLat(coords)
        .setHTML(popupHtml(props, `/${locale}/evenement/${props.slug}`, t("events.viewEvent")))
      popup = current
      current.on("close", () => {
        // A popup replaced by another one leaves the focus where it is.
        if (popup !== current) return
        popup = null
        if (opener?.isConnected) opener.focus()
      })
      current.addTo(map)
      current.getElement().addEventListener("keydown", (event) => {
        if (event.key === "Escape") current.remove()
      })
    }

    const showEvent = (id: string) => {
      const event = validEvents.find((item) => item.id === id)
      if (!event) return
      const opener =
        document.activeElement instanceof HTMLElement ? document.activeElement : undefined
      const coords: [number, number] = [event.longitude, event.latitude]
      map.easeTo({ center: coords, zoom: Math.max(map.getZoom(), SHOW_EVENT_ZOOM) })
      showPopup(coords, popupProps(event), opener)
      // The popup's focus scrolls just enough, leaving its title under the sticky header.
      mapContainer.current?.scrollIntoView({ block: "center" })
    }

    const frameEvents = (animate: boolean) => {
      if (showWholeNormandy) {
        map.fitBounds(NORMANDY_LNG_LAT_BOUNDS, { padding: 20, duration: 0 })
      } else if (validEvents.length > 0) {
        const bounds = new maplibregl.LngLatBounds()
        validEvents.forEach((e) => bounds.extend([e.longitude, e.latitude]))
        const narrow = (mapContainer.current?.clientWidth ?? 0) < 640
        // An explicit `duration: undefined` would override MapLibre's default and stall the move.
        map.fitBounds(bounds, {
          padding: narrow ? 24 : 60,
          maxZoom: 12,
          ...(animate ? {} : { duration: 0 }),
        })
      }
    }

    const viewChanged = () => {
      const bounds = map.getBounds()
      reportView(
        idsInView(validEvents, [
          bounds.getWest(),
          bounds.getSouth(),
          bounds.getEast(),
          bounds.getNorth(),
        ])
      )
    }

    map.on("load", async () => {
      const markers = await loadMarkers(map, [
        ...new Set(validEvents.flatMap((event) => (event.pin.marker ? [event.pin.marker] : []))),
      ])
      // The component may have unmounted while the images loaded.
      if (mapRef.current !== map) return
      const geojson: FeatureCollection = {
        type: "FeatureCollection",
        features: validEvents.map((event) => ({
          type: "Feature",
          geometry: {
            type: "Point",
            coordinates: [event.longitude, event.latitude],
          },
          properties: {
            id: event.id,
            category: event.category,
            ...popupProps(event),
            ...(event.pin.marker && markers.has(event.pin.marker)
              ? { pinMarker: event.pin.marker }
              : {}),
          },
        })),
      }

      map.addSource("events", {
        type: "geojson",
        data: geojson,
        cluster: true,
        clusterMaxZoom: 12,
        clusterRadius: 60,
        generateId: true,
      })

      // Cluster circles — amber with count
      map.addLayer({
        id: "clusters",
        type: "circle",
        source: "events",
        filter: ["has", "point_count"],
        paint: {
          "circle-color": MAP_COLORS.amber,
          "circle-radius": ["step", ["get", "point_count"], 16, 10, 20, 50, 26, 100, 32],
          "circle-stroke-color": MAP_COLORS.cream,
          "circle-stroke-width": 2,
          "circle-opacity": 1,
        },
      })

      // Cluster count text
      map.addLayer({
        id: "cluster-count",
        type: "symbol",
        source: "events",
        filter: ["has", "point_count"],
        layout: {
          "text-field": ["get", "point_count_abbreviated"],
          "text-font": MAP_FONT_BOLD,
          "text-size": 14,
        },
        paint: {
          "text-color": MAP_COLORS.ink,
        },
      })

      // Individual markers: amber like every public map; only a theme's marker image differs
      // Amber glow under the hovered pin (feature-state, no animation)
      map.addLayer({
        id: "unclustered-halo",
        type: "circle",
        source: "events",
        filter: ["!", ["has", "point_count"]],
        paint: {
          "circle-color": MAP_COLORS.amber,
          "circle-radius": 20,
          "circle-blur": 0.8,
          "circle-opacity": ["case", ["boolean", ["feature-state", "hover"], false], 0.6, 0],
        },
      })

      map.addLayer({
        id: "unclustered-point",
        type: "circle",
        source: "events",
        filter: ["all", ["!", ["has", "point_count"]], ["!", ["has", "pinMarker"]]],
        paint: {
          "circle-color": MAP_COLORS.amber,
          "circle-radius": ["case", ["boolean", ["feature-state", "hover"], false], 11, 8],
          "circle-stroke-color": MAP_COLORS.cream,
          "circle-stroke-width": 2,
          "circle-opacity": 1,
        },
      })

      // Themed events with a custom marker image (e.g. Millennium)
      map.addLayer({
        id: "themed-point",
        type: "symbol",
        source: "events",
        filter: ["all", ["!", ["has", "point_count"]], ["has", "pinMarker"]],
        layout: {
          "icon-image": ["get", "pinMarker"],
          "icon-anchor": "bottom",
          "icon-allow-overlap": true,
        },
      })

      // Framed at once: the map shows (and lists its events) as it will stay.
      frameEvents(false)

      // Click on cluster → zoom in
      map.on("click", "clusters", (e) => {
        const features = map.queryRenderedFeatures(e.point, { layers: ["clusters"] })
        if (!features.length) return
        const clusterId = features[0].properties?.cluster_id
        const source = map.getSource("events") as maplibregl.GeoJSONSource
        source
          .getClusterExpansionZoom(clusterId)
          .then((zoom) =>
            map.easeTo({
              center: (features[0].geometry as Point).coordinates as [number, number],
              zoom,
            })
          )
          .catch(() => {})
      })

      // Click on individual marker → rich popup
      const openPopup = (e: maplibregl.MapLayerMouseEvent) => {
        const feature = e.features?.[0]
        if (!feature) return
        const coords = (feature.geometry as Point).coordinates.slice() as [number, number]
        showPopup(coords, feature.properties as PopupProps)
      }
      map.on("click", "unclustered-point", openPopup)
      map.on("click", "themed-point", openPopup)

      // Cursor pointer on hover
      map.on("mouseenter", "clusters", () => {
        map.getCanvas().style.cursor = "pointer"
      })
      map.on("mouseleave", "clusters", () => {
        map.getCanvas().style.cursor = ""
      })
      let hovered: string | number | undefined
      const setHover = (id: string | number | undefined) => {
        if (hovered !== undefined)
          map.setFeatureState({ source: "events", id: hovered }, { hover: false })
        hovered = id
        if (id !== undefined) map.setFeatureState({ source: "events", id }, { hover: true })
      }
      for (const layer of ["unclustered-point", "themed-point"]) {
        map.on("mousemove", layer, (e) => {
          map.getCanvas().style.cursor = "pointer"
          setHover(e.features?.[0]?.id)
        })
        map.on("mouseleave", layer, () => {
          map.getCanvas().style.cursor = ""
          setHover(undefined)
        })
      }

      map.on("moveend", viewChanged)
      viewChanged()
      reportReady({ showEvent, showAll: () => frameEvents(true) })
    })

    mapRef.current = map

    return () => {
      reportReady(null)
      removeUserLocation()
      map.remove()
      mapRef.current = null
    }
  }, [validEvents, locale, t, showWholeNormandy, cooperativeGestures, locationLabels])

  if (validEvents.length === 0 && !showWholeNormandy) {
    return <Notice role="status">{t("a11y.noGpsEvents")}</Notice>
  }

  return (
    <>
      <div
        ref={mapContainer}
        className={className}
        role="region"
        aria-label={t("a11y.mapDescription")}
      />
      <p className="sr-only">
        {t(listHint === "departments" ? "a11y.mapSrOnlyDepartments" : "a11y.mapSrOnly")}
      </p>
    </>
  )
}

export { EventsMap }
