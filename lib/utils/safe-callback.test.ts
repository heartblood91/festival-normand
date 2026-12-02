import { describe, expect, it } from "vitest"
import { safeCallbackUrl } from "./safe-callback"

describe("safeCallbackUrl", () => {
  it("keeps a local path with its query", () => {
    expect(safeCallbackUrl("/fr/admin/events?page=2")).toBe("/fr/admin/events?page=2")
  })

  it.each([
    null,
    "",
    "javascript:alert(document.cookie)",
    "https://evil.example/admin",
    "//evil.example",
    "/\\evil.example",
    "/\t/evil.example",
    "\\\\evil.example",
  ])("falls back to the admin for %j", (value) => {
    expect(safeCallbackUrl(value)).toBe("/admin")
  })
})
