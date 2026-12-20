import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

type Module = typeof import("@/lib/geo/user-position")

const caen = { coords: { latitude: 49.1829, longitude: -0.3707 } } as GeolocationPosition
const rouen = { coords: { latitude: 49.4431, longitude: 1.0993 } } as GeolocationPosition

type PermissionStub = { state: PermissionState; change: (() => void) | null }

/** A browser whose geolocation permission is `state`; `change` flips it like the user would. */
const browser = (state: PermissionState) => {
  const permission: PermissionStub = { state, change: null }
  const watchers = new Map<number, PositionCallback>()
  let nextId = 1
  const watchPosition = vi.fn((success: PositionCallback) => {
    watchers.set(nextId, success)
    return nextId++
  })
  const clearWatch = vi.fn((id: number) => watchers.delete(id))
  vi.stubGlobal("navigator", {
    geolocation: { watchPosition, clearWatch },
    permissions: {
      query: vi.fn(async () => ({
        get state() {
          return permission.state
        },
        addEventListener: (_: string, listener: () => void) => {
          permission.change = listener
        },
      })),
    },
  })
  const move = (position: GeolocationPosition) => watchers.forEach((success) => success(position))
  return { permission, watchPosition, clearWatch, watchers, move }
}

describe("user position", () => {
  let store: Module

  beforeEach(async () => {
    // The store keeps module state: each test starts from a fresh page.
    vi.resetModules()
    store = await import("@/lib/geo/user-position")
  })
  afterEach(() => vi.unstubAllGlobals())

  it("shows the dot without asking when the site is already allowed", async () => {
    const device = browser("granted")
    const listener = vi.fn()

    store.subscribeUserPosition(listener)
    await vi.waitFor(() => expect(device.watchPosition).toHaveBeenCalledTimes(1))
    device.move(caen)

    expect(listener).toHaveBeenLastCalledWith({ latitude: 49.1829, longitude: -0.3707 })
  })

  it("never watches (so never prompts) before the visitor allows it", async () => {
    const device = browser("prompt")
    const listener = vi.fn()

    store.subscribeUserPosition(listener)
    await Promise.resolve()
    await Promise.resolve()

    expect(device.watchPosition).not.toHaveBeenCalled()
    expect(listener).not.toHaveBeenCalled()
  })

  it("shares a requested position with every map, present and later", async () => {
    browser("prompt")
    const first = vi.fn()
    store.subscribeUserPosition(first)

    store.shareUserPosition(caen)
    const later = vi.fn()
    store.subscribeUserPosition(later)

    expect(first).toHaveBeenLastCalledWith({ latitude: 49.1829, longitude: -0.3707 })
    expect(later).toHaveBeenLastCalledWith({ latitude: 49.1829, longitude: -0.3707 })
  })

  it("follows the visitor once they allow the site", async () => {
    const device = browser("prompt")
    const listener = vi.fn()
    store.subscribeUserPosition(listener)
    await vi.waitFor(() => expect(device.permission.change).not.toBeNull())

    device.permission.state = "granted"
    device.permission.change?.()
    device.move(rouen)

    expect(listener).toHaveBeenLastCalledWith({ latitude: 49.4431, longitude: 1.0993 })
  })

  it("removes the dot when the permission is revoked", async () => {
    const device = browser("granted")
    const listener = vi.fn()
    store.subscribeUserPosition(listener)
    await vi.waitFor(() => expect(device.watchPosition).toHaveBeenCalledTimes(1))
    device.move(caen)

    device.permission.state = "denied"
    device.permission.change?.()

    expect(listener).toHaveBeenLastCalledWith(null)
    expect(device.clearWatch).toHaveBeenCalledTimes(1)
  })

  it("hides the dot everywhere until the visitor asks again", async () => {
    const device = browser("granted")
    const listener = vi.fn()
    store.subscribeUserPosition(listener)
    await vi.waitFor(() => expect(device.watchPosition).toHaveBeenCalledTimes(1))
    device.move(caen)

    store.hideUserPosition()
    device.move(rouen)
    expect(listener).toHaveBeenLastCalledWith(null)
    expect(device.watchers.size).toBe(0)

    store.shareUserPosition(rouen)
    expect(listener).toHaveBeenLastCalledWith({ latitude: 49.4431, longitude: 1.0993 })
    expect(device.watchPosition).toHaveBeenCalledTimes(2)
  })

  it("stops watching when the last map goes away", async () => {
    const device = browser("granted")
    const unsubscribe = store.subscribeUserPosition(vi.fn())
    await vi.waitFor(() => expect(device.watchPosition).toHaveBeenCalledTimes(1))

    unsubscribe()

    expect(device.clearWatch).toHaveBeenCalledTimes(1)
  })

  it("works without the Permissions API", async () => {
    vi.stubGlobal("navigator", { geolocation: { watchPosition: vi.fn(), clearWatch: vi.fn() } })
    const listener = vi.fn()

    store.subscribeUserPosition(listener)
    store.shareUserPosition(caen)

    expect(listener).toHaveBeenLastCalledWith({ latitude: 49.1829, longitude: -0.3707 })
  })
})
