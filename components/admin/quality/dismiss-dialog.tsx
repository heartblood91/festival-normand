"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

type DismissDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Number of issues being dismissed. */
  count: number
  onConfirm: (note: string) => Promise<boolean>
}

/** "Ce n'est pas un problème", with an optional note for the other editors. */
export const DismissDialog = ({ open, onOpenChange, count, onConfirm }: DismissDialogProps) => {
  const [note, setNote] = useState("")
  const [busy, setBusy] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    // React events cross portals: the event form around the panel must not submit.
    e.stopPropagation()
    setBusy(true)
    const done = await onConfirm(note)
    setBusy(false)
    if (done) {
      setNote("")
      onOpenChange(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <DialogHeader>
            <DialogTitle>Ce n&apos;est pas un problème</DialogTitle>
            <DialogDescription>
              {count > 1
                ? `Les ${count} signalements ne seront plus affichés tant que la valeur concernée ne change pas. Ils restent consultables dans les signalements ignorés.`
                : "Le signalement ne sera plus affiché tant que la valeur concernée ne change pas. Il reste consultable dans les signalements ignorés."}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <label htmlFor="dismiss-note" className="text-foreground block text-sm font-medium">
              Raison (facultatif)
            </label>
            <Textarea
              id="dismiss-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={500}
              placeholder="Ex. : lieu-dit connu, horaire communiqué plus tard…"
              className="border-white/10 bg-white/5 text-white"
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              className="min-h-11"
              onClick={() => onOpenChange(false)}
            >
              Annuler
            </Button>
            <Button type="submit" className="min-h-11" disabled={busy}>
              Confirmer
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
