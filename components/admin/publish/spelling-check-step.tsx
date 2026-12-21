"use client"

import { ArrowRight, Check } from "lucide-react"
import { Button } from "@/components/ui/button"
import type { SpellingCorrection } from "@/lib/actions/ai-publish"
import { ADMIN_H3 } from "@/lib/ui/classes"
import { CheckClear, CheckLoading, CheckSkipped } from "./check-state"

type SpellingCheckStepProps = {
  /** null when the check could not run. */
  corrections: SpellingCorrection[] | null
  isLoading: boolean
  onRegenerate: () => void
  accepted: Set<number>
  onToggleAccept: (index: number) => void
}

export const SpellingCheckStep = ({
  corrections,
  isLoading,
  onRegenerate,
  accepted,
  onToggleAccept,
}: SpellingCheckStepProps) => (
  <div className="space-y-4">
    <div>
      <h3 className={ADMIN_H3}>Orthographe et grammaire</h3>
      {!isLoading && !!corrections?.length && (
        <p className="text-muted-foreground mt-1 text-sm">
          {`${corrections.length} correction${corrections.length > 1 ? "s proposées" : " proposée"}. Seules celles que vous acceptez sont appliquées.`}
        </p>
      )}
    </div>

    {isLoading ? (
      <CheckLoading label="Vérification de l'orthographe…" />
    ) : corrections === null ? (
      <CheckSkipped label="Non vérifié : l'IA n'a pas répondu." />
    ) : corrections.length === 0 ? (
      <CheckClear label="Aucune faute détectée." />
    ) : (
      <ul className="space-y-3">
        {corrections.map((correction, index) => (
          <li key={index} className="space-y-3 rounded-lg border border-white/15 bg-white/5 p-4">
            <p className="flex flex-wrap items-center gap-2 text-sm">
              <span className="sr-only">Remplacer </span>
              <del className="text-red-300">{correction.original}</del>
              <ArrowRight className="text-ed-mute size-4 shrink-0" aria-hidden="true" />
              <span className="sr-only"> par </span>
              <ins className="font-medium text-emerald-300 no-underline">
                {correction.corrected}
              </ins>
            </p>
            {correction.context && (
              <p className="text-muted-foreground text-sm">« {correction.context} »</p>
            )}
            <Button
              type="button"
              variant="outline"
              aria-pressed={accepted.has(index)}
              onClick={() => onToggleAccept(index)}
              className="min-h-11 w-full"
            >
              {accepted.has(index) && (
                <Check className="size-4 text-emerald-400" aria-hidden="true" />
              )}
              {accepted.has(index) ? "Correction acceptée" : "Accepter la correction"}
              <span className="sr-only"> : {correction.corrected}</span>
            </Button>
          </li>
        ))}
      </ul>
    )}

    {!isLoading && (corrections === null || corrections.length > 0) && (
      <Button type="button" variant="outline" onClick={onRegenerate} className="min-h-11 w-full">
        Relancer la vérification
      </Button>
    )}
  </div>
)
