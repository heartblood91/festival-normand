import { Download } from "lucide-react"
import { AI_UNAVAILABLE, getAiStatus } from "@/lib/ai/client"
import { PRICES_AS_OF, USD_TO_EUR } from "@/lib/ai/pricing"
import {
  getUsageReport,
  PROJECTION_DAYS,
  providerLabel,
  REPORT_MONTHS,
  toEur,
  type UsageTotals,
} from "@/lib/ai/usage-report"
import { MAX_RUN_EVENTS, defaultMaxCostUsd } from "@/lib/quality/agent/runner"
import { requireAdminPage, requireRole } from "@/lib/rbac"
import { Button } from "@/components/ui/button"
import { BarList, StatTile } from "@/components/admin/stats/stat-charts"
import { ADMIN_FOCUS, ADMIN_H1, ADMIN_LINK_QUIET } from "@/lib/ui/classes"

export const metadata = {
  title: "Consommation IA - Administration",
  robots: { index: false, follow: false },
}

export const dynamic = "force-dynamic"

const numberFormat = new Intl.NumberFormat("fr-FR")
const monthFormat = new Intl.DateTimeFormat("fr-FR", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
})

// Single calls cost fractions of a cent: small amounts keep their digits.
const formatEur = (usd: number) =>
  new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: toEur(usd) < 1 ? 4 : 2,
  }).format(toEur(usd))

const tokens = (totals: UsageTotals) => totals.inputTokens + totals.outputTokens

const monthLabel = (month: string) => monthFormat.format(new Date(`${month}-15T12:00:00Z`))

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section className="rounded-xl border border-white/10 bg-white/5 p-4 md:p-6">
    <h2 className="font-display mb-4 text-lg font-medium text-white">{title}</h2>
    {children}
  </section>
)

const headCell = "py-2 pr-3 font-normal"
const numCell = "py-2 pr-3 text-right tabular-nums"

const TotalsTable = ({
  caption,
  firstColumn,
  rows,
}: {
  caption: string
  firstColumn: string
  rows: (UsageTotals & { key: string; label: string; note?: string })[]
}) => (
  <div
    role="region"
    aria-label={caption}
    tabIndex={0}
    className={`overflow-x-auto rounded-sm ${ADMIN_FOCUS}`}
  >
    <table className="w-full min-w-[36rem] text-left text-sm">
      <caption className="sr-only">{caption}</caption>
      <thead>
        <tr className="text-muted-foreground border-b border-white/10">
          <th scope="col" className={headCell}>
            {firstColumn}
          </th>
          <th scope="col" className={`${headCell} text-right`}>
            Appels
          </th>
          <th scope="col" className={`${headCell} text-right`}>
            Jetons lus
          </th>
          <th scope="col" className={`${headCell} text-right`}>
            Jetons écrits
          </th>
          <th scope="col" className={`${headCell} text-right`}>
            Équivalent API
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.key} className="border-b border-white/5">
            <th scope="row" className="py-2 pr-3 font-normal text-white">
              {row.label}
              {row.note ? (
                <span className="text-muted-foreground block text-xs">{row.note}</span>
              ) : null}
            </th>
            <td className={numCell}>
              {numberFormat.format(row.calls)}
              {row.failures ? (
                <span className="text-muted-foreground block text-xs">
                  dont {numberFormat.format(row.failures)} en échec
                </span>
              ) : null}
            </td>
            <td className={numCell}>{numberFormat.format(row.inputTokens)}</td>
            <td className={numCell}>{numberFormat.format(row.outputTokens)}</td>
            <td className={numCell}>{formatEur(row.costUsd)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
)

const estimatedNote = (totals: UsageTotals) =>
  totals.estimated
    ? `${numberFormat.format(totals.estimated)} appel${totals.estimated > 1 ? "s" : ""} sur ${numberFormat.format(totals.calls)} compté${totals.estimated > 1 ? "s" : ""} par estimation`
    : undefined

const AdminAiUsageRoute = async () => {
  await requireAdminPage()
  // Provider names and the register stay with admins: editors see the AI as one service.
  const isAdmin = (await requireRole("EDITOR")).role === "ADMIN"
  const status = getAiStatus()
  const report = await getUsageReport()
  const currentMonth = report.months.at(-1)

  return (
    <div className="grid w-full grid-cols-1 gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className={ADMIN_H1}>Consommation IA</h1>
          <p className="text-muted-foreground mt-1 max-w-3xl text-sm" role="status">
            {!status.enabled
              ? isAdmin
                ? status.reason
                : AI_UNAVAILABLE
              : isAdmin
                ? `IA active : ${providerLabel(status.provider)}, modèle ${status.model}.`
                : "IA active."}
          </p>
        </div>
        {isAdmin && (
          <Button asChild className="min-h-11">
            <a href="/api/admin/ai-usage/export" download>
              <Download className="mr-2 h-4 w-4" aria-hidden="true" />
              Exporter le registre (CSV)
            </a>
          </Button>
        )}
      </div>

      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile
          label={currentMonth ? `Ce mois-ci (${monthLabel(currentMonth.month)})` : "Ce mois-ci"}
          value={formatEur(report.current.costUsd)}
          detail={`${numberFormat.format(tokens(report.current))} jetons, ${numberFormat.format(report.current.calls)} appels`}
        />
        <StatTile
          label={`${REPORT_MONTHS} derniers mois`}
          value={formatEur(report.total.costUsd)}
          detail={`${numberFormat.format(tokens(report.total))} jetons, ${numberFormat.format(report.total.calls)} appels`}
        />
        <StatTile
          label="Projection sur 12 mois"
          value={formatEur(report.projectionUsd)}
          detail={`Au rythme des ${PROJECTION_DAYS} derniers jours (${formatEur(report.recent.costUsd)})`}
        />
        <StatTile
          label="Appels en échec (12 mois)"
          value={numberFormat.format(report.total.failures)}
          detail={
            report.total.calls
              ? `sur ${numberFormat.format(report.total.calls)} appels`
              : "aucun appel enregistré"
          }
        />
      </dl>

      <Section title="Par mois">
        <BarList
          rows={report.months.map((month) => ({
            label: monthLabel(month.month),
            value: month.costUsd,
          }))}
          formatValue={formatEur}
        />
        <details className="mt-4 text-sm">
          <summary className={`${ADMIN_LINK_QUIET} cursor-pointer`}>
            Voir le détail par mois
          </summary>
          <TotalsTable
            caption={`Consommation IA des ${REPORT_MONTHS} derniers mois`}
            firstColumn="Mois"
            rows={[...report.months].reverse().map((month) => ({
              ...month,
              key: month.month,
              label: monthLabel(month.month),
            }))}
          />
        </details>
      </Section>

      <Section title={`Par fonction (${REPORT_MONTHS} derniers mois)`}>
        {report.features.length ? (
          <TotalsTable
            caption="Consommation IA par fonction"
            firstColumn="Fonction"
            rows={report.features.map((feature) => ({
              ...feature,
              key: feature.feature,
              note: estimatedNote(feature),
            }))}
          />
        ) : (
          <p className="text-muted-foreground text-sm">Aucun appel IA enregistré.</p>
        )}
      </Section>

      {isAdmin && (
        <Section title={`Par fournisseur et modèle (${REPORT_MONTHS} derniers mois)`}>
          {report.models.length ? (
            <TotalsTable
              caption="Consommation IA par fournisseur et modèle"
              firstColumn="Fournisseur · modèle"
              rows={report.models.map((model) => ({
                ...model,
                key: `${model.provider}-${model.model}`,
                label: `${providerLabel(model.provider)} · ${model.model}`,
                note: model.priced
                  ? estimatedNote(model)
                  : model.costUsd > 0
                    ? "Modèle absent de la grille de prix : coût renvoyé par le fournisseur"
                    : "Modèle absent de la grille de prix : équivalent compté à 0 €",
              }))}
            />
          ) : (
            <p className="text-muted-foreground text-sm">Aucun appel IA enregistré.</p>
          )}
        </Section>
      )}

      <div className="text-muted-foreground grid gap-2 text-xs">
        <p>
          {isAdmin
            ? "Pour OpenRouter, le montant est celui facturé pour chaque appel. Pour la passerelle Terra et les outils en ligne de commande, couverts par un abonnement, c'est l'équivalent au tarif public des API"
            : "Quand l'IA est facturée à l'appel, le montant est celui facturé. Sinon, l'IA est couverte par un abonnement et c'est l'équivalent au tarif public des API"}{" "}
          (prix relevés le{" "}
          {new Date(`${PRICES_AS_OF}T12:00:00Z`).toLocaleDateString("fr-FR", { timeZone: "UTC" })}),
          pas une facture. 1 $ = {String(USD_TO_EUR).replace(".", ",")} €.
        </p>
        <p>
          Quand l&apos;IA ne renvoie pas le nombre de jetons (l&apos;unité facturée, un bout de
          mot), il est estimé à partir de la longueur des textes (environ 4 caractères par jeton,
          800 par image). La projection suit le rythme des {PROJECTION_DAYS} derniers jours et
          ignore la saison du festival.
        </p>
        <p>
          Un lot de l&apos;assistant qualité traite au plus {MAX_RUN_EVENTS} fiches et s&apos;arrête
          à {String(defaultMaxCostUsd()).replace(".", ",")} $ d&apos;équivalent API.
        </p>
      </div>
    </div>
  )
}

export default AdminAiUsageRoute
