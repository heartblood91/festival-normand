"use client"

import { useState } from "react"
import { Eye, Languages, Search, AccessibilityIcon, ArrowLeft, Info, Loader2 } from "lucide-react"
import { toast } from "sonner"
import { Button, buttonVariants } from "@/components/ui/button"
import { PreviewDrawer } from "./preview-drawer"
import { AiCheckDialog, type AiCheckKind } from "./ai-check-dialog"
import { StatusBadge } from "./status-badge"
import { useAiAvailability } from "./use-ai-availability"
import { ADMIN_TAG } from "@/lib/ui/classes"
import Link from "next/link"

/** French source analysed by the search and accessibility checks, and the EN auto-fill. */
export type FormAiTools = {
  title: string
  content: string
  /** Fills empty EN fields; resolves to the number of fields filled. */
  translateMissing: () => Promise<number>
}

type FormActionBarProps = {
  previewUrl?: string
  /** Omitted for content without a publication state (static pages). */
  isPublished?: boolean
  /** It was online before: "Dépublié" rather than "Brouillon" when it is not published. */
  everPublished?: boolean
  /** Unsaved changes in the form. */
  isDirty?: boolean
  onTogglePublish?: (published: boolean) => void
  ai?: FormAiTools
  onSubmit?: () => void
  isSubmitting?: boolean
  saveLabel?: string
  backUrl?: string
}

export const FormActionBar = ({
  previewUrl,
  isPublished,
  everPublished = false,
  isDirty = false,
  onTogglePublish,
  ai,
  onSubmit,
  isSubmitting = false,
  saveLabel = "Enregistrer",
  backUrl,
}: FormActionBarProps) => {
  const [previewOpen, setPreviewOpen] = useState(false)
  const [check, setCheck] = useState<AiCheckKind | null>(null)
  const [isTranslating, setIsTranslating] = useState(false)
  const aiAvailable = useAiAvailability()
  const aiDisabled = !aiAvailable || isTranslating

  const handleTranslate = async () => {
    if (!ai) return
    setIsTranslating(true)
    try {
      const filled = await ai.translateMissing()
      if (filled > 0) {
        toast.success(
          filled > 1
            ? `${filled} champs anglais remplis : relisez l'onglet EN.`
            : "1 champ anglais rempli : relisez l'onglet EN."
        )
      } else {
        toast.info("Rien à traduire : les champs anglais sont déjà remplis.")
      }
    } catch {
      toast.error("La traduction a échoué. Réessayez plus tard.")
    } finally {
      setIsTranslating(false)
    }
  }

  return (
    <>
      <div className="bg-background sticky top-0 z-10 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-3 py-3 md:px-6">
        <div className="flex flex-wrap items-center gap-2">
          {backUrl ? (
            <Link
              href={backUrl}
              aria-label="Retour à la liste"
              className={buttonVariants({ variant: "ghost", size: "icon" })}
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </Link>
          ) : null}
          {isPublished !== undefined && (
            <StatusBadge published={isPublished} everPublished={everPublished} />
          )}
          {/* Always rendered so screen readers announce the change. */}
          <span
            role="status"
            className="text-foreground flex items-center gap-2 text-xs whitespace-nowrap"
          >
            {isDirty && (
              <>
                <span className="bg-primary size-2 rounded-full" aria-hidden="true" />
                Modifications non enregistrées
              </>
            )}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {ai && (
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleTranslate}
                disabled={aiDisabled}
                aria-describedby={aiAvailable === false ? "ai-unavailable" : undefined}
              >
                {isTranslating ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Languages className="mr-2 h-4 w-4" />
                )}
                Traduire
              </Button>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setCheck("seo")}
                disabled={aiDisabled}
                aria-describedby={aiAvailable === false ? "ai-unavailable" : undefined}
              >
                <Search className="mr-2 h-4 w-4" />
                Référencement
              </Button>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setCheck("a11y")}
                disabled={aiDisabled}
                aria-describedby={aiAvailable === false ? "ai-unavailable" : undefined}
              >
                <AccessibilityIcon className="mr-2 h-4 w-4" />
                Accessibilité
              </Button>
              {aiAvailable === false && (
                <span
                  id="ai-unavailable"
                  title="Traduction et vérifications assistées désactivées : l'IA n'est pas disponible sur cet environnement"
                  className={ADMIN_TAG}
                >
                  <Info className="size-3" aria-hidden="true" />
                  IA indisponible
                  <span className="sr-only">
                    {" "}
                    : l'IA n'est pas disponible sur cet environnement
                  </span>
                </span>
              )}
            </>
          )}

          {previewUrl && (
            <Button type="button" variant="outline" size="sm" onClick={() => setPreviewOpen(true)}>
              <Eye className="mr-2 h-4 w-4" />
              Aperçu
            </Button>
          )}

          <div className="bg-background fixed inset-x-0 bottom-0 z-30 flex justify-end gap-2 border-t border-white/10 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] empty:hidden md:static md:z-auto md:border-0 md:bg-transparent md:p-0">
            {onTogglePublish && isPublished !== undefined && (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  onTogglePublish(!isPublished)
                  // Auto-submit after state update so the change persists
                  requestAnimationFrame(() => onSubmit?.())
                }}
              >
                {isPublished ? "Dépublier" : "Publier"}
              </Button>
            )}

            {onSubmit && (
              <Button type="button" onClick={onSubmit} disabled={isSubmitting}>
                {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {saveLabel}
              </Button>
            )}
          </div>
        </div>
      </div>

      {ai && check && (
        <AiCheckDialog
          kind={check}
          title={ai.title}
          content={ai.content}
          onClose={() => setCheck(null)}
        />
      )}

      {previewUrl && (
        <PreviewDrawer url={previewUrl} open={previewOpen} onClose={() => setPreviewOpen(false)} />
      )}
    </>
  )
}
