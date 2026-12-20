import maplibregl from "maplibre-gl"
import { errorKeyForCode, requestPositionWithRetry, type GeoErrorKey } from "@/lib/geo/position"
import { reportGeolocation } from "@/lib/geo/report"
import { subscribeUserPosition, type UserPosition } from "@/lib/geo/user-position"
import { isInNormandyBounds, NORMANDY_LNG_LAT_BOUNDS } from "@/lib/geo/normandy"

export type UserLocationLabels = {
  /** The dot's name for screen readers. */
  here: string
  /** The map button. */
  locate: string
  locating: string
  errors: Record<GeoErrorKey, string>
}

const MESSAGE_MS = 8_000
const LOCATED_ZOOM = 11

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches

const buildDot = (label: string) => {
  const el = document.createElement("div")
  el.className = "pel-map-me"
  el.setAttribute("role", "img")
  el.setAttribute("aria-label", label)
  return el
}

/**
 * Adds the visitor's blue dot and a "show my location" button to a map. The dot appears by
 * itself when the browser already grants the site its position (or once the visitor located
 * themselves anywhere on the page); the button asks for it and centres the map on it.
 * Returns the cleanup to call before `map.remove()`.
 */
export const addUserLocation = (map: maplibregl.Map, labels: UserLocationLabels) => {
  let marker: maplibregl.Marker | null = null
  let timer: ReturnType<typeof setTimeout> | undefined

  const container = document.createElement("div")
  container.className = "maplibregl-ctrl pel-map-locate"
  const group = document.createElement("div")
  group.className = "maplibregl-ctrl-group"
  const button = document.createElement("button")
  button.type = "button"
  button.className = "maplibregl-ctrl-geolocate"
  button.title = labels.locate
  button.setAttribute("aria-label", labels.locate)
  const icon = document.createElement("span")
  icon.className = "maplibregl-ctrl-icon"
  icon.setAttribute("aria-hidden", "true")
  button.append(icon)
  group.append(button)
  const status = document.createElement("p")
  status.className = "pel-map-locate-status"
  status.setAttribute("role", "status")
  container.append(group, status)

  const say = (text: string, keep = false) => {
    clearTimeout(timer)
    status.textContent = text
    if (text && !keep) timer = setTimeout(() => say(""), MESSAGE_MS)
  }

  const show = (position: UserPosition | null) => {
    if (!position) {
      marker?.remove()
      marker = null
      return
    }
    if (!marker) {
      marker = new maplibregl.Marker({ element: buildDot(labels.here) })
        .setLngLat([position.longitude, position.latitude])
        .addTo(map)
      // Right above the map canvas, under the event pins: a visitor standing at a venue
      // must not hide its marker.
      map.getCanvas().after(marker.getElement())
      return
    }
    marker.setLngLat([position.longitude, position.latitude])
  }

  const locate = async () => {
    if (button.getAttribute("aria-busy") === "true") return
    if (!("geolocation" in navigator)) {
      void reportGeolocation({ source: "map", outcome: "unsupported" })
      say(labels.errors.geoNotSupported)
      return
    }
    button.setAttribute("aria-busy", "true")
    button.classList.add("maplibregl-ctrl-geolocate-waiting")
    say(labels.locating, true)
    try {
      const { coords } = await requestPositionWithRetry("map")
      say("")
      const center: [number, number] = [coords.longitude, coords.latitude]
      const duration = reducedMotion() ? 0 : 600
      if (isInNormandyBounds(coords)) {
        map.easeTo({ center, zoom: Math.max(map.getZoom(), LOCATED_ZOOM), duration })
      } else {
        // Far from Normandy: show both the visitor and the festival rather than an empty map.
        const bounds = new maplibregl.LngLatBounds(NORMANDY_LNG_LAT_BOUNDS).extend(center)
        map.fitBounds(bounds, { padding: 40, duration })
      }
    } catch (error) {
      const code = (error as GeolocationPositionError | undefined)?.code ?? 0
      say(labels.errors[errorKeyForCode(code)])
    } finally {
      button.removeAttribute("aria-busy")
      button.classList.remove("maplibregl-ctrl-geolocate-waiting")
    }
  }

  button.addEventListener("click", () => void locate())
  map.addControl({ onAdd: () => container, onRemove: () => container.remove() }, "top-right")
  const unsubscribe = subscribeUserPosition(show)

  return () => {
    unsubscribe()
    clearTimeout(timer)
    marker?.remove()
  }
}
