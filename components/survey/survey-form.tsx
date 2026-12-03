"use client"

import { useEffect, useRef, useState, useTransition } from "react"
import { useTranslations } from "next-intl"
import { Send } from "lucide-react"
import { Link } from "@/lib/i18n/routing"
import { submitSurveyResponse, type SurveySubmitResult } from "@/lib/actions/survey-submit"
import { RATING_VALUES, MAX_TEXT_ANSWER } from "@/lib/schemas/survey"
import type { PublicSurvey, PublicSurveyQuestion } from "@/lib/queries/surveys"
import { TURNSTILE_ACTIVE, TurnstileWidget } from "@/components/forms/turnstile-widget"
import { cn } from "@/lib/utils"
import { BUTTON_PRIMARY, BUTTON_QUIET, FIELD, HEADING_2, HEADING_3 } from "@/lib/ui/classes"

type SurveyFormProps = {
  survey: PublicSurvey
  locale: string
}

const legendClass = cn(HEADING_3, "leading-snug")
const RATING_CLASS =
  "border-primary/60 bg-ed-bg-soft text-foreground has-[:checked]:border-primary has-[:checked]:bg-primary has-[:checked]:text-primary-foreground has-[:focus-visible]:outline-primary flex min-h-11 min-w-12 cursor-pointer items-center justify-center border px-4 font-mono text-ev-data transition-colors duration-150 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2"
const OPTION_CLASS =
  "border-primary/60 bg-ed-bg-soft text-foreground has-[:checked]:border-primary has-[:checked]:bg-primary/15 has-[:focus-visible]:outline-primary flex min-h-11 cursor-pointer items-center gap-3 border px-4 py-2.5 font-sans text-ev-meta transition-colors duration-150 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2"

const fieldName = (question: PublicSurveyQuestion) => `q_${question.id}`

export const SurveyForm = ({ survey, locale }: SurveyFormProps) => {
  const t = useTranslations("survey")
  const [state, setState] = useState<SurveySubmitResult>({ status: "idle" })
  const [isPending, startTransition] = useTransition()
  const [verified, setVerified] = useState(!TURNSTILE_ACTIVE)
  const feedbackRef = useRef<HTMLDivElement>(null)
  const thanksRef = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    if (state.status === "sent") thanksRef.current?.focus()
    else if (state.status !== "idle") feedbackRef.current?.focus()
  }, [state])

  // Submitting by hand keeps the answers in place when the server asks for a fix.
  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const formData = new FormData(e.currentTarget)
    startTransition(async () => {
      setState(await submitSurveyResponse(survey.slug, locale, { status: "idle" }, formData))
    })
  }

  if (state.status === "sent") {
    return (
      <div className="border-primary/15 mt-10 border-t pt-8">
        <h2 ref={thanksRef} tabIndex={-1} className={HEADING_2}>
          {t("sentTitle")}
        </h2>
        <p className="text-ed-bone text-ev-body mt-4">{t("sentBody")}</p>
        <Link href="/" className={cn(BUTTON_QUIET, "mt-6")}>
          {t("backHome")}
        </Link>
      </div>
    )
  }

  const errors = state.errors ?? {}
  const feedback =
    state.status === "invalid"
      ? Object.keys(errors).length
        ? t("errorSummary")
        : t("errorEmpty")
      : state.status === "limited"
        ? t("errorLimited")
        : state.status === "unverified"
          ? t("errorUnverified")
          : state.status === "error"
            ? t("errorServer")
            : null

  const errorText = (question: PublicSurveyQuestion) =>
    errors[question.id] === "required"
      ? t("errorRequired")
      : errors[question.id]
        ? t("errorInvalid")
        : null

  return (
    <form onSubmit={handleSubmit} className="space-y-10" noValidate>
      <div className="absolute -left-[9999px]" aria-hidden="true">
        <label htmlFor="survey-website">Ne pas remplir</label>
        <input type="text" id="survey-website" name="website" tabIndex={-1} autoComplete="off" />
      </div>

      <p className="text-ed-bone text-ev-meta font-sans">{t("requiredHint")}</p>

      {feedback && (
        <div
          ref={feedbackRef}
          tabIndex={-1}
          role="alert"
          className="text-ev-meta border-l-2 border-red-400 bg-red-500/10 px-4 py-3 font-sans text-red-200"
        >
          {feedback}
        </div>
      )}

      {survey.questions.map((question, index) => {
        const error = errorText(question)
        const errorId = `${question.id}-error`
        const label = (
          <>
            <span className="text-primary mr-2 font-mono text-[0.8125rem] tabular-nums">
              {index + 1}.
            </span>
            {question.label}
            {question.required && (
              <>
                {" "}
                <span className="text-primary" aria-hidden="true">
                  *
                </span>
                <span className="sr-only">({t("required")})</span>
              </>
            )}
          </>
        )
        const errorNode = error && (
          <p id={errorId} className="text-ev-meta mt-2 font-sans text-red-300">
            {error}
          </p>
        )

        if (question.type === "text") {
          return (
            <div key={question.id}>
              <label htmlFor={fieldName(question)} className={cn(legendClass, "mb-4 block")}>
                {label}
              </label>
              <textarea
                id={fieldName(question)}
                name={fieldName(question)}
                rows={4}
                maxLength={MAX_TEXT_ANSWER}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? errorId : undefined}
                className={cn(FIELD, "min-h-32 resize-y")}
              />
              {errorNode}
            </div>
          )
        }

        const isRating = question.type === "rating"
        const isMultiple = question.type === "multiple"
        return (
          <fieldset
            key={question.id}
            aria-invalid={error ? true : undefined}
            aria-describedby={
              [(isRating || isMultiple) && `${question.id}-scale`, error && errorId]
                .filter(Boolean)
                .join(" ") || undefined
            }
          >
            <legend className={cn(legendClass, "mb-4")}>{label}</legend>
            {(isRating || isMultiple) && (
              <p
                id={`${question.id}-scale`}
                className="text-ed-bone text-ev-meta -mt-2 mb-3 font-sans"
              >
                {isRating ? t("ratingLegend") : t("printMultiple")}
              </p>
            )}
            <div className={isRating ? "flex flex-wrap gap-2" : "grid gap-2 md:grid-cols-2"}>
              {isRating
                ? RATING_VALUES.map((value) => (
                    <label key={value} className={RATING_CLASS}>
                      <input
                        type="radio"
                        name={fieldName(question)}
                        value={value}
                        className="sr-only"
                      />
                      <span aria-hidden="true">{value}</span>
                      <span className="sr-only">{t("ratingValue", { value })}</span>
                    </label>
                  ))
                : question.options.map((option) => (
                    <label key={option.id} className={OPTION_CLASS}>
                      <input
                        type={isMultiple ? "checkbox" : "radio"}
                        name={fieldName(question)}
                        value={option.id}
                        className="accent-primary size-5 shrink-0"
                      />
                      <span>{option.label}</span>
                    </label>
                  ))}
            </div>
            {errorNode}
          </fieldset>
        )
      })}

      <TurnstileWidget
        locale={locale}
        resetKey={state.status === "invalid" ? null : state}
        onVerifiedChange={setVerified}
      />

      <button
        type="submit"
        disabled={isPending || !verified}
        className={cn(BUTTON_PRIMARY, "w-full cursor-pointer md:w-auto")}
      >
        {isPending ? (
          t("sending")
        ) : (
          <>
            <Send className="size-4" aria-hidden="true" />
            {t("send")}
          </>
        )}
      </button>
    </form>
  )
}
