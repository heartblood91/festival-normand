import { describe, expect, it } from "vitest"
import { millenniumCopy } from "@/components/skins/millennium/copy"
import type { Locale } from "@/lib/i18n/config"

describe("millenniumCopy", () => {
  it("uses the editor's texts over the bundled copy", () => {
    expect(millenniumCopy("en", { title: "Millennium", dates: null, cta: null })).toEqual({
      title: "Millennium",
      dates: "1027 – 2027",
      cta: "Millennium events",
    })
  })

  it("offers to discover the theme when it has no published event", () => {
    expect(millenniumCopy("fr", undefined, false).cta).toBe("Découvrir le millénaire")
    expect(millenniumCopy("en", undefined, false).cta).toBe("Discover the millennium")
    expect(millenniumCopy("fr").cta).toBe("Les événements du millénaire")
  })

  // A probe like /apple-touch-icon.png reaches the layout with that file name as locale.
  it("falls back to French for an unknown locale instead of throwing", () => {
    expect(millenniumCopy("apple-touch-icon.png" as Locale).title).toBe(
      "Millénaire de Guillaume le Conquérant"
    )
  })
})
