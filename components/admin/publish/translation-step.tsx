"use client"

import { Button } from "@/components/ui/button"
import { ADMIN_FIELD, ADMIN_H3 } from "@/lib/ui/classes"
import { cn } from "@/lib/utils"
import { CheckLoading, CheckSkipped } from "./check-state"
import { FIELD_LABELS } from "./labels"

type TranslationStepProps = {
  sourceLocale: string
  sourceFields: Record<string, string>
  translatedFields: Record<string, string>
  isLoading: boolean
  onRegenerate: () => void
  onEdit: (fieldName: string, value: string) => void
}

export const TranslationStep = ({
  sourceLocale,
  sourceFields,
  translatedFields,
  isLoading,
  onRegenerate,
  onEdit,
}: TranslationStepProps) => {
  const entries = Object.entries(sourceFields).filter(([, value]) => value?.trim())
  const translated = Object.keys(translatedFields).length > 0

  return (
    <div className="space-y-4">
      <div>
        <h3 className={ADMIN_H3}>Relire la traduction</h3>
        <p className="text-muted-foreground mt-1 text-sm">
          {sourceLocale === "fr" ? "Du français vers l'anglais." : "De l'anglais vers le français."}
        </p>
      </div>

      {isLoading ? (
        <CheckLoading label="Traduction en cours…" />
      ) : entries.length === 0 ? (
        <p className="text-muted-foreground rounded-lg border border-white/15 bg-white/5 p-4 text-sm">
          Rien à traduire : les traductions existantes sont conservées.
        </p>
      ) : (
        <>
          {!translated && (
            <CheckSkipped label="L'IA n'a pas proposé de traduction. Vous pouvez l'écrire ici ou plus tard." />
          )}
          <ul className="space-y-4">
            {entries.map(([key, sourceValue]) => {
              const label = FIELD_LABELS[key] ?? key
              return (
                <li key={key} className="rounded-lg border border-white/15 bg-white/5 p-4">
                  <h4 className="text-foreground mb-3 text-sm font-semibold">{label}</h4>
                  <div className="grid gap-4 md:grid-cols-2">
                    <div>
                      <p className="text-muted-foreground mb-1 text-sm">Texte d&apos;origine</p>
                      <p className="text-foreground rounded-lg border border-white/10 p-3 text-sm break-words whitespace-pre-wrap">
                        {sourceValue}
                      </p>
                    </div>
                    <div>
                      <label
                        htmlFor={`translation-${key}`}
                        className="text-muted-foreground mb-1 block text-sm"
                      >
                        Traduction<span className="sr-only"> : {label}</span>
                      </label>
                      <textarea
                        id={`translation-${key}`}
                        value={translatedFields[key] || ""}
                        onChange={(e) => onEdit(key, e.target.value)}
                        className={cn(ADMIN_FIELD, "field-sizing-content max-h-80")}
                        rows={3}
                      />
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>
          <Button
            type="button"
            variant="outline"
            onClick={onRegenerate}
            className="min-h-11 w-full"
          >
            Relancer la traduction
          </Button>
        </>
      )}
    </div>
  )
}
