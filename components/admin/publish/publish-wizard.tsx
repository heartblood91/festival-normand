"use client"

import { useState, useEffect } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { ChevronLeft, ChevronRight, Loader2 } from "lucide-react"
import { toast } from "sonner"
import {
  checkSEO,
  checkAccessibility,
  checkSpelling,
  translateMultipleFields,
  type SEOSuggestion,
  type A11ySuggestion,
  type SpellingCorrection,
} from "@/lib/actions/ai-publish"
import { IssueCheckStep } from "./issue-check-step"
import { SpellingCheckStep } from "./spelling-check-step"
import { TranslationStep } from "./translation-step"
import { ConfirmationStep } from "./confirmation-step"
import { ADMIN_CHIP, ADMIN_CHIP_SELECTED, ADMIN_NOTE } from "@/lib/ui/classes"
import { cn } from "@/lib/utils"
import { useAiAvailability } from "@/components/admin/shared/use-ai-availability"

export type PublishWizardResult = {
  translations: Record<string, string>
  corrections: SpellingCorrection[]
}

type PublishWizardProps = {
  title: string
  content: string
  locale: string
  contentType: "event" | "news" | "page"
  /** Source fields whose translation is still empty; existing ones are kept. */
  translationSource: Record<string, string>
  /** Saves the content; resolves to false when the server refused it. */
  onComplete: (result: PublishWizardResult) => Promise<boolean>
  onCancel: () => void
}

type Step = "seo" | "a11y" | "spelling" | "translation" | "confirmation"

const STEPS: Step[] = ["seo", "a11y", "spelling", "translation", "confirmation"]

const stepLabels: Record<Step, string> = {
  seo: "Référencement",
  a11y: "Accessibilité",
  spelling: "Orthographe",
  translation: "Traduction",
  confirmation: "Confirmation",
}

export const PublishWizard = ({
  title,
  content,
  locale,
  contentType,
  translationSource,
  onComplete,
  onCancel,
}: PublishWizardProps) => {
  const [currentStep, setCurrentStep] = useState<Step>("seo")
  const [isLoading, setIsLoading] = useState(true)

  const [seoSuggestions, setSeoSuggestions] = useState<SEOSuggestion[] | null>(null)
  const [seoDismissed, setSeoDismissed] = useState<Set<number>>(new Set())

  const [a11ySuggestions, setA11ySuggestions] = useState<A11ySuggestion[] | null>(null)
  const [a11yDismissed, setA11yDismissed] = useState<Set<number>>(new Set())

  const [spellingCorrections, setSpellingCorrections] = useState<SpellingCorrection[] | null>(null)
  const [spellingAccepted, setSpellingAccepted] = useState<Set<number>>(new Set())

  const [translatedFields, setTranslatedFields] = useState<Record<string, string>>({})
  const [sourceFields, setSourceFields] = useState<Record<string, string>>({})

  const [isPublishing, setIsPublishing] = useState(false)
  const aiAvailable = useAiAvailability()

  useEffect(() => {
    const runAnalysis = async () => {
      setIsLoading(true)
      try {
        setSourceFields(translationSource)

        const [seoResults, a11yResults, spellingResults, translationResults] = await Promise.all([
          checkSEO(title, content, locale),
          checkAccessibility(content),
          checkSpelling(content, locale),
          Object.keys(translationSource).length > 0
            ? translateMultipleFields(translationSource, locale, locale === "fr" ? "en" : "fr")
            : Promise.resolve({}),
        ])

        setSeoSuggestions(seoResults)
        setA11ySuggestions(a11yResults)
        setSpellingCorrections(spellingResults)
        setTranslatedFields(translationResults)
      } catch {
        toast.error("L'analyse du contenu a échoué.")
      } finally {
        setIsLoading(false)
      }
    }

    runAnalysis()
    // The analysis runs once, on the content the editor asked to publish.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleRegenerateSEO = async () => {
    setIsLoading(true)
    try {
      const results = await checkSEO(title, content, locale)
      setSeoSuggestions(results)
      setSeoDismissed(new Set())
    } catch {
      toast.error("La nouvelle analyse du référencement a échoué.")
    } finally {
      setIsLoading(false)
    }
  }

  const handleRegenerateA11y = async () => {
    setIsLoading(true)
    try {
      const results = await checkAccessibility(content)
      setA11ySuggestions(results)
      setA11yDismissed(new Set())
    } catch {
      toast.error("La nouvelle vérification d'accessibilité a échoué.")
    } finally {
      setIsLoading(false)
    }
  }

  const handleRegenerateSpelling = async () => {
    setIsLoading(true)
    try {
      const results = await checkSpelling(content, locale)
      setSpellingCorrections(results)
      setSpellingAccepted(new Set())
    } catch {
      toast.error("La nouvelle vérification orthographique a échoué.")
    } finally {
      setIsLoading(false)
    }
  }

  const handleRegenerateTranslation = async () => {
    setIsLoading(true)
    try {
      const results = await translateMultipleFields(
        sourceFields,
        locale,
        locale === "fr" ? "en" : "fr"
      )
      setTranslatedFields(results)
    } catch {
      toast.error("La nouvelle traduction a échoué.")
    } finally {
      setIsLoading(false)
    }
  }

  // The form saves and reports the server result; the wizard only closes on success.
  const handlePublish = async () => {
    setIsPublishing(true)
    try {
      await onComplete({
        translations: Object.fromEntries(
          Object.entries(translatedFields).filter(([, value]) => value?.trim())
        ),
        corrections: (spellingCorrections ?? []).filter((_, index) => spellingAccepted.has(index)),
      })
    } finally {
      setIsPublishing(false)
    }
  }

  const canGoNext = currentStep !== "confirmation" && !isLoading

  const currentStepIndex = STEPS.indexOf(currentStep)
  const isFirstStep = currentStepIndex === 0
  const isLastStep = currentStepIndex === STEPS.length - 1

  return (
    <Dialog open onOpenChange={(open) => !open && !isPublishing && onCancel()}>
      <DialogContent className="bg-background max-h-[90dvh] max-w-2xl overflow-y-auto border-white/10 text-white">
        <DialogHeader>
          <DialogTitle className="text-lg font-semibold">
            Publier — {stepLabels[currentStep]}
          </DialogTitle>
          <nav aria-label="Étapes de la publication" className="mt-3 flex flex-wrap gap-2">
            {STEPS.map((step) => (
              <button
                key={step}
                type="button"
                onClick={() => setCurrentStep(step)}
                disabled={isLoading || isPublishing}
                aria-current={currentStep === step ? "step" : undefined}
                className={cn(
                  ADMIN_CHIP,
                  "disabled:opacity-60",
                  currentStep === step && ADMIN_CHIP_SELECTED
                )}
              >
                {stepLabels[step]}
              </button>
            ))}
          </nav>
        </DialogHeader>

        {aiAvailable === false && (
          <p role="status" className={cn(ADMIN_NOTE, "p-3 text-sm")}>
            Vérifications IA indisponibles pour le moment : aucune suggestion ni traduction ne sera
            proposée. Vous pouvez tout de même publier.
          </p>
        )}

        <div className="py-4">
          {currentStep === "seo" && (
            <IssueCheckStep
              key="seo"
              kind="seo"
              suggestions={seoSuggestions}
              isLoading={isLoading}
              onRegenerate={handleRegenerateSEO}
              dismissed={seoDismissed}
              onDismiss={(index) => setSeoDismissed((previous) => new Set(previous).add(index))}
            />
          )}

          {currentStep === "a11y" && (
            <IssueCheckStep
              key="a11y"
              kind="a11y"
              suggestions={a11ySuggestions}
              isLoading={isLoading}
              onRegenerate={handleRegenerateA11y}
              dismissed={a11yDismissed}
              onDismiss={(index) => setA11yDismissed((previous) => new Set(previous).add(index))}
            />
          )}

          {currentStep === "spelling" && (
            <SpellingCheckStep
              corrections={spellingCorrections}
              isLoading={isLoading}
              onRegenerate={handleRegenerateSpelling}
              accepted={spellingAccepted}
              onToggleAccept={(i) => {
                const newAccepted = new Set(spellingAccepted)
                if (newAccepted.has(i)) {
                  newAccepted.delete(i)
                } else {
                  newAccepted.add(i)
                }
                setSpellingAccepted(newAccepted)
              }}
            />
          )}

          {currentStep === "translation" && (
            <TranslationStep
              sourceLocale={locale}
              sourceFields={sourceFields}
              translatedFields={translatedFields}
              isLoading={isLoading}
              onRegenerate={handleRegenerateTranslation}
              onEdit={(fieldName, value) => {
                setTranslatedFields({
                  ...translatedFields,
                  [fieldName]: value,
                })
              }}
            />
          )}

          {currentStep === "confirmation" && (
            <ConfirmationStep
              contentType={contentType}
              title={title}
              seoIssues={seoSuggestions && seoSuggestions.length - seoDismissed.size}
              a11yIssues={a11ySuggestions && a11ySuggestions.length - a11yDismissed.size}
              spelling={
                spellingCorrections && {
                  accepted: spellingAccepted.size,
                  ignored: spellingCorrections.length - spellingAccepted.size,
                }
              }
              translationApplied={Object.keys(translatedFields).length > 0}
            />
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-6">
          <div className="text-muted-foreground text-sm">
            Étape {currentStepIndex + 1} sur {STEPS.length}
          </div>

          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="ghost" onClick={onCancel} disabled={isPublishing}>
              Annuler
            </Button>

            <Button
              type="button"
              variant="outline"
              onClick={() => {
                const prevIndex = currentStepIndex - 1
                if (prevIndex >= 0) {
                  setCurrentStep(STEPS[prevIndex])
                }
              }}
              disabled={isFirstStep || isLoading || isPublishing}
              className="gap-1.5"
            >
              <ChevronLeft className="size-4" aria-hidden="true" />
              Précédent
            </Button>

            {!isLastStep && (
              <Button
                type="button"
                onClick={() => {
                  const nextIndex = currentStepIndex + 1
                  if (nextIndex < STEPS.length) {
                    setCurrentStep(STEPS[nextIndex])
                  }
                }}
                disabled={!canGoNext || isLoading || isPublishing}
                className="gap-1.5"
              >
                Suivant
                <ChevronRight className="size-4" aria-hidden="true" />
              </Button>
            )}

            {isLastStep && (
              <Button
                type="button"
                onClick={handlePublish}
                disabled={isPublishing || isLoading}
                className="gap-1.5"
              >
                {isPublishing && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
                Publier maintenant
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
