import { describe, it, expect } from "vitest"

import { DEFAULT_EVENT_IMAGE } from "@/lib/events/default-image"
import { eventPhotoSources } from "./photo-sources"

const photo = (url: string) => ({ url, credit: `© ${url}`, title: null, alt: null })

describe("eventPhotoSources", () => {
  it("keeps the Tourinsoft order when the cover is the first photo", () => {
    const photos = [photo("a"), photo("b")]
    expect(eventPhotoSources({ coverImage: "a", images: [], photos })).toEqual(photos)
  })

  it("puts an uploaded cover in place of the first photo", () => {
    const sources = eventPhotoSources({
      coverImage: "upload",
      images: [],
      photos: [photo("rotated"), photo("b")],
    })
    expect(sources.map((source) => source.url)).toEqual(["upload", "b"])
  })

  it("moves a chosen Tourinsoft photo first, with its credit, without repeating it", () => {
    const sources = eventPhotoSources({
      coverImage: "c",
      images: [],
      photos: [photo("logo"), photo("b"), photo("c")],
    })
    expect(sources.map((source) => source.url)).toEqual(["c", "b"])
    expect(sources[0].credit).toBe("© c")
  })

  it("keeps the photos when there is no cover", () => {
    const photos = [photo("a")]
    expect(eventPhotoSources({ coverImage: null, images: [], photos })).toEqual(photos)
  })

  it("falls back to the cover and images without relational photos", () => {
    expect(eventPhotoSources({ coverImage: "cover", images: ["x"], photos: [] })).toEqual([
      { url: "cover" },
      { url: "x" },
    ])
    expect(eventPhotoSources({ coverImage: null, images: [], photos: [] })).toEqual([
      { url: DEFAULT_EVENT_IMAGE },
    ])
  })
})
