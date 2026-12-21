"use client"

import { useEffect, useState } from "react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { IssueCheckStep, type IssueCheckKind } from "@/components/admin/publish/issue-check-step"
import {
  checkAccessibility,
  checkSEO,
  type A11ySuggestion,
  type SEOSuggestion,
} from "@/lib/actions/ai-publish"

export type AiCheckKind = IssueCheckKind

type AiCheckDialogProps = {
  kind: AiCheckKind
  title: string
  content: string
  onClose: () => void
}

const HEADINGS: Record<AiCheckKind, { title: string; description: string }> = {
  seo: {
    title: "Vérifier le référencement",
    description:
      "Suggestions de l'IA pour que la page se trouve mieux sur Google : titre, structure, mots-clés (texte français).",
  },
  a11y: {
    title: "Vérifier l'accessibilité",
    description:
      "Suggestions de l'IA sur les titres, textes de liens et textes alternatifs des images (texte français).",
  },
}

// Mounted only while open, so every opening analyses the current text.
export const AiCheckDialog = ({ kind, title, content, onClose }: AiCheckDialogProps) => {
  const [isLoading, setIsLoading] = useState(true)
  const [suggestions, setSuggestions] = useState<(SEOSuggestion | A11ySuggestion)[] | null>(null)
  const [dismissed, setDismissed] = useState<Set<number>>(new Set())

  const run = async () => {
    setIsLoading(true)
    setDismissed(new Set())
    try {
      setSuggestions(
        kind === "seo" ? await checkSEO(title, content, "fr") : await checkAccessibility(content)
      )
    } catch {
      setSuggestions(null)
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    run()
    // Runs once per opening, on the text at that moment.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="bg-background max-w-2xl border-white/10 text-white">
        <DialogHeader>
          <DialogTitle>{HEADINGS[kind].title}</DialogTitle>
          <DialogDescription>{HEADINGS[kind].description}</DialogDescription>
        </DialogHeader>
        <div className="max-h-[70vh] overflow-y-auto py-2">
          <IssueCheckStep
            kind={kind}
            suggestions={suggestions}
            isLoading={isLoading}
            onRegenerate={run}
            dismissed={dismissed}
            onDismiss={(index) => setDismissed((previous) => new Set(previous).add(index))}
          />
        </div>
      </DialogContent>
    </Dialog>
  )
}
