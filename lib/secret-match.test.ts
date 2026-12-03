import { describe, it, expect } from "vitest"
import { secretMatches } from "./secret-match"

describe("secretMatches", () => {
  it("matches only the exact secret", () => {
    expect(secretMatches("s3cret", "s3cret")).toBe(true)
    expect(secretMatches("s3cre", "s3cret")).toBe(false)
    expect(secretMatches("s3cret-and-more", "s3cret")).toBe(false)
  })

  it("never matches when the secret is unset or empty", () => {
    expect(secretMatches("", "")).toBe(false)
    expect(secretMatches(null, undefined)).toBe(false)
    expect(secretMatches("anything", undefined)).toBe(false)
    expect(secretMatches("", "s3cret")).toBe(false)
  })
})
