// The visitor's device position, shared by every map of the page so each one shows the same
// "you are here" dot. It lives in memory only: never stored, never sent anywhere.

export type UserPosition = { latitude: number; longitude: number }

type Listener = (position: UserPosition | null) => void

const WATCH_OPTIONS: PositionOptions = {
  enableHighAccuracy: false,
  maximumAge: 5 * 60_000,
  timeout: 60_000,
}

let current: UserPosition | null = null
let hidden = false
let granted = false
let watchId: number | null = null
let permissionFollowed = false
const listeners = new Set<Listener>()

const publish = (position: UserPosition | null) => {
  current = position
  listeners.forEach((listener) => listener(position))
}

const fromDevice = ({ coords }: GeolocationPosition): UserPosition => ({
  latitude: coords.latitude,
  longitude: coords.longitude,
})

const stopWatching = () => {
  if (watchId === null) return
  navigator.geolocation.clearWatch(watchId)
  watchId = null
}

// Watching never prompts: it only starts once the browser already grants the site its position.
const startWatching = () => {
  if (!granted || hidden || watchId !== null || listeners.size === 0) return
  if (typeof navigator === "undefined" || !("geolocation" in navigator)) return
  watchId = navigator.geolocation.watchPosition(
    (position) => {
      if (!hidden) publish(fromDevice(position))
    },
    () => {},
    WATCH_OPTIONS
  )
}

const followPermission = async () => {
  if (permissionFollowed) return
  permissionFollowed = true
  try {
    const status = await navigator.permissions.query({ name: "geolocation" })
    const apply = () => {
      granted = status.state === "granted"
      if (granted) startWatching()
      else stopWatching()
      if (status.state === "denied") publish(null)
    }
    apply()
    status.addEventListener("change", apply)
  } catch {
    // No Permissions API (older Safari): the dot only follows explicit requests.
  }
}

/** Called after the visitor asked to be located: every map shows the dot again. */
export const shareUserPosition = (position: GeolocationPosition) => {
  hidden = false
  publish(fromDevice(position))
  startWatching()
}

/** "Masquer ma position": the dot leaves every map until the visitor asks again. */
export const hideUserPosition = () => {
  hidden = true
  stopWatching()
  publish(null)
}

export const subscribeUserPosition = (listener: Listener): (() => void) => {
  listeners.add(listener)
  if (current) listener(current)
  void followPermission()
  startWatching()
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) stopWatching()
  }
}
