import { runInNewContext } from "node:vm"
import { describe, expect, it } from "vitest"
import { A11Y_PREPAINT_SCRIPT } from "@/lib/a11y/prepaint"
import {
  A11Y_STORAGE_KEY,
  DEFAULT_PREFERENCES,
  LEGACY_CONTRAST_KEY,
  applyPreferences,
  parsePreferences,
  readAppliedPreferences,
  serializePreferences,
  textSizeForDynamicType,
} from "@/lib/a11y/preferences"

/** Just enough of an element for the script and applyPreferences. */
const fakeRoot = () => {
  const attributes = new Map<string, string>()
  const classes = new Set<string>()
  return {
    attributes,
    classes,
    getAttribute: (name: string) => attributes.get(name) ?? null,
    setAttribute: (name: string, value: string) => void attributes.set(name, value),
    removeAttribute: (name: string) => void attributes.delete(name),
    appendChild: () => {},
    removeChild: () => {},
    classList: {
      add: (name: string) => void classes.add(name),
      contains: (name: string) => classes.has(name),
      toggle: (name: string, force: boolean) =>
        void (force ? classes.add(name) : classes.delete(name)),
    },
  }
}

type Device = { moreContrast?: boolean; iosBodyPx?: number; storageThrows?: boolean }

const runScript = (storage: Record<string, string>, device: Device = {}) => {
  const root = fakeRoot()
  runInNewContext(A11Y_PREPAINT_SCRIPT, {
    document: {
      documentElement: root,
      createElement: () => ({ style: {} }),
    },
    localStorage: {
      getItem: (key: string) => {
        if (device.storageThrows) throw new Error("denied")
        return storage[key] ?? null
      },
    },
    window: { matchMedia: true, CSS: device.iosBodyPx !== undefined },
    matchMedia: () => ({ matches: !!device.moreContrast }),
    navigator: { maxTouchPoints: device.iosBodyPx !== undefined ? 5 : 0 },
    CSS: { supports: () => true },
    getComputedStyle: () => ({ fontSize: `${device.iosBodyPx}px` }),
  })
  return root
}

const applied = (root: ReturnType<typeof fakeRoot>) =>
  readAppliedPreferences(root as unknown as HTMLElement)

describe("A11Y_PREPAINT_SCRIPT", () => {
  it.each([
    serializePreferences({ textSize: 125, contrast: "high", reading: "falc" }),
    serializePreferences({ textSize: 150, contrast: "default", reading: "default" }),
    serializePreferences(DEFAULT_PREFERENCES),
  ])("applies a saved choice exactly like applyPreferences: %s", (raw) => {
    const viaScript = runScript({ [A11Y_STORAGE_KEY]: raw })
    const viaApp = fakeRoot()
    applyPreferences(viaApp as unknown as HTMLElement, parsePreferences(raw)!)
    expect(applied(viaScript)).toEqual(applied(viaApp))
    expect(viaScript.attributes.has("data-a11y-detected")).toBe(false)
  })

  it("ignores unknown values instead of applying them", () => {
    const root = runScript({ [A11Y_STORAGE_KEY]: '{"textSize":300,"contrast":"neon","reading":1}' })
    expect(applied(root)).toEqual(DEFAULT_PREFERENCES)
    expect(parsePreferences('{"textSize":300,"contrast":"neon","reading":1}')).toEqual(
      DEFAULT_PREFERENCES
    )
  })

  it("survives corrupted storage and storage that throws", () => {
    expect(applied(runScript({ [A11Y_STORAGE_KEY]: "{not json" }))).toEqual(DEFAULT_PREFERENCES)
    expect(applied(runScript({}, { storageThrows: true }))).toEqual(DEFAULT_PREFERENCES)
  })

  it("keeps the former contrast toggle's choice", () => {
    const root = runScript({ [LEGACY_CONTRAST_KEY]: "true" })
    expect(applied(root).contrast).toBe("high")
    expect(root.attributes.has("data-a11y-detected")).toBe(false)
  })

  it("follows a device asking for more contrast until the visitor chooses", () => {
    const root = runScript({}, { moreContrast: true })
    expect(applied(root).contrast).toBe("high")
    expect(root.getAttribute("data-a11y-detected")).toBe("contrast")

    const saved = serializePreferences(DEFAULT_PREFERENCES)
    const chosen = runScript({ [A11Y_STORAGE_KEY]: saved }, { moreContrast: true })
    expect(applied(chosen).contrast).toBe("default")
  })

  it.each([
    [17, 100],
    [19, 100],
    [21, 125],
    [23, 125],
    [28, 150],
    [53, 150],
  ] as const)("maps an iOS body text of %ipx to %i %%", (px, size) => {
    expect(textSizeForDynamicType(px)).toBe(size)
    const root = runScript({}, { iosBodyPx: px })
    expect(applied(root).textSize).toBe(size)
    expect(root.getAttribute("data-a11y-detected")).toBe(size === 100 ? null : "text-size")
  })
})

describe("parsePreferences", () => {
  it("returns null when nothing was saved", () => {
    expect(parsePreferences(null)).toBeNull()
    expect(parsePreferences("[]")).toBeNull()
    expect(parsePreferences("null")).toBeNull()
  })

  it("round-trips a saved choice", () => {
    const preferences = { textSize: 150, contrast: "high", reading: "falc" } as const
    expect(parsePreferences(serializePreferences(preferences))).toEqual(preferences)
  })
})
