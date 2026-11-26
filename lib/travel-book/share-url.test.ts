import { describe, it, expect } from "vitest"
import { SHARE_MAX_STOPS, buildShareUrl, parseShareParam } from "@/lib/travel-book/share-url"

const manyIds = (count: number) => Array.from({ length: count }, (_, i) => `e${i}`)

describe("buildShareUrl", () => {
  it("joins the ids with dots on the parcours path", () => {
    expect(buildShareUrl("https://x.fr", "fr", ["a", "b"])).toBe(
      "https://x.fr/fr/parcours?etapes=a.b"
    )
  })

  it("keeps the first stops only", () => {
    const url = new URL(buildShareUrl("https://x.fr", "en", manyIds(60)))
    expect(url.searchParams.get("etapes")?.split(".")).toHaveLength(SHARE_MAX_STOPS)
  })
})

describe("parseShareParam", () => {
  it.each([
    [undefined, { status: "absent" }],
    ["", { status: "invalid" }],
    ["a.b.a", { status: "ok", ids: ["a", "b"] }],
    ["a..b", { status: "ok", ids: ["a", "b"] }],
    ["a.<script>", { status: "ok", ids: ["a"] }],
    ["$$$", { status: "invalid" }],
    [["a.b", "c"], { status: "ok", ids: ["a", "b"] }],
    ["a".repeat(SHARE_MAX_STOPS * 65 + 1), { status: "invalid" }],
  ])("reads %j", (value, expected) => {
    expect(parseShareParam(value)).toEqual(expected)
  })

  it("keeps the first stops of a longer list", () => {
    expect(parseShareParam(manyIds(60).join("."))).toEqual({
      status: "ok",
      ids: manyIds(SHARE_MAX_STOPS),
    })
  })

  it("round-trips a built link", () => {
    const url = new URL(buildShareUrl("https://x.fr", "fr", ["cm9x1", "cm9x2_b-c"]))
    expect(parseShareParam(url.searchParams.get("etapes") ?? undefined)).toEqual({
      status: "ok",
      ids: ["cm9x1", "cm9x2_b-c"],
    })
  })
})
