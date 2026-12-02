import path from "node:path"
import type { NextConfig } from "next"
import createNextIntlPlugin from "next-intl/plugin"

const withNextIntl = createNextIntlPlugin("./lib/i18n/request.ts")

// No script-src yet: Next's inline scripts would need a nonce on every page.
const CONTENT_SECURITY_POLICY = [
  "frame-ancestors 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "form-action 'self'",
].join("; ")

const SECURITY_HEADERS = [
  { key: "Content-Security-Policy", value: CONTENT_SECURITY_POLICY },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Strict-Transport-Security", value: "max-age=63072000" },
  // Geolocation serves "near me" and the itinerary; nothing else is used.
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(self), payment=(), usb=(), browsing-topics=()",
  },
]

const nextConfig: NextConfig = {
  output: "standalone",
  // Always wired: the handler itself picks Redis when REDIS_URL is set at
  // runtime and falls back to Next's file-system cache otherwise (build, dev).
  cacheHandler: path.join(process.cwd(), "lib/cache/redis-cache-handler.mjs"),
  // ISR pages and cached data live a week at most (the Redis key TTL); admin
  // changes expire them right away and the revalidate windows refresh them sooner.
  expireTime: 7 * 24 * 60 * 60,
  // Inlined in both the server and the browser bundles from the same build-time
  // value, so the server never asks for a token the page cannot produce.
  env: { TURNSTILE_SITE_KEY: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "" },
  poweredByHeader: false,
  headers: async () => [{ source: "/:path*", headers: SECURITY_HEADERS }],
  images: {
    // Restrict transformation sizes to stay within Vercel Hobby limits.
    // Covers phone, tablet, laptop, desktop. Add 2560 only if 4K screens become a priority.
    deviceSizes: [640, 828, 1200, 1920],
    imageSizes: [64, 128, 256, 384],
    formats: ["image/webp"],
    minimumCacheTTL: 60 * 60 * 24 * 30,
    remotePatterns: [
      { hostname: "*.public.blob.vercel-storage.com" },
      { hostname: "pierresenlumieres.fr" },
      // Collect images attached from the Fondation du patrimoine.
      { protocol: "https", hostname: "strapi-upload.cdn.fondation-patrimoine.org" },
    ],
  },
}

export default withNextIntl(nextConfig)
