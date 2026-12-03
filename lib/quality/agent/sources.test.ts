import { beforeEach, describe, expect, it, vi } from "vitest"

const { mockFetchPage } = vi.hoisted(() => ({ mockFetchPage: vi.fn() }))

vi.mock("@/lib/events/fetch-public-page", () => ({ fetchPublicPage: mockFetchPage }))

import { htmlToText, loadSources, type AgentEvent } from "./sources"

const event = {
  id: "e1",
  titleFr: "Illumination",
  descriptionFr: "<p>Visite aux chandelles.</p>",
  location: "Église",
  city: "Bayeux",
  postalCode: "14400",
  department: "CALVADOS",
  dateStart: new Date("2027-05-22T19:00:00Z"),
  dateEnd: null,
  timeStart: null,
  pricingType: "UNKNOWN",
  pricingFr: null,
  email: null,
  phone: null,
  website: "https://mairie.example.fr",
  latitude: null,
  longitude: null,
  coverImage: null,
  coverImageAltFr: null,
  coverImageAltFailedAt: null,
  tourinsoftId: null,
  textsCorrectedAt: null,
  spellingCheck: null,
  organizer: "Mairie",
} satisfies AgentEvent

describe("htmlToText", () => {
  it("keeps the visible text, one line per block, without scripts or entities", () => {
    expect(
      htmlToText(
        "<html><head><style>p{}</style><script>alert(1)</script></head><body><h1>Agenda</h1><p>Visite &agrave; 21h&nbsp;: entr&#233;e libre</p><!-- x --></body></html>"
      )
    ).toBe("Agenda\nVisite &agrave; 21h : entrée libre")
  })
})

describe("loadSources", () => {
  beforeEach(() => {
    mockFetchPage.mockReset()
  })

  it("labels the sheet and reads the website through fetchPublicPage", async () => {
    mockFetchPage.mockResolvedValue({
      url: "https://mairie.example.fr/",
      html: "<p>Entrée gratuite</p>",
    })
    const { sources, websiteError } = await loadSources(event, true)
    expect(mockFetchPage).toHaveBeenCalledWith("https://mairie.example.fr/")
    expect(sources[0]).toMatchObject({ id: "fiche", label: "Fiche de l'événement" })
    expect(sources[0].text).toContain("Description : Visite aux chandelles.")
    expect(sources[0].text).not.toContain("E-mail :")
    expect(sources[1]).toEqual({
      id: "site",
      label: "https://mairie.example.fr/",
      text: "Entrée gratuite",
    })
    expect(websiteError).toBeNull()
  })

  it("goes on with the sheet alone when the website cannot be read", async () => {
    mockFetchPage.mockImplementation(async () => {
      throw new Error("Private address")
    })
    const { sources, websiteError } = await loadSources(event, true)
    expect(sources).toHaveLength(1)
    expect(websiteError).toBe("Private address")
  })

  it("never fetches a non-http website", async () => {
    await loadSources({ ...event, website: "file:///etc/passwd" }, true)
    expect(mockFetchPage).not.toHaveBeenCalled()
  })
})
