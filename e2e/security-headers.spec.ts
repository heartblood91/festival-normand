import { test, expect } from "@playwright/test"

// Clickjacking, MIME sniffing and referrer leaks are closed by response headers.
test.describe("Security headers", () => {
  for (const path of ["/fr", "/fr/admin/login", "/api/healthz"]) {
    test(`${path} sends the security headers`, async ({ request }) => {
      const response = await request.get(path, { maxRedirects: 0 })
      const headers = response.headers()
      expect(headers["content-security-policy"]).toContain("frame-ancestors 'self'")
      expect(headers["content-security-policy"]).toContain("object-src 'none'")
      expect(headers["x-frame-options"]).toBe("SAMEORIGIN")
      expect(headers["x-content-type-options"]).toBe("nosniff")
      expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin")
      expect(headers["strict-transport-security"]).toContain("max-age=")
      expect(headers["permissions-policy"]).toContain("camera=()")
      expect(headers["x-powered-by"]).toBeUndefined()
    })
  }
})
