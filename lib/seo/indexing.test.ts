import { describe, expect, it } from "vitest"
import { isIndexable } from "./indexing"

describe("isIndexable", () => {
  it("indexes only when production opts in", () => {
    expect(isIndexable({ SITE_INDEXING: "on" })).toBe(true)
    expect(isIndexable({ SITE_INDEXING: " ON " })).toBe(true)
  })

  it("keeps staging, previews and local runs out of the index", () => {
    expect(isIndexable({})).toBe(false)
    expect(isIndexable({ SITE_INDEXING: "off" })).toBe(false)
    expect(isIndexable({ VERCEL_ENV: "preview" })).toBe(false)
  })

  it("follows Vercel production unless told otherwise", () => {
    expect(isIndexable({ VERCEL_ENV: "production" })).toBe(true)
    expect(isIndexable({ VERCEL_ENV: "production", SITE_INDEXING: "off" })).toBe(false)
  })
})
