import { describe, expect, it } from "vitest"
import { eventStructuredData, jsonForScript } from "./structured-data"

const EVENT = {
  title: "Illumination de l'abbaye",
  description: "<p>Une nuit magique.</p><p>Venez &amp; voyez.</p>",
  dateStart: "2027-05-21T00:00:00.000Z",
  dateEnd: "2027-05-23T00:00:00.000Z",
  timeStart: "20:30",
  timeEnd: "23:59",
  location: "Abbaye aux Hommes",
  city: "Caen",
  postalCode: "14000",
  latitude: 49.18,
  longitude: -0.37,
  pricingType: "FREE" as const,
  organizer: "Ville de Caen",
  website: "https://caen.fr",
}

const options = {
  url: "https://pierresenlumieres.fr/fr/evenement/illumination",
  images: ["/media/abbaye.jpg"],
  locale: "fr" as const,
}

describe("eventStructuredData", () => {
  it("dates the event in Normandy time, with its place and organiser", () => {
    const data = eventStructuredData(EVENT, options)
    expect(data).toMatchObject({
      "@type": "Event",
      name: "Illumination de l'abbaye",
      description: "Une nuit magique. Venez & voyez.",
      startDate: "2027-05-21T20:30:00+02:00",
      endDate: "2027-05-23T23:59:00+02:00",
      isAccessibleForFree: true,
      image: ["https://pierresenlumieres.fr/media/abbaye.jpg"],
      location: {
        name: "Abbaye aux Hommes",
        address: { addressLocality: "Caen", postalCode: "14000", addressCountry: "FR" },
        geo: { latitude: 49.18, longitude: -0.37 },
      },
      organizer: { name: "Ville de Caen", url: "https://caen.fr" },
    })
  })

  it("keeps plain days when times are missing and leaves out unknown facts", () => {
    const data = eventStructuredData(
      {
        ...EVENT,
        dateEnd: null,
        timeStart: null,
        timeEnd: "late",
        latitude: null,
        pricingType: "UNKNOWN",
        organizer: null,
      },
      options
    )
    expect(data?.startDate).toBe("2027-05-21")
    expect(data?.endDate).toBe("2027-05-21")
    expect(data).not.toHaveProperty("isAccessibleForFree")
    expect(data).not.toHaveProperty("organizer")
    expect(data?.location).not.toHaveProperty("geo")
  })

  it("ends a night that runs past midnight on the morning after its last day", () => {
    const data = eventStructuredData(
      { ...EVENT, dateEnd: EVENT.dateStart, timeStart: "22:00", timeEnd: "03:00" },
      options
    )
    expect(data?.startDate).toBe("2027-05-21T22:00:00+02:00")
    expect(data?.endDate).toBe("2027-05-22T03:00:00+02:00")
    const nights = eventStructuredData({ ...EVENT, timeStart: "22:00", timeEnd: "03:00" }, options)
    expect(nights?.endDate).toBe("2027-05-24T03:00:00+02:00")
  })

  it("uses the winter offset outside summer time", () => {
    const data = eventStructuredData({ ...EVENT, dateStart: "2027-01-15T00:00:00.000Z" }, options)
    expect(data?.startDate).toBe("2027-01-15T20:30:00+01:00")
  })
})

describe("jsonForScript", () => {
  it("cannot close the script tag it is written in", () => {
    const json = jsonForScript({ name: "</script><script>alert(1)</script>" })
    expect(json).not.toContain("</script>")
    expect(JSON.parse(json)).toEqual({ name: "</script><script>alert(1)</script>" })
  })
})
