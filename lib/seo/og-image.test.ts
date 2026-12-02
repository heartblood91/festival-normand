import { describe, expect, it } from "vitest"
import { DEFAULT_OG_IMAGE, ogImages } from "./og-image"

describe("ogImages", () => {
  it("keeps the page's own picture", () => {
    expect(ogImages("/media/abbaye.jpg")).toEqual([{ url: "/media/abbaye.jpg" }])
  })

  it("falls back to the festival poster", () => {
    expect(ogImages(null)).toEqual([{ url: DEFAULT_OG_IMAGE }])
    expect(ogImages("")).toEqual([{ url: DEFAULT_OG_IMAGE }])
  })
})
