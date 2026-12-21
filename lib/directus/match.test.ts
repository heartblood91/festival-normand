import { describe, it, expect, vi } from "vitest"
import {
  differentKinds,
  distanceMeters,
  matchSources,
  titleSimilarity,
  type MatchCandidate,
} from "./match"

const candidate = (overrides: Partial<MatchCandidate> & { id: string }): MatchCandidate => ({
  title: overrides.id,
  slug: overrides.id,
  city: null,
  latitude: null,
  longitude: null,
  dateStart: null,
  ...overrides,
})

// Église Saint-Ouen, Offranville, and a point ~30 m away.
const OFFRANVILLE = { latitude: 49.8712, longitude: 1.0482 }
const NEAR = { latitude: 49.8714, longitude: 1.0485 }
// Festival Saturday, as v1 sends it and as the new site stores it (Paris midnight).
const SATURDAY = new Date("2026-05-30T00:00:00Z")
const SATURDAY_DB = new Date("2026-05-29T22:00:00Z")

describe("directus matching", () => {
  it("measures distances in metres", () => {
    expect(distanceMeters(OFFRANVILLE, NEAR)).toBeGreaterThan(20)
    expect(distanceMeters(OFFRANVILLE, NEAR)).toBeLessThan(40)
  })

  it("ignores festival boilerplate when comparing titles", () => {
    expect(titleSimilarity("Pierres en Lumières 2026 en l'église", "Pierres en lumières")).toBe(0)
    expect(
      titleSimilarity("Le Bosc Féré en lumières au Thuit de l'Oison", "Le Bosc Féré en lumières")
    ).toBeGreaterThan(0.4)
  })

  it("matches by title + commune, then title slug with a numeric suffix", () => {
    const result = matchSources(
      [
        { title: "Lumières à Agy", cities: ["AGY"], latitude: null, longitude: null },
        { title: "Château de Canon", cities: [], latitude: null, longitude: null },
      ],
      [
        candidate({ id: "a", title: "Lumières à Agy", slug: "lumieres-a-agy", city: "Agy" }),
        candidate({ id: "b", title: "Château de Canon", slug: "chateau-de-canon-2", city: "" }),
      ]
    )
    expect(result).toEqual([
      { candidateId: "a", via: "title+commune" },
      { candidateId: "b", via: "slug" },
    ])
  })

  it("matches a renamed event at the same place when titles share a word", () => {
    const [match] = matchSources(
      [{ title: "Le Bosc Féré en lumières au Thuit de l'Oison", cities: [], ...OFFRANVILLE }],
      [
        candidate({ id: "other", title: "Concert", ...NEAR }),
        candidate({ id: "bosc", title: "Le Bosc Féré en lumières", ...NEAR }),
      ]
    )
    expect(match).toEqual({ candidateId: "bosc", via: "geo+title" })
  })

  it("matches the only event at the same spot on the same day, even with a different title", () => {
    const [match] = matchSources(
      [{ title: "Pierres en lumières", cities: [], ...OFFRANVILLE, dateStart: SATURDAY }],
      [candidate({ id: "eglise", title: "Église Saint-Côme", ...NEAR, dateStart: SATURDAY_DB })]
    )
    expect(match).toEqual({ candidateId: "eglise", via: "geo+date" })
  })

  it("does not pair two events at the same spot on different days", () => {
    const [match] = matchSources(
      [{ title: "Pierres en lumières", cities: [], ...OFFRANVILLE, dateStart: SATURDAY }],
      [
        candidate({
          id: "eglise",
          title: "Église Saint-Côme",
          ...NEAR,
          dateStart: new Date("2026-05-30T22:00:00Z"),
        }),
      ]
    )
    expect(match).toBeNull()
  })

  it("never assigns one geo candidate to two sources", () => {
    const result = matchSources(
      [
        { title: "Soirée", cities: [], ...OFFRANVILLE, dateStart: SATURDAY },
        { title: "Nocturne", cities: [], ...OFFRANVILLE, dateStart: SATURDAY },
      ],
      [candidate({ id: "eglise", title: "Église", ...NEAR, dateStart: SATURDAY_DB })]
    )
    expect(result.filter(Boolean)).toHaveLength(1)
  })

  it("tells a concert from a guided tour", () => {
    expect(differentKinds("Concert du chœur", "Visite guidée de la chapelle")).toBe(true)
    expect(differentKinds("Concert du chœur", "Récital d'orgue")).toBe(false)
    expect(differentKinds("Concert", "Chapelle en lumières")).toBe(false)
  })

  // Prod reimport: two 2026 concerts were skipped as the guided tour of their chapel.
  it("keeps two concerts apart from the guided tour of the same chapel", () => {
    const chapel = { latitude: 49.3742, longitude: -1.7895 }
    const result = matchSources(
      [
        {
          title: "Concert à la chapelle Notre-Dame de Barneville",
          cities: ["Barneville-Carteret"],
          ...chapel,
          dateStart: SATURDAY,
        },
        {
          title: "Concert de harpe, chapelle Notre-Dame de Barneville",
          cities: ["Barneville-Carteret"],
          ...chapel,
          dateStart: SATURDAY,
        },
      ],
      [
        candidate({
          id: "tour",
          title: "Visite guidée de la chapelle Notre-Dame de Barneville",
          city: "Barneville-Carteret",
          ...chapel,
          dateStart: SATURDAY_DB,
        }),
      ]
    )
    expect(result).toEqual([null, null])
  })

  it("does not count the commune's name as a shared title word", () => {
    const [match] = matchSources(
      [{ title: "Soirée contée à Barneville-Carteret", cities: ["Barneville-Carteret"], ...NEAR }],
      [
        candidate({
          id: "feu",
          title: "Feux de la Saint-Jean à Barneville-Carteret",
          city: "Barneville-Carteret",
          ...NEAR,
        }),
      ]
    )
    expect(match).toBeNull()
  })

  // Prod reimport: a 2026 concert was skipped as an unpublished "… 2025 …" event at Ry.
  it("never pairs an event whose title names another edition", () => {
    const ry = { latitude: 49.4719, longitude: 1.3436 }
    const [match] = matchSources(
      [{ title: "Concert à l'église de Ry", cities: ["Ry"], ...ry, dateStart: SATURDAY }],
      [
        candidate({
          id: "old",
          title: "Ry en lumières 2025 : concert",
          city: "Ry",
          ...ry,
          dateStart: SATURDAY_DB,
        }),
      ]
    )
    expect(match).toBeNull()
  })

  it("does not match a title slug held by an event in another commune", () => {
    const [match] = matchSources(
      [{ title: "Concert", cities: ["Ry"], latitude: null, longitude: null }],
      [candidate({ id: "elsewhere", title: "Concert", slug: "concert-2", city: "Agy" })]
    )
    expect(match).toBeNull()
  })

  it("does not match by place when two different events share the spot", () => {
    const [match] = matchSources(
      [{ title: "Visite", cities: [], ...OFFRANVILLE }],
      [
        candidate({ id: "x", title: "Concert", ...NEAR }),
        candidate({ id: "y", title: "Exposition", ...NEAR }),
      ]
    )
    expect(match).toBeNull()
  })
  it("ignores events of another edition", () => {
    const [match] = matchSources(
      [
        {
          title: "Lumières à Agy",
          cities: ["AGY"],
          latitude: null,
          longitude: null,
          dateStart: new Date("2026-05-29"),
        },
      ],
      [
        candidate({
          id: "a",
          title: "Lumières à Agy",
          slug: "lumieres-a-agy",
          city: "AGY",
          dateStart: new Date("2025-05-23"),
        }),
      ]
    )
    expect(match).toBeNull()
  })

  it("tolerates the Paris-midnight UTC shift within an edition", () => {
    const [match] = matchSources(
      [
        {
          title: "Lumières à Agy",
          cities: ["AGY"],
          latitude: null,
          longitude: null,
          dateStart: new Date("2026-05-29T00:00:00"),
        },
      ],
      [
        candidate({
          id: "a",
          title: "Lumières à Agy",
          slug: "lumieres-a-agy",
          city: "AGY",
          dateStart: new Date("2026-05-28T22:00:00Z"),
        }),
      ]
    )
    expect(match).toEqual({ candidateId: "a", via: "title+commune" })
  })

  // A formatter per pair of events once took several GB and froze the recovery page.
  it("creates no date formatter while comparing events", () => {
    const formatter = vi.spyOn(Intl, "DateTimeFormat")
    const dateStart = new Date("2026-05-29T00:00:00")
    matchSources(
      Array.from({ length: 20 }, (_, i) => ({
        title: `Veillée ${i}`,
        cities: ["AGY"],
        ...OFFRANVILLE,
        dateStart,
      })),
      Array.from({ length: 20 }, (_, i) =>
        candidate({ id: `c${i}`, title: `Concert ${i}`, city: "AGY", ...NEAR, dateStart })
      )
    )
    expect(formatter).not.toHaveBeenCalled()
    formatter.mockRestore()
  })
})
