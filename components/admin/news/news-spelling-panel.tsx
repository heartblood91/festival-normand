"use client"

import { useState } from "react"
import { SpellCheck } from "lucide-react"
import { Button } from "@/components/ui/button"
import { descriptionToPlainText } from "@/lib/events/description"
import {
  formatSpellingChanges,
  pendingSpelling,
  spellingChanges,
  type SpellingTexts,
} from "@/lib/quality/spelling"

type NewsSpellingPanelProps = {
  /** The saved article: the correction stays valid only on the texts the AI read. */
  saved: { titleFr: string; contentFr: string; spellingCheck: unknown }
  current: { titleFr: string; contentFr: string }
  /** Writes the corrected texts into the form. */
  onApply: (corrected: SpellingTexts) => void
}

/** The AI proofreading of the saved French texts, applied into the form on click. */
export const NewsSpellingPanel = ({ saved, current, onApply }: NewsSpellingPanelProps) => {
  const [applied, setApplied] = useState(false)
  const corrected = pendingSpelling({
    titleFr: saved.titleFr,
    descriptionFr: saved.contentFr,
    spellingCheck: saved.spellingCheck,
  })
  if (!corrected) return null

  const texts = { titleFr: saved.titleFr, descriptionFr: saved.contentFr }
  const edited =
    current.titleFr !== saved.titleFr ||
    descriptionToPlainText(current.contentFr) !== descriptionToPlainText(saved.contentFr)

  return (
    <section
      aria-labelledby="news-spelling-title"
      className="space-y-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4"
    >
      <h2
        id="news-spelling-title"
        className="flex items-center gap-2 text-base font-semibold text-amber-200"
      >
        <SpellCheck className="size-4" aria-hidden="true" />
        Relecture : corrections proposées
      </h2>
      <p className="text-sm text-white">
        {formatSpellingChanges(spellingChanges(texts, corrected))}
      </p>
      <div role="status" className="text-sm">
        {applied && (
          <p className="text-emerald-300">
            Corrections reportées dans le formulaire : enregistrez l&apos;article pour les valider.
          </p>
        )}
        {!applied && edited && (
          <p className="text-muted-foreground">
            Le titre ou le contenu ont changé depuis la relecture : enregistrez, l&apos;article sera
            relu.
          </p>
        )}
      </div>
      {!applied && !edited && (
        <Button
          type="button"
          size="sm"
          className="min-h-11"
          onClick={() => {
            onApply(corrected)
            setApplied(true)
          }}
        >
          Appliquer les corrections
        </Button>
      )}
    </section>
  )
}
