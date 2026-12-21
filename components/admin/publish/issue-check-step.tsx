"use client"

import { useRef } from "react"
import { AlertCircle, AlertTriangle, Info } from "lucide-react"
import { Button } from "@/components/ui/button"
import type { A11ySuggestion, SEOSuggestion } from "@/lib/actions/ai-publish"
import { ADMIN_H3 } from "@/lib/ui/classes"
import { cn } from "@/lib/utils"
import { CheckClear, CheckLoading, CheckSkipped } from "./check-state"
import { ISSUE_TYPE_LABELS, SEVERITY_LABELS, pointsToCheck } from "./labels"

export type IssueCheckKind = "seo" | "a11y"

const WORDING: Record<IssueCheckKind, { title: string; topic: string; loading: string }> = {
  seo: {
    title: "Référencement",
    topic: "de référencement",
    loading: "Analyse du contenu…",
  },
  a11y: {
    title: "Accessibilité",
    topic: "d'accessibilité",
    loading: "Vérification de l'accessibilité…",
  },
}

const SEVERITIES = {
  error: { Icon: AlertCircle, icon: "text-red-400", box: "border-red-500/30 bg-red-500/10" },
  warning: { Icon: AlertTriangle, icon: "text-ed-mute", box: "border-white/15 bg-white/5" },
  info: { Icon: Info, icon: "text-ed-mute", box: "border-white/15 bg-white/5" },
}

type IssueCheckStepProps = {
  kind: IssueCheckKind
  /** null when the check could not run. */
  suggestions: (SEOSuggestion | A11ySuggestion)[] | null
  isLoading: boolean
  onRegenerate: () => void
  /** Positions, in `suggestions`, of the points the editor set aside. */
  dismissed: Set<number>
  onDismiss: (index: number) => void
}

export const IssueCheckStep = ({
  kind,
  suggestions,
  isLoading,
  onRegenerate,
  dismissed,
  onDismiss,
}: IssueCheckStepProps) => {
  const headingRef = useRef<HTMLHeadingElement>(null)
  const { title, topic, loading } = WORDING[kind]
  const active = (suggestions ?? [])
    .map((suggestion, index) => ({ suggestion, index }))
    .filter(({ index }) => !dismissed.has(index))

  const dismiss = (index: number) => {
    onDismiss(index)
    // The button disappears with its point: keep keyboard users in the step.
    headingRef.current?.focus()
  }

  return (
    <div className="space-y-4">
      <div>
        <h3 ref={headingRef} tabIndex={-1} className={cn(ADMIN_H3, "outline-none")}>
          {title}
        </h3>
        {!isLoading && active.length > 0 && (
          <p className="text-muted-foreground mt-1 text-sm">
            {pointsToCheck(active.length, topic)}
          </p>
        )}
      </div>

      {isLoading ? (
        <CheckLoading label={loading} />
      ) : suggestions === null ? (
        <CheckSkipped label="Non vérifié : l'IA n'a pas répondu." />
      ) : active.length === 0 ? (
        <CheckClear label={`Aucun point ${topic} à corriger.`} />
      ) : (
        <ul className="space-y-3">
          {active.map(({ suggestion, index }) => {
            const { Icon, icon, box } = SEVERITIES[suggestion.severity] ?? SEVERITIES.warning
            return (
              <li key={index} className={cn("flex items-start gap-3 rounded-lg border p-4", box)}>
                <Icon className={cn("mt-0.5 size-5 shrink-0", icon)} aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="text-muted-foreground mb-1 text-sm">
                    <span className="text-foreground font-semibold">
                      {SEVERITY_LABELS[suggestion.severity] ?? suggestion.severity}
                    </span>
                    {" · "}
                    {ISSUE_TYPE_LABELS[suggestion.type] ?? suggestion.type}
                  </p>
                  <p className="text-foreground text-sm">{suggestion.message}</p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  className="min-h-11"
                  onClick={() => dismiss(index)}
                >
                  Ignorer
                  <span className="sr-only"> : {suggestion.message}</span>
                </Button>
              </li>
            )
          })}
        </ul>
      )}

      {!isLoading && (suggestions === null || suggestions.length > 0) && (
        <Button type="button" variant="outline" onClick={onRegenerate} className="min-h-11 w-full">
          Relancer l&apos;analyse
        </Button>
      )}
    </div>
  )
}
