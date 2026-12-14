import { describe, it, expect } from "vitest"

import { DEFAULT_EVENT_IMAGE } from "@/lib/events/default-image"
import { genericCoverUrls, splitEventVisuals } from "./generic-covers"

describe("genericCoverUrls", () => {
  it("always lists the default visual", () => {
    expect(genericCoverUrls([])).toEqual([DEFAULT_EVENT_IMAGE])
  })

  it("lists a cover reused in three towns, not one shared by a single place", () => {
    const rows = [
      { coverImage: "poster", city: "Caen" },
      { coverImage: "poster", city: "Rouen" },
      { coverImage: "poster", city: " ROUEN " },
      { coverImage: "poster", city: "Évreux" },
      { coverImage: "lessay", city: "Lessay" },
      { coverImage: "lessay", city: "lessay" },
      { coverImage: "pair", city: "Bayeux" },
      { coverImage: "pair", city: "Lisieux" },
      { coverImage: null, city: "Alençon" },
    ]
    expect(genericCoverUrls(rows)).toEqual([DEFAULT_EVENT_IMAGE, "poster"])
  })

  it("does not repeat the default visual when events use it", () => {
    const rows = ["Caen", "Rouen", "Évreux"].map((city) => ({
      coverImage: DEFAULT_EVENT_IMAGE,
      city,
    }))
    expect(genericCoverUrls(rows)).toEqual([DEFAULT_EVENT_IMAGE])
  })
})

describe("splitEventVisuals", () => {
  it("puts the first real photo first and drops the poster from the photos", () => {
    const visuals = splitEventVisuals([{ url: "poster" }, { url: "a" }, { url: "b" }], ["poster"])
    expect(visuals).toEqual({ photos: [{ url: "a" }, { url: "b" }], illustration: null })
  })

  it("keeps the poster as an illustration only when there is nothing else", () => {
    expect(splitEventVisuals([{ url: "poster" }], ["poster"])).toEqual({
      photos: [],
      illustration: { url: "poster" },
    })
  })

  it("leaves events with their own photos unchanged", () => {
    const sources = [{ url: "a", credit: "© A" }, { url: "b" }]
    expect(splitEventVisuals(sources, [DEFAULT_EVENT_IMAGE])).toEqual({
      photos: sources,
      illustration: null,
    })
  })
})
