import { describe, expect, it } from "vitest"
import {
  changedTrackedFields,
  encodeTracked,
  locallyEditedFields,
  parseChildrenPrice,
  parsePhotos,
  planUpstreamChanges,
  readSnapshot,
  sameTrackedValue,
  type TrackedValues,
} from "./tracked-fields"

const values: TrackedValues = {
  titleFr: "Canon",
  descriptionFr: "Le canon tonne.\nVenez nombreux.",
  location: "Château",
  city: "Caen",
  postalCode: "14000",
  department: "CALVADOS",
  category: "VISITES",
  latitude: 49.18,
  longitude: -0.37,
  dateStart: new Date("2027-05-21T00:00:00Z"),
  dateEnd: null,
  timeStart: "21:00:00",
  timeEnd: null,
  pricingFr: null,
  pricingType: "FREE",
  childrenPricingType: "UNKNOWN",
  childrenPriceMin: null,
  childrenPriceMax: null,
  organizer: null,
  email: null,
  phone: null,
  website: null,
  photos: [],
}

const markers = {
  editorEditedFields: [] as string[],
  pricingTypeSetByEditor: false,
  childrenPricingTypeSetByEditor: false,
  humanActionAt: null as Date | null,
}

describe("encodeTracked", () => {
  it("encodes Paris days, short times, pins and blanks", () => {
    expect(encodeTracked(values)).toMatchObject({
      dateStart: "2027-05-21",
      dateEnd: "",
      timeStart: "21:00",
      coordinates: "49.18, -0.37",
      organizer: "",
    })
  })

  it("encodes the feed's source of each photo, in order, and the children's amounts", () => {
    const encoded = encodeTracked({
      ...values,
      childrenPriceMin: 5,
      childrenPriceMax: 8,
      photos: [
        {
          url: "/media/b.jpg",
          sourceUrl: "https://img.fr/b.jpg",
          credit: null,
          title: null,
          order: 2,
        },
        { url: "/media/a.jpg", sourceUrl: null, credit: " OT ", title: "Nef", order: 1 },
      ],
    })
    expect(encoded.childrenPrice).toBe("5-8")
    expect(parseChildrenPrice(encoded.childrenPrice)).toEqual({
      childrenPriceMin: 5,
      childrenPriceMax: 8,
    })
    expect(parseChildrenPrice("")).toEqual({ childrenPriceMin: null, childrenPriceMax: null })
    expect(parsePhotos(encoded.photos)).toEqual([
      { url: "/media/a.jpg", credit: "OT", title: "Nef" },
      { url: "https://img.fr/b.jpg", credit: null, title: null },
    ])
    expect(encodeTracked(values).photos).toBe("")
    expect(parsePhotos("not json")).toEqual([])
  })

  it("treats the form's 0,0 pin as no pin", () => {
    expect(encodeTracked({ ...values, latitude: 0, longitude: 0 }).coordinates).toBe("")
  })
})

describe("sameTrackedValue", () => {
  it("compares descriptions as text, whatever the format", () => {
    expect(
      sameTrackedValue(
        "descriptionFr",
        "Le canon tonne.\nVenez nombreux.",
        "<p>Le canon tonne.</p><p>Venez nombreux.</p>"
      )
    ).toBe(true)
  })

  it("compares photos by image and credit, not by caption", () => {
    const photos = (title: string, credit = "OT") =>
      JSON.stringify([{ url: "https://img.fr/a.jpg", credit, title }])
    expect(sameTrackedValue("photos", photos("Nef"), photos("Chœur"))).toBe(true)
    expect(sameTrackedValue("photos", photos("Nef"), photos("Nef", "Ville de Caen"))).toBe(false)
    expect(sameTrackedValue("photos", photos("Nef"), "")).toBe(false)
  })

  it("ignores pin noise below a few centimetres", () => {
    expect(sameTrackedValue("coordinates", "49.18, -0.37", "49.1800001, -0.37")).toBe(true)
    expect(sameTrackedValue("coordinates", "49.18, -0.37", "49.19, -0.37")).toBe(false)
  })
})

describe("planUpstreamChanges", () => {
  const current = encodeTracked(values)
  const decide = (
    field: keyof typeof current,
    {
      editor,
      upstream,
      baseline,
      edited = true,
    }: { editor: string; upstream: string; baseline?: string | null; edited?: boolean }
  ) =>
    planUpstreamChanges({
      current: { ...current, [field]: editor },
      upstream: { ...current, [field]: upstream },
      baseline: baseline === null ? null : { ...current, [field]: baseline ?? editor },
      markers: { ...markers, editorEditedFields: edited ? [field] : [] },
    }).find((decision) => decision.field === field)

  it("applies the feed to untouched fields", () => {
    expect(decide("city", { editor: "Caen", upstream: "Bayeux", edited: false })).toEqual({
      field: "city",
      action: "apply",
    })
  })

  it("asks when the feed changes an edited field", () => {
    expect(decide("city", { editor: "Caen-la-Mer", upstream: "Bayeux", baseline: "Caen" })).toEqual(
      {
        field: "city",
        action: "pending",
        previousValue: "Caen",
        editorValue: "Caen-la-Mer",
        upstreamValue: "Bayeux",
      }
    )
  })

  it("keeps an edited field quietly while the feed has not moved", () => {
    expect(decide("city", { editor: "Caen-la-Mer", upstream: "Caen", baseline: "Caen" })).toEqual({
      field: "city",
      action: "keep",
    })
  })

  it("reports an edited field already equal to the feed as in sync", () => {
    expect(decide("city", { editor: "Bayeux", upstream: "Bayeux", baseline: "Caen" })).toEqual({
      field: "city",
      action: "in-sync",
    })
  })

  it("never overwrites a differing field before the first baseline", () => {
    expect(
      decide("city", { editor: "Caen-la-Mer", upstream: "Bayeux", baseline: null, edited: false })
    ).toMatchObject({ action: "pending", previousValue: null })
  })

  it("lets an unlocked pricing type follow the feed even without a baseline", () => {
    const decision = planUpstreamChanges({
      current,
      upstream: { ...current, pricingType: "PAID" },
      baseline: null,
      markers,
    }).find((entry) => entry.field === "pricingType")
    expect(decision).toEqual({ field: "pricingType", action: "apply" })
  })

  it("lets category, children's amounts and photos follow the feed without a baseline", () => {
    const upstream = {
      ...current,
      category: "EXPOSITIONS",
      childrenPrice: "5",
      photos: JSON.stringify([{ url: "https://img.fr/a.jpg", credit: null, title: null }]),
    }
    const decisions = planUpstreamChanges({ current, upstream, baseline: null, markers })
    for (const field of ["category", "childrenPrice", "photos"]) {
      expect(decisions.find((entry) => entry.field === field)).toEqual({ field, action: "apply" })
    }
  })

  it("holds every changed field once an editor acted on the event", () => {
    const decisions = planUpstreamChanges({
      current,
      upstream: { ...current, city: "Bayeux", category: "EXPOSITIONS", pricingType: "PAID" },
      baseline: current,
      markers: { ...markers, humanActionAt: new Date("2026-11-10T09:00:00Z") },
    })
    expect(
      decisions.filter((entry) => entry.action === "pending").map((entry) => entry.field)
    ).toEqual(["city", "category", "pricingType"])
    expect(decisions.some((entry) => entry.action === "apply")).toBe(false)
  })

  it("uses the pricing lock as the editor marker", () => {
    const decision = planUpstreamChanges({
      current,
      upstream: { ...current, pricingType: "PAID" },
      baseline: current,
      markers: { ...markers, pricingTypeSetByEditor: true },
    }).find((entry) => entry.field === "pricingType")
    expect(decision).toMatchObject({
      action: "pending",
      editorValue: "FREE",
      upstreamValue: "PAID",
    })
  })
})

describe("locallyEditedFields", () => {
  it("finds local edits, but not proofread texts or locked prices", () => {
    const upstream = encodeTracked(values)
    const current = { ...upstream, city: "Caen-la-Mer", titleFr: "Le Canon", pricingType: "PAID" }
    expect(changedTrackedFields(upstream, current)).toEqual(["titleFr", "city", "pricingType"])
    expect(locallyEditedFields(current, upstream)).toEqual(["city"])
  })
})

describe("readSnapshot", () => {
  it("keeps tracked string entries only", () => {
    expect(readSnapshot({ city: "Caen", other: "x", dateStart: 3 })).toEqual({ city: "Caen" })
    expect(readSnapshot(null)).toBeNull()
  })
})
