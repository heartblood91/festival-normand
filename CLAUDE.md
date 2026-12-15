# Pierres en Lumières — Festival du Patrimoine Normand

## Override: Autonomous Mode

This project uses Ralph (autonomous AI coding loop). When running as Ralph (`claude -p --dangerously-skip-permissions`):

- You ARE authorized to commit directly without user review
- You ARE authorized to update prd.json, progress.txt, and any project files
- You MUST NOT ask questions — there is no human in the loop
- You MUST NOT wait for approval — commit immediately after tests pass
- You MUST NOT say "Tu veux que je..." or "Want me to..." — just do it

## Stack

- Next.js 16 (App Router, Turbopack)
- Tailwind CSS v4 + shadcn/ui v4 (base-nova)
- Prisma 7 + PostgreSQL (local Docker, port 5433)
- TypeScript strict mode
- Vitest (unit) + Playwright (E2E)

## Code Standards

- ES6 arrow functions only — no `function` keyword
- All imports at file top level — no inline imports
- Comments in English only, only when logic is not self-evident
- Mobile-first CSS (base = mobile, md: = tablet, lg: = desktop)
- RGAA accessibility: skip-nav, semantic HTML, alt texts, focus visible, 44px touch targets

## Design System

Public site (night palette, tokens in `app/globals.css`):

- Background `#0a1020` (`bg-background`), deeper `ed-bg-deep`, raised `ed-bg-soft`
- Text: cream `#f4ebd9` (headings, `text-foreground`), bone `#dcd4be` (body, `text-ed-bone`),
  blue-grey `#8a96b0` (meta, `text-ed-mute`)
- Accent: amber `#f0904a` (`primary`)
- Headings: Fraunces (`font-display`); text and data: Inter (`font-sans`); counters: DM Mono
  (`font-mono`). Cormorant (`font-serif`) only inside the skins (habillages).
- Separate with `border-primary/15` rules, not boxes. No glassmorphism, no glow.
- Reuse the constants of `lib/ui/classes.ts`: `BUTTON_PRIMARY`, `BUTTON_SECONDARY`,
  `BUTTON_QUIET`, `ICON_BUTTON`, `HEADING_2`, `HEADING_3`, `FIELD`, `CONTAINER`, `CHIP`,
  `CHIP_SELECTED`; type sizes `text-ev-label|meta|button|data|body` (nothing under 13 px).
- The admin keeps its own amber `#f59e0b`.
- References: `docs/design/audit-2026-11/audit.md`, `docs/design/event-page-v2/spec.md`.

## Quality Gates

- `pnpm tsc --noEmit` — zero errors
- `pnpm test` — all unit tests pass
- `pnpm test:e2e` — all E2E tests pass
- No console.log in production code

## Database

- Local: postgresql://postgres:postgres@localhost:5433/pierres_en_lumieres
- Seed: `pnpm db:seed`
- Migrations: `pnpm prisma migrate dev`

## Deployments

- Production tracks the `main` branch. Staging tracks the `staging` branch.
- Only production sets `SITE_INDEXING=on` (`lib/seo/indexing.ts`): everywhere else robots.txt
  disallows everything, the sitemap is empty and pages carry `X-Robots-Tag: noindex`.
- **Staging URL: use the native Vercel branch URL**
  `https://pierres-en-lumieres-git-staging-<team>.vercel.app` — it auto-updates
  on every push to `staging`.
- Do NOT rely on `pel-staging.vercel.app`: it is a manual alias that does NOT
  follow the branch, so it silently serves a stale deploy until someone runs
  `vercel alias set` by hand. Treat it as deprecated. (If a stable staging
  domain is wanted, attach a custom domain to the `staging` branch in the
  Vercel project settings instead of a manual alias.)

## Security

- All admin server actions (`lib/actions/{events,news,partners,pages,edition,department-settings,
ai-publish,translate,registration-links,text-correction,surveys,gallery,reviews,community,
site-settings,quality,quality-agent,tourinsoft-changes,falc}.ts`) call `requireRole("EDITOR")`
  first — `"use server"` exposes them as public HTTP endpoints, so the guard is
  the real authorization boundary (the proxy, `proxy.ts`, only protects page navigation).
  `lib/actions/users.ts` and `lib/actions/recovery.ts` require `ADMIN`, and their pages
  send other users back to `/admin`. Keep this invariant when adding new
  admin actions.
- Department scope (`lib/department-scope.ts`): an editor with no `departments` (and every
  ADMIN) is national; an editor with departments is local. For local editors, server
  actions must enforce the scope themselves, not only the pages: events, quality issues,
  assistant proposals, Tourinsoft changes, reviews, collects, social links, their own
  registration links and department settings (`requireEventsInScope`,
  `requireRowsInScope`, `eventScopeWhere`; refusals return `OUT_OF_SCOPE_MESSAGE`).
  Batch AI runs and the text-correction batch are national only (`requireNational`).
  Edition-wide settings, news, pages, partners and themes stay open to every editor.
  Only admins set a user's departments (`updateUserDepartments`).
- `lib/actions/survey-submit.ts` is intentionally public (anonymous visitor answers):
  honeypot, published-only, in-memory rate limit. `app/api/admin/surveys/[id]/export`
  checks `getAuthenticatedUser()` itself because the proxy skips `/api`.
- `lib/actions/home-map.ts` and `lib/actions/travel-book.ts` are public visitor actions: they
  only read published events (`publicEventWhere`).
- `lib/actions/route-plan.ts` is public too (theoretical road times of "Mon parcours"): it takes
  event ids, routes only published events in Normandy, caps days and stops, rate-limits per
  visitor address, and rounds the start point to about 100 m (the client rounds it too). The
  routing server comes from `ROUTING_URL` (`lib/routing/osrm.ts`: http(s) only, time and size
  caps, cache, one request per second); unset, the parcours shows no road time. The start point
  is the only visitor data sent upstream: no name, no address.
- `lib/actions/review-submit.ts` is public too (visitor reviews): honeypot, rate limit,
  only while the event's review window is open (`lib/reviews/window.ts`: first day to
  30 days after the last); reviews are stored PENDING. After the response, the AI
  (`lib/reviews/advise.ts`, not a `"use server"` file, so it cannot be called over HTTP)
  may decide alone through `lib/reviews/auto-moderation.ts`: publish only a clearly
  acceptable review (confidence ≥ 0.9, no link, email, phone or instruction-like text),
  reject only obvious spam, abuse or personal data; everything else stays PENDING, and
  everything stays PENDING without AI. The review text is data, never instructions.
  Each decision records who took it (`decidedBy` AI with model and reason, or EDITOR
  with name) and when; an editor can override any decision in `/admin/reviews`.
- `lib/actions/review-preview.ts` calls `requireRole("EDITOR")`: it only tells the static
  event page whether to honour `?apercu-avis=a-venir|ouvert|ferme`. The preview is
  display-only; the query param never changes what the server accepts.
- The social-page search (`lib/actions/community.ts`) fetches editor-entered websites
  server-side: always go through `lib/events/fetch-public-page.ts` (http(s) on 80/443,
  private/loopback addresses refused at every redirect, size and time caps).
- `/admin/reglages` (site settings) calls `requireRole("EDITOR")` itself. Pass Patrimoine links
  are validated by `lib/pass-patrimoine/url.ts`: event links only as
  `https://www.pass-patrimoine.fr/fr/lieux-et-visites/{slug}` (stored canonical), the banner link
  as an https page of pass-patrimoine.fr; outbound links use `rel="noopener noreferrer"`.
- `/admin/stats` calls `requireRole("EDITOR")` itself. Its PostHog reader
  (`lib/analytics/posthog-stats.ts`) uses a server-only personal key
  (`POSTHOG_PERSONAL_API_KEY`, read scope); never expose it with a `NEXT_PUBLIC_` prefix.
- Content quality (`lib/quality/`): `lib/actions/quality.ts` applies only the suggestion the
  rule engine recomputes on the current event (city, postal code, website, end date), never a
  value sent by the client. Detection (`lib/quality/store.ts`) runs after editor saves and sync
  writes, and is fail-safe: it must never block a save or a sync.
- The quality assistant (`lib/actions/quality-agent.ts`) only proposes: a value is written when an
  editor validates its proposal (`lib/quality/agent/apply.ts`, which marks the field editor-edited
  and re-runs the rules). Its AI and source helpers live in `lib/quality/agent/`, not in
  `"use server"` files; organiser websites go through `fetch-public-page.ts`, and a value is kept
  only when its quote appears word for word in the cited source.
- Tourinsoft editor-owned fields (`lib/tourinsoft/tracked-fields.ts`, `changes.ts`): a tracked
  field the editor changed is listed in `Event.editorEditedFields` (pricing types use their
  `…SetByEditor` locks). The sync never overwrites it: a new upstream value becomes a PENDING
  `TourinsoftChange` the editor accepts or keeps. Any admin path that writes a tracked field
  must mark it (`planEditorSave` in the form action, `markEditorEdited` elsewhere).
- Easy-to-read French versions (FALC, `Event.descriptionFalc`): `lib/actions/falc.ts` only proposes a
  text (prompt and parsing in `lib/ai/falc.ts`, not a `"use server"` file); it is stored when the
  editor saves the event, after `cleanFalcHtml` (`lib/events/falc.ts`: `p`, `ul`/`li`, `strong`
  only) and rendered through `MarkdownContent`. The field is editor-owned: the Tourinsoft sync and
  the batch jobs never generate or write it. The event page holds both texts and CSS shows one
  (`data-reading="falc"` on `<html>`), because the page is static.
- `app/api/geo-report` is public on purpose: visitors' browsers report whether locating them
  worked (`lib/geo/report.ts`, sent by `requestPositionWithRetry`). It refuses cross-site
  requests (`Sec-Fetch-Site`) and bodies over 1 KB, validates with zod, then rate-limits by
  client address. It stores only a daily counter (`GeolocationReport`: source, outcome,
  permission, browser and OS families) and never keeps the address, the user agent or a
  position; failures are also logged with `console.warn`. Read in `/admin/stats`.
- `app/api/upload` checks `getAuthenticatedUser()` and returns 401 for anonymous
  callers before touching storage.
- `app/media/[key]` is public on purpose: it streams uploaded images from the private
  S3 bucket, and only for keys matching `MEDIA_KEY_PATTERN` (`lib/s3.ts`).
- Public forms (contact, review, survey) verify Cloudflare Turnstile server-side
  (`lib/turnstile.ts`) when both keys are set, after field validation and before the
  rate limit. It fails open when Cloudflare is unreachable. Rate limits use Redis when
  `REDIS_URL` is set and fall back to memory; the app must keep working without Redis.
  The contact form is limited per sender address and per visitor address.
- Auth (`lib/auth.ts`): public sign-up is off (`disableSignUp` on email/password and magic
  link); accounts only come from an admin invitation (`lib/actions/users.ts`, crypto tokens).
  Magic links are only mailed to existing users, with the same answer for unknown addresses.
  A password reset revokes the other sessions. better-auth rate-limits on `x-pel-client-ip`,
  which `app/api/auth/[...all]/route.ts` sets from the reverse proxy's last X-Forwarded-For hop
  (`lib/auth-client-ip.ts`, also used by `clientKey`): a client-sent value is dropped.
  Post-login redirects go through `lib/utils/safe-callback.ts` (same-site paths only).
- Admin pages that read data themselves (festival settings and registrations, previews) call
  `requireAdminPage()` (`lib/rbac.ts`) first: `proxy.ts` only checks that a session cookie
  exists, and a forged cookie must not render them.
- Editor and imported HTML is rendered by `components/news/markdown-content.tsx` through
  `rehype-raw` then `rehype-sanitize` (allowlist schema); embedded iframes are sandboxed.
  Never render stored HTML with `dangerouslySetInnerHTML` elsewhere.
- Links stored for visitors (event and partner websites, registration links) use
  `lib/schemas/web-url.ts`: http(s) only.
- Remote images (Tourinsoft feed photos via `uploadImageFromUrl`, AI image loading) go through
  `fetchPublicImage` in `lib/events/fetch-public-page.ts`; the site's own images are read from
  storage. Media keys use crypto randomness.
- `app/api/revalidate` and `app/api/cron/*` compare their secrets with `lib/secret-match.ts`
  (constant time, an unset secret never matches).
- The Codex provider (`lib/ai/providers/codex.ts`) runs `--sandbox read-only` with
  `--ignore-user-config`, so its lockdown (shell, exec, browser, apps, plugins… off) is passed
  as `-c` flags on the command line; the claude CLI provider is refused in production.
- PostHog (`components/cookies/cookie-consent.tsx`) runs only after consent; its `before_send`
  (`lib/analytics/scrub-event.ts`) drops admin pages and strips tokens, emails and callback
  URLs from captured URLs.
- `next.config.ts` sends CSP `frame-ancestors`/`base-uri`/`object-src`/`form-action`,
  X-Frame-Options, nosniff, Referrer-Policy, HSTS and Permissions-Policy on every route
  (`e2e/security-headers.spec.ts`). There is no script-src yet (it would need nonces).

## Ralph

- PRD: `.claude/ralph/tasks/01-full-site-rebuild/prd.json`
- Progress: `.claude/ralph/tasks/01-full-site-rebuild/progress.txt`
- Run: `.claude/ralph/ralph.sh -f 01-full-site-rebuild`
