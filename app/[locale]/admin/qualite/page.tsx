import type { Department, QualitySeverity } from "@prisma/client"
import { getQualityOverview, type QualityState } from "@/lib/actions/quality"
import { AdminQualityPage } from "@/components/admin/quality/admin-quality-page"
import { DEPARTMENTS } from "@/lib/festival/departments"
import { QUALITY_RULE_CODES, QUALITY_RULES } from "@/lib/quality/rules"

export const metadata = {
  title: "Qualité des fiches - Administration",
  robots: { index: false, follow: false },
}

type Props = {
  searchParams: Promise<Record<string, string | undefined>>
}

// URL values are French slugs; the actions take the Prisma values.
const SEVERITY_PARAMS: Record<string, QualitySeverity> = {
  erreur: "ERROR",
  "a-verifier": "WARNING",
  conseil: "INFO",
}

const STATE_PARAMS: Record<string, QualityState> = {
  "a-traiter": "open",
  ignores: "dismissed",
  tous: "all",
}

const PUBLISHED_PARAMS: Record<string, boolean> = { publie: true, brouillon: false }

const RULES = QUALITY_RULE_CODES.map((code) => ({
  code,
  labelFr: QUALITY_RULES[code].labelFr,
  severity: QUALITY_RULES[code].severity,
}))

const AdminQualityRoute = async ({ searchParams }: Props) => {
  const params = await searchParams
  const severity = SEVERITY_PARAMS[params.gravite ?? ""]
  const code = RULES.some((rule) => rule.code === params.regle) ? params.regle : undefined
  const department: Department | undefined = DEPARTMENTS.find(
    (dept) => dept.code === params.departement
  )?.enum
  const state = STATE_PARAMS[params.etat ?? ""] ?? "open"
  const published = PUBLISHED_PARAMS[params.publication ?? ""]
  const page = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1)

  const overview = await getQualityOverview({
    severity,
    code,
    department,
    state,
    published,
    page,
  })

  // Only the values that were understood are kept in links and the filter form.
  const query = {
    gravite: severity ? params.gravite : undefined,
    regle: code,
    departement: department ? params.departement : undefined,
    etat: state === "open" ? undefined : params.etat,
    publication: published === undefined ? undefined : params.publication,
  }

  return <AdminQualityPage overview={overview} rules={RULES} query={query} />
}

export default AdminQualityRoute
