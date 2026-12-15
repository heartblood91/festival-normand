import { getTranslations } from "next-intl/server"
import { requireAdminPage, requireRole } from "@/lib/rbac"
import { Link } from "@/lib/i18n/routing"
import { prisma } from "@/lib/prisma"
import { getSiteStats } from "@/lib/admin/stats"
import { parisToday } from "@/lib/admin/event-list"
import {
  AUDIENCE_DAYS,
  fillDays,
  getAudienceStats,
  isPostHogStatsConfigured,
} from "@/lib/analytics/posthog-stats"
import { getLastTourinsoftRun } from "@/lib/tourinsoft/sync"
import { GEO_REPORT_DAYS, getGeoReportStats } from "@/lib/geo/geo-reports"
import { BarList, DailyColumns, StatTile } from "@/components/admin/stats/stat-charts"
import { SyncStatusCard } from "@/components/admin/sync-status-card"

export const metadata = {
  title: "Statistiques - Administration",
  robots: { index: false, follow: false },
}

const numberFormat = new Intl.NumberFormat("fr-FR")
const dayFormat = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
})

const percent = (part: number, total: number) =>
  total > 0 ? `${Math.round((part / total) * 100)} %` : "—"

const todoLink =
  "inline-flex min-h-11 items-center rounded-sm text-amber-400 underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-amber-500/60 focus-visible:outline-none"

const EVENT_PATH = /^\/(fr|en)\/evenement\/([\w-]+)\/?$/

const NEVER_PUBLISHED = { published: false, publishedAt: null, unpublishedAt: null }
const UNPUBLISHED = { published: false, unpublishedAt: { not: null } }

const GEO_OUTCOME_LABELS: Record<string, string> = {
  ok: "Position trouvée",
  "ok-retry": "Position trouvée au 2e essai",
  denied: "Refusée par le visiteur",
  unavailable: "Position introuvable (GPS, Wi-Fi ou localisation de l'appareil)",
  timeout: "Délai dépassé",
  unsupported: "Navigateur sans géolocalisation",
  error: "Autre erreur",
}

const plural = (count: number, word: string) =>
  `${numberFormat.format(count)} ${word}${count > 1 ? "s" : ""}`

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section className="rounded-xl border border-white/10 bg-white/5 p-4 md:p-6">
    <h2 className="mb-4 font-serif text-lg font-bold text-white">{title}</h2>
    {children}
  </section>
)

const AdminStatsRoute = async () => {
  await requireAdminPage()
  const user = await requireRole("EDITOR")
  const t = await getTranslations()
  const [site, audience, lastSyncRun, geolocation, volumes] = await Promise.all([
    getSiteStats(),
    getAudienceStats(),
    getLastTourinsoftRun(),
    getGeoReportStats(),
    // Content volumes, formerly on the dashboard (audit: counters belong here).
    Promise.all([
      prisma.event.count({ where: { published: true } }),
      prisma.event.count({ where: NEVER_PUBLISHED }),
      prisma.event.count({ where: UNPUBLISHED }),
      prisma.news.count({ where: { published: true } }),
      prisma.news.count({ where: NEVER_PUBLISHED }),
      prisma.news.count({ where: UNPUBLISHED }),
      prisma.partner.count(),
      prisma.page.count(),
    ]),
  ])
  const [events, eventDrafts, eventsOff, news, newsDrafts, newsOff, partners, pages] = volumes
  const configured = isPostHogStatsConfigured()

  // Event pages read better with their title than with their slug.
  const slugs = (audience?.topPages ?? []).flatMap((page) => {
    const match = EVENT_PATH.exec(page.path)
    return match ? [match[2]] : []
  })
  const titles = new Map(
    slugs.length > 0
      ? (
          await prisma.event.findMany({
            where: { slug: { in: slugs } },
            select: { slug: true, titleFr: true },
          })
        ).map((event) => [event.slug, event.titleFr])
      : []
  )
  const pageLabel = (path: string) => {
    const slug = EVENT_PATH.exec(path)?.[2]
    return (slug && titles.get(slug)) || path || "(inconnue)"
  }

  const days = audience
    ? fillDays(audience.daily, parisToday().toISOString().slice(0, 10)).map((day) => ({
        ...day,
        label: dayFormat.format(new Date(`${day.day}T12:00:00Z`)),
      }))
    : []
  const { completeness } = site

  return (
    <div className="mx-auto grid w-full max-w-6xl gap-6">
      <div>
        <h1 className="font-serif text-2xl font-bold text-amber-500">Statistiques</h1>
        <p className="text-muted-foreground mt-1 text-sm">
          Les sites comptés sont ceux visibles sur le site public aujourd&apos;hui.
        </p>
      </div>

      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Sites en ligne" value={numberFormat.format(site.total)} />
        <StatTile
          label="Avis publiés"
          value={numberFormat.format(site.reviews.published)}
          detail={
            site.reviews.average !== null
              ? `Note moyenne ${site.reviews.average.toFixed(1).replace(".", ",")} sur 5`
              : undefined
          }
        />
        <StatTile label="Avis à modérer" value={numberFormat.format(site.reviews.pending)} />
        <StatTile
          label="Réponses aux questionnaires"
          value={numberFormat.format(
            site.surveys.reduce((sum, survey) => sum + survey.responses, 0)
          )}
        />
      </dl>

      <div className="grid gap-6 lg:grid-cols-2">
        <Section title="Sites par département">
          <BarList
            rows={site.byDepartment.map((row) => ({
              label: t(`departments.${row.key}`),
              value: row.count,
            }))}
          />
        </Section>
        <Section title="Sites par type d'animation">
          <BarList
            rows={site.byCategory.map((row) => ({
              label: t(`categories.${row.key}`),
              value: row.count,
            }))}
          />
        </Section>
      </div>

      <Section title="Qualité des fiches">
        <BarList
          max={site.total}
          formatValue={(value) => percent(value, site.total)}
          rows={[
            { label: "Avec une photo", value: completeness.withPhoto },
            { label: "Traduites en anglais", value: completeness.withEnglish },
            { label: "Placées sur la carte", value: completeness.withGps },
            { label: "Avec réseaux ou associations", value: completeness.withCommunity },
          ].map((row) => ({ ...row, detail: `(${row.value})` }))}
        />
        <ul className="mt-4 flex flex-wrap gap-x-6 text-sm">
          <li>
            <Link href="/admin/events?todo=missing-en" className={todoLink}>
              Fiches à traduire
            </Link>
          </li>
          <li>
            <Link href="/admin/events?todo=missing-gps" className={todoLink}>
              Fiches sans position sur la carte
            </Link>
          </li>
        </ul>
      </Section>

      <Section title={`Audience des ${AUDIENCE_DAYS} derniers jours`}>
        {audience ? (
          <div className="grid gap-6">
            <dl className="grid grid-cols-2 gap-3">
              <StatTile label="Pages vues" value={numberFormat.format(audience.pageviews)} />
              <StatTile label="Visiteurs" value={numberFormat.format(audience.visitors)} />
            </dl>
            <DailyColumns
              caption="Pages vues par jour (heure de Paris)."
              tableSummary={`Pages vues par jour sur les ${AUDIENCE_DAYS} derniers jours`}
              days={days}
            />
            <div className="grid gap-6 lg:grid-cols-2">
              <div>
                <h3 className="mb-3 font-medium text-white">Pages les plus vues</h3>
                {audience.topPages.length > 0 ? (
                  <BarList
                    rows={audience.topPages.map((page) => ({
                      label: pageLabel(page.path),
                      value: page.views,
                    }))}
                  />
                ) : (
                  <p className="text-muted-foreground text-sm">Aucune visite enregistrée.</p>
                )}
              </div>
              <div>
                <h3 className="mb-3 font-medium text-white">Provenance des visites</h3>
                {audience.referrers.length > 0 ? (
                  <BarList
                    rows={audience.referrers.map((referrer) => ({
                      label:
                        !referrer.domain || referrer.domain === "$direct"
                          ? "Accès direct"
                          : referrer.domain,
                      value: referrer.views,
                    }))}
                  />
                ) : (
                  <p className="text-muted-foreground text-sm">Aucune visite enregistrée.</p>
                )}
              </div>
            </div>
            <p className="text-muted-foreground text-xs">
              Seuls les visiteurs ayant accepté les cookies de mesure d&apos;audience sont comptés ;
              les chiffres réels sont donc plus élevés. Données mises à jour toutes les heures.
            </p>
          </div>
        ) : (
          <p className="text-muted-foreground text-sm" role="status">
            {configured
              ? "PostHog ne répond pas pour le moment. Réessayez plus tard."
              : user.role === "ADMIN"
                ? "Mesure d'audience non configurée : ajoutez POSTHOG_PERSONAL_API_KEY (clé personnelle en lecture) et POSTHOG_PROJECT_ID dans les variables d'environnement du serveur."
                : "La mesure d'audience n'est pas encore activée. Un administrateur peut la configurer."}
          </p>
        )}
      </Section>

      <Section title={`Localisation des visiteurs, ${GEO_REPORT_DAYS} derniers jours`}>
        <div className="grid gap-6" data-testid="stats-geolocation">
          <p className="text-muted-foreground text-sm">
            Chaque essai de « Utiliser ma position » (programme), « Me localiser » (parcours) et «
            Me situer » (page d&apos;un événement) est compté, sans adresse IP ni position.
          </p>
          {geolocation.attempts > 0 ? (
            <>
              <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <StatTile label="Essais" value={numberFormat.format(geolocation.attempts)} />
                <StatTile
                  label="Position trouvée"
                  value={percent(geolocation.succeeded, geolocation.attempts)}
                  detail={plural(geolocation.succeeded, "essai")}
                />
                <StatTile
                  label="Refusée par le visiteur"
                  value={numberFormat.format(geolocation.denied)}
                />
                <StatTile
                  label="Autorisée, mais position introuvable"
                  value={numberFormat.format(geolocation.unavailableWhileGranted)}
                  detail="L'appareil ne sait pas où il est : localisation coupée dans ses réglages, ou ordinateur sans Wi-Fi ni GPS. Ce n'est pas une panne du site."
                />
              </dl>
              <div className="grid gap-6 lg:grid-cols-2">
                <div>
                  <h3 className="mb-3 font-medium text-white">Résultats</h3>
                  <BarList
                    max={geolocation.attempts}
                    rows={geolocation.byOutcome.map((row) => ({
                      label: GEO_OUTCOME_LABELS[row.outcome] ?? row.outcome,
                      value: row.count,
                    }))}
                  />
                </div>
                <div>
                  <h3 className="mb-3 font-medium text-white">Navigateurs et systèmes</h3>
                  <BarList
                    rows={geolocation.byDevice.map((device) => ({
                      label: `${device.browser} · ${device.os}`,
                      value: device.attempts,
                      detail: `(${percent(device.succeeded, device.attempts)} trouvées)`,
                    }))}
                    formatValue={(value) => plural(value, "essai")}
                  />
                </div>
              </div>
            </>
          ) : (
            <p className="text-sm text-white">Aucun essai enregistré sur cette période.</p>
          )}
        </div>
      </Section>

      <Section title="Contenus">
        <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4" data-testid="stats-volumes">
          <StatTile
            label="Événements publiés"
            value={numberFormat.format(events)}
            detail={`${numberFormat.format(eventDrafts)} brouillon${eventDrafts > 1 ? "s" : ""}, ${numberFormat.format(eventsOff)} dépublié${eventsOff > 1 ? "s" : ""}`}
          />
          <StatTile
            label="Actualités publiées"
            value={numberFormat.format(news)}
            detail={`${numberFormat.format(newsDrafts)} brouillon${newsDrafts > 1 ? "s" : ""}, ${numberFormat.format(newsOff)} dépubliée${newsOff > 1 ? "s" : ""}`}
          />
          <StatTile label="Partenaires" value={numberFormat.format(partners)} />
          <StatTile label="Pages" value={numberFormat.format(pages)} />
        </dl>
      </Section>

      <div id="synchro" className="scroll-mt-24">
        <SyncStatusCard lastRun={lastSyncRun} />
      </div>

      {site.surveys.length > 0 ? (
        <Section title="Questionnaires">
          <BarList
            rows={site.surveys.map((survey) => ({
              label: survey.published ? survey.title : `${survey.title} (brouillon)`,
              value: survey.responses,
            }))}
            formatValue={(value) => `${value} réponse${value > 1 ? "s" : ""}`}
          />
        </Section>
      ) : null}
    </div>
  )
}

export default AdminStatsRoute
