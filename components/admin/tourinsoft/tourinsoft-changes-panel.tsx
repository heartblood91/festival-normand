"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Check, RefreshCw, UserCheck } from "lucide-react"
import { Button } from "@/components/ui/button"
import { ChangeDiff } from "@/components/admin/tourinsoft/change-diff"
import {
  resolveTourinsoftChangesAction,
  type EventTourinsoftChange,
} from "@/lib/actions/tourinsoft-changes"
import type { ChangeDecision } from "@/lib/tourinsoft/changes"
import { changeFieldLabel } from "@/lib/tourinsoft/change-display"
import { ADMIN_NOTE } from "@/lib/ui/classes"
import { cn } from "@/lib/utils"

type TourinsoftChangesPanelProps = {
  changes: EventTourinsoftChange[]
  /** Unsaved form edits: resolving reloads the form, so they must be saved first. */
  dirty: boolean
}

const dateFormat = new Intl.DateTimeFormat("fr-FR", {
  dateStyle: "long",
  timeZone: "Europe/Paris",
})

/** Pending Tourinsoft values on fields the editor owns: accept or keep each one. */
export const TourinsoftChangesPanel = ({ changes, dirty }: TourinsoftChangesPanelProps) => {
  const router = useRouter()
  const [busy, setBusy] = useState(false)

  const resolve = async (ids: string[], decision: ChangeDecision) => {
    setBusy(true)
    try {
      const result = await resolveTourinsoftChangesAction(ids, decision)
      if (result.success) {
        toast.success(result.message)
        router.refresh()
      } else {
        toast.error(result.message)
      }
    } finally {
      setBusy(false)
    }
  }

  const disabled = busy || dirty
  const allIds = changes.map((change) => change.id)

  return (
    <section
      id="modifications-tourinsoft"
      aria-labelledby="tourinsoft-changes-heading"
      className="space-y-4 rounded-xl border border-white/20 bg-white/5 p-4 md:p-6"
    >
      <div className="space-y-1">
        <h2
          id="tourinsoft-changes-heading"
          className="font-display flex items-center gap-2 text-lg font-medium text-white"
        >
          <RefreshCw className="text-ed-mute size-4" aria-hidden="true" />
          Modifications Tourinsoft à valider ({changes.length})
        </h2>
        <p className="text-muted-foreground text-sm">
          Tourinsoft a changé ces champs depuis qu&apos;un éditeur est intervenu sur la fiche. La
          synchronisation ne remplace pas la version en ligne : choisissez celle qui doit
          l&apos;être.
        </p>
        {dirty && (
          <p role="status" className={cn(ADMIN_NOTE, "px-3 py-2 text-sm")}>
            Enregistrez d&apos;abord vos modifications du formulaire : choisir une version recharge
            la fiche.
          </p>
        )}
      </div>

      {changes.length > 1 && (
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="min-h-11"
            disabled={disabled}
            onClick={() => resolve(allIds, "accept")}
          >
            Prendre toutes les versions Tourinsoft ({changes.length})
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="min-h-11"
            disabled={disabled}
            onClick={() => resolve(allIds, "keep")}
          >
            Garder toutes les versions en ligne
          </Button>
        </div>
      )}

      <ul className="space-y-3">
        {changes.map((change) => {
          const label = changeFieldLabel(change.field)
          return (
            <li
              key={change.id}
              className="bg-background space-y-3 rounded-lg border border-white/10 p-3"
            >
              <div>
                <h3 className="text-sm font-semibold text-white">
                  Tourinsoft a modifié ce champ : {label}
                </h3>
                <p className="text-muted-foreground text-xs">
                  Détecté le {dateFormat.format(new Date(change.detectedAt))}
                </p>
              </div>
              <ChangeDiff
                field={change.field}
                previousValue={change.previousValue}
                editorValue={change.editorValue}
                upstreamValue={change.upstreamValue}
              />
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  className="min-h-11"
                  disabled={disabled}
                  onClick={() => resolve([change.id], "accept")}
                >
                  <Check className="mr-2 size-4" aria-hidden="true" />
                  Prendre la version Tourinsoft
                  <span className="sr-only"> ({label})</span>
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="min-h-11"
                  disabled={disabled}
                  onClick={() => resolve([change.id], "keep")}
                >
                  <UserCheck className="mr-2 size-4" aria-hidden="true" />
                  Garder la version en ligne
                  <span className="sr-only"> ({label})</span>
                </Button>
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
