"use client"

import { AlertCircle, CheckCircle2, CircleDashed } from "lucide-react"
import { ADMIN_H3 } from "@/lib/ui/classes"
import { cn } from "@/lib/utils"

type ConfirmationStepProps = {
  contentType: string
  title: string
  /** Points left to look at; null when the check could not run. */
  seoIssues: number | null
  a11yIssues: number | null
  spelling: { accepted: number; ignored: number } | null
  translationApplied: boolean
}

type RowState = "ok" | "warning" | "unchecked"

const ROW_STYLES: Record<RowState, { icon: string; Icon: typeof CheckCircle2 }> = {
  ok: { icon: "text-emerald-400", Icon: CheckCircle2 },
  warning: { icon: "text-foreground", Icon: AlertCircle },
  unchecked: { icon: "text-ed-mute", Icon: CircleDashed },
}

const SummaryRow = ({
  state,
  label,
  detail,
}: {
  state: RowState
  label: string
  detail: string
}) => {
  const { icon, Icon } = ROW_STYLES[state]
  return (
    <li className="flex items-start gap-3 py-3">
      <Icon className={cn("mt-0.5 size-5 shrink-0", icon)} aria-hidden="true" />
      <div>
        <p className="text-foreground text-sm font-medium">{label}</p>
        <p className="text-muted-foreground text-sm">{detail}</p>
      </div>
    </li>
  )
}

const CONTENT_TYPES: Record<string, string> = {
  event: "Événement",
  news: "Actualité",
  page: "Page",
}

const plural = (count: number, one: string, many: string) => `${count} ${count > 1 ? many : one}`

const issueRow = (count: number | null): { state: RowState; detail: string } => {
  if (count === null) return { state: "unchecked", detail: "Non vérifié" }
  if (count === 0) return { state: "ok", detail: "Rien à revoir" }
  return { state: "warning", detail: plural(count, "point à revoir", "points à revoir") }
}

const spellingRow = (
  spelling: ConfirmationStepProps["spelling"]
): { state: RowState; detail: string } => {
  if (!spelling) return { state: "unchecked", detail: "Non vérifié" }
  const { accepted, ignored } = spelling
  if (accepted + ignored === 0) return { state: "ok", detail: "Aucune faute détectée" }
  return {
    state: ignored === 0 ? "ok" : "warning",
    detail: [
      accepted && plural(accepted, "correction acceptée", "corrections acceptées"),
      ignored && plural(ignored, "correction non retenue", "corrections non retenues"),
    ]
      .filter(Boolean)
      .join(", "),
  }
}

export const ConfirmationStep = ({
  contentType,
  title,
  seoIssues,
  a11yIssues,
  spelling,
  translationApplied,
}: ConfirmationStepProps) => {
  const rows = [
    { label: "Référencement", ...issueRow(seoIssues) },
    { label: "Accessibilité", ...issueRow(a11yIssues) },
    { label: "Orthographe", ...spellingRow(spelling) },
  ]
  const allClear = rows.every((row) => row.state === "ok")

  return (
    <div className="space-y-4">
      <div>
        <h3 className={ADMIN_H3}>Prêt à publier</h3>
        <p className="text-muted-foreground mt-1 text-sm break-words">
          {CONTENT_TYPES[contentType] ?? contentType} :{" "}
          <span className="text-foreground font-medium">{title || "sans titre"}</span>
        </p>
      </div>

      <ul className="divide-y divide-white/10 border-y border-white/10">
        {rows.map((row) => (
          <SummaryRow key={row.label} {...row} />
        ))}
        {translationApplied && (
          <SummaryRow
            state="ok"
            label="Traduction"
            detail="Les textes anglais qui manquaient seront remplis."
          />
        )}
      </ul>

      <p className="text-foreground text-sm">
        {allClear
          ? "Tout est en ordre : le contenu peut être publié."
          : "Vous pouvez publier dès maintenant. Les points signalés ou non vérifiés peuvent aussi être repris plus tard."}
      </p>
    </div>
  )
}
