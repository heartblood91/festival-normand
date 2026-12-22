import type { Department, QualitySeverity } from "@prisma/client"
import {
  countOpenQualityIssues,
  getMissingAltSummary,
  getQualityOverview,
  type QualityState,
} from "@/lib/actions/quality"
import {
  countPendingTourinsoftChanges,
  getTourinsoftChangesOverview,
} from "@/lib/actions/tourinsoft-changes"
import {
  countEventsToSearch,
  countOpenProposals,
  getAgentSettings,
  getLatestAgentRun,
  getProposalsOverview,
} from "@/lib/actions/quality-agent"
import { AdminQualityPage } from "@/components/admin/quality/admin-quality-page"
import { AdminProposals } from "@/components/admin/quality/admin-proposals"
import { AgentRunPanel } from "@/components/admin/quality/agent-run-panel"
import { AdminTourinsoftChanges } from "@/components/admin/quality/admin-tourinsoft-changes"
import { QualityViewTabs } from "@/components/admin/quality/quality-view-tabs"
import { isTrackedField } from "@/lib/tourinsoft/tracked-fields"
import { DEPARTMENTS } from "@/lib/festival/departments"
import { QUALITY_RULE_CODES, QUALITY_RULES } from "@/lib/quality/rules"
import { AGENT_CODES, AGENT_TARGETS, isProposalField } from "@/lib/quality/agent/targets"
import { MAX_RUN_EVENTS } from "@/lib/quality/agent/runner"
import { requireAdminPage, requireRole } from "@/lib/rbac"
import { departmentScope, isNationalUser } from "@/lib/department-scope"

export const metadata = {
  title: "Fiches à corriger - Administration",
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

const AGENT_RULES = AGENT_CODES.filter((code) => code in QUALITY_RULES).map((code) => ({
  code,
  labelFr: QUALITY_RULES[code as keyof typeof QUALITY_RULES].labelFr,
  aiOnly: !AGENT_TARGETS[code].communes,
}))

const AdminQualityRoute = async ({ searchParams }: Props) => {
  const params = await searchParams
  await requireAdminPage()
  // Batch AI runs cover every department: only national editors start them.
  const user = await requireRole("EDITOR")
  const national = isNationalUser(user)
  const scope = departmentScope(user)
  const departments = DEPARTMENTS.filter((dept) => !scope || scope.includes(dept.enum)).map(
    (dept) => ({ code: dept.code, name: dept.nameFr })
  )
  const page = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1)
  const department: Department | undefined = DEPARTMENTS.find(
    (dept) => dept.code === params.departement
  )?.enum

  if (params.vue === "propositions") {
    const field = params.champ && isProposalField(params.champ) ? params.champ : undefined
    const notFound = params.statut === "introuvable"
    const [overview, openIssues, pendingChanges, openProposals, run, settings, eventsToSearch] =
      await Promise.all([
        getProposalsOverview({
          status: notFound ? "NOT_FOUND" : "PROPOSED",
          field,
          department,
          page,
        }),
        countOpenQualityIssues(),
        countPendingTourinsoftChanges(),
        countOpenProposals(),
        getLatestAgentRun(),
        getAgentSettings(),
        national ? countEventsToSearch({}) : 0,
      ])
    return (
      <AdminProposals
        overview={overview}
        departments={departments}
        query={{
          champ: field,
          departement: department ? params.departement : undefined,
          statut: notFound ? "introuvable" : undefined,
        }}
        tabs={
          <QualityViewTabs
            current="propositions"
            openIssues={openIssues}
            pendingChanges={pendingChanges}
            openProposals={openProposals}
          />
        }
        runPanel={
          national && (
            <AgentRunPanel
              run={run}
              aiConfigured={settings.aiConfigured}
              model={settings.model}
              rules={AGENT_RULES}
              eventsToSearch={eventsToSearch}
              maxEvents={MAX_RUN_EVENTS}
            />
          )
        }
      />
    )
  }

  if (params.vue === "tourinsoft") {
    const field = params.champ && isTrackedField(params.champ) ? params.champ : undefined
    const [overview, openIssues, pendingChanges, openProposals] = await Promise.all([
      getTourinsoftChangesOverview({ field, department, page }),
      countOpenQualityIssues(),
      countPendingTourinsoftChanges(),
      countOpenProposals(),
    ])
    return (
      <AdminTourinsoftChanges
        overview={overview}
        departments={departments}
        query={{ champ: field, departement: department ? params.departement : undefined }}
        tabs={
          <QualityViewTabs
            current="tourinsoft"
            openIssues={openIssues}
            pendingChanges={pendingChanges}
            openProposals={openProposals}
          />
        }
      />
    )
  }

  const code = RULES.some((rule) => rule.code === params.regle) ? params.regle : undefined
  // The page opens on errors; a link to one rule shows it whatever its severity.
  const gravite =
    params.gravite && (params.gravite in SEVERITY_PARAMS || params.gravite === "tous")
      ? params.gravite
      : code
        ? "tous"
        : "erreur"
  const severity = SEVERITY_PARAMS[gravite]
  const state = STATE_PARAMS[params.etat ?? ""] ?? "open"
  const published = PUBLISHED_PARAMS[params.publication ?? ""]

  const [overview, openIssues, pendingChanges, openProposals, missingAlts] = await Promise.all([
    getQualityOverview({ severity, code, department, state, published, page }),
    countOpenQualityIssues(),
    countPendingTourinsoftChanges(),
    countOpenProposals(),
    getMissingAltSummary(),
  ])

  // Only the values that were understood are kept in links and the filter form.
  const query = {
    gravite,
    regle: code,
    departement: department ? params.departement : undefined,
    etat: state === "open" ? undefined : params.etat,
    publication: published === undefined ? undefined : params.publication,
  }

  return (
    <AdminQualityPage
      overview={overview}
      departments={departments}
      missingAlts={missingAlts}
      rules={RULES}
      query={query}
      matching={state === "open" && code ? { severity, code, department, published } : null}
      tabs={
        <QualityViewTabs
          current="signalements"
          openIssues={openIssues}
          pendingChanges={pendingChanges}
          openProposals={openProposals}
        />
      }
    />
  )
}

export default AdminQualityRoute
