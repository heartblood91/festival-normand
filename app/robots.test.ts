import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"

vi.mock("next/server", () => ({ connection: vi.fn(async () => undefined) }))

import robots from "./robots"

describe("robots", () => {
  describe("in production", () => {
    beforeEach(() => {
      vi.stubEnv("SITE_INDEXING", "on")
    })

    afterEach(() => {
      vi.unstubAllEnvs()
    })

    it("allows all crawlers on public pages", async () => {
      const result = await robots()

      expect(result.rules).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            userAgent: "*",
            allow: "/",
          }),
        ])
      )
    })

    it("disallows admin and API routes", async () => {
      const result = await robots()

      const mainRule = Array.isArray(result.rules)
        ? result.rules.find((r) => r.userAgent === "*")
        : result.rules

      expect(mainRule?.disallow).toContain("/admin/")
      expect(mainRule?.disallow).toContain("/api/")
      // Admin URLs carry the locale prefix.
      expect(mainRule?.disallow).toContain("/fr/admin/")
      expect(mainRule?.disallow).toContain("/en/admin/")
    })

    it("includes sitemap URL", async () => {
      const result = await robots()

      expect(result.sitemap).toBe("https://pierresenlumieres.fr/sitemap.xml")
    })
  })

  it("disallows everything outside production, without a sitemap", async () => {
    vi.stubEnv("SITE_INDEXING", "")
    vi.stubEnv("VERCEL_ENV", "preview")

    const result = await robots()

    expect(result.rules).toEqual([{ userAgent: "*", disallow: "/" }])
    expect(result.sitemap).toBeUndefined()
    vi.unstubAllEnvs()
  })
})
