"use client"

import { useEffect, useRef, useState } from "react"
import { Loader2, Sparkles } from "lucide-react"
import { Label } from "@/components/ui/label"
import { ImageUpload } from "@/components/admin/image-upload"
import { proposeAltText } from "@/lib/actions/ai-publish"
import { AltTextField } from "./alt-text-field"

export type CoverAlt = { fr: string; en: string; byAi: boolean }

type CoverImageFieldProps = {
  value: string
  onChange: (url: string) => void
  alt: CoverAlt
  onAltChange: (alt: CoverAlt) => void
  /** Page title the AI may use to name the place in the description. */
  context: string
  errors: Record<string, string[]>
}

type AutoAltState = { status: "idle" | "pending" } | { status: "failed"; message: string }

/**
 * Cover upload with its FR/EN alt texts. A new image is described by the AI
 * at once; the editor can rewrite the text, which then stops being "IA".
 */
export const CoverImageField = ({
  value,
  onChange,
  alt,
  onAltChange,
  context,
  errors,
}: CoverImageFieldProps) => {
  const [autoAlt, setAutoAlt] = useState<AutoAltState>({ status: "idle" })
  // Only the latest upload may fill the fields.
  const latestImage = useRef(value)
  const currentAlt = useRef(alt)
  useEffect(() => {
    currentAlt.current = alt
  }, [alt])

  const describe = async (url: string) => {
    setAutoAlt({ status: "pending" })
    try {
      const result = await proposeAltText(url, context)
      // A newer image, or a text the editor typed meanwhile, wins.
      if (latestImage.current !== url || currentAlt.current.fr.trim()) {
        setAutoAlt({ status: "idle" })
        return
      }
      if ("alt" in result) {
        onAltChange({ fr: result.alt, en: result.altEn, byAi: true })
        setAutoAlt({ status: "idle" })
      } else setAutoAlt({ status: "failed", message: result.error })
    } catch {
      if (latestImage.current === url)
        setAutoAlt({ status: "failed", message: "La description automatique a échoué." })
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <Label className="text-muted-foreground mb-2 block">Image de couverture</Label>
        <ImageUpload
          value={value}
          onChange={(url) => {
            latestImage.current = url
            onChange(url)
            // A new image needs its own description.
            onAltChange({ fr: "", en: "", byAi: false })
            if (url) void describe(url)
            else setAutoAlt({ status: "idle" })
          }}
          preset="cover"
        />
      </div>
      {value && (
        <>
          <input type="hidden" name="coverImageAltByAi" value={String(alt.byAi)} />
          <div role="status" className="text-sm">
            {autoAlt.status === "pending" && (
              <p className="text-muted-foreground flex items-center gap-2">
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                Description de l&apos;image par l&apos;IA…
              </p>
            )}
            {autoAlt.status === "failed" && (
              <p className="text-amber-300">
                Texte alternatif non généré : {autoAlt.message} Rédigez-le ci-dessous.
              </p>
            )}
            {alt.byAi && alt.fr && (
              <p className="flex items-center gap-2 text-amber-300">
                <Sparkles className="size-4" aria-hidden="true" />
                <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-xs font-medium">
                  Généré par IA
                </span>
                <span className="text-muted-foreground text-xs">
                  Relisez-le : il reste modifiable.
                </span>
              </p>
            )}
          </div>
          <AltTextField
            id="coverImageAltFr"
            name="coverImageAltFr"
            label="Texte alternatif (FR) *"
            value={alt.fr}
            onChange={(fr) => onAltChange({ ...alt, fr, byAi: false })}
            onAcceptProposal={(proposal) =>
              onAltChange({ fr: proposal.alt, en: proposal.altEn || alt.en, byAi: true })
            }
            imageUrl={value}
            context={context}
            error={errors.coverImageAltFr?.[0]}
          />
          <AltTextField
            id="coverImageAltEn"
            name="coverImageAltEn"
            label="Texte alternatif (EN)"
            value={alt.en}
            onChange={(en) => onAltChange({ ...alt, en, byAi: false })}
            error={errors.coverImageAltEn?.[0]}
            lang="en"
          />
        </>
      )}
    </div>
  )
}
