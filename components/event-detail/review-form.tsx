"use client"

import { useEffect, useRef, useState, useTransition } from "react"
import { useTranslations } from "next-intl"
import { Send } from "lucide-react"
import { submitEventReview, type ReviewSubmitResult } from "@/lib/actions/review-submit"
import {
  REVIEW_COMMENT_MAX,
  REVIEW_COMMENT_MIN,
  REVIEW_NAME_MAX,
  REVIEW_RATINGS,
  type ReviewField,
} from "@/lib/schemas/review"
import { TURNSTILE_ACTIVE, TurnstileWidget } from "@/components/forms/turnstile-widget"
import { cn } from "@/lib/utils"
import { BUTTON_PRIMARY, FIELD, HEADING_3 } from "@/lib/ui/classes"

type ReviewFormProps = {
  slug: string
  locale: string
  /** Editor preview: the form works but never reaches the server. */
  preview?: boolean
}

const labelClass = "text-foreground mb-2 block font-sans text-ev-meta font-semibold"
const hintClass = "text-ed-mute mt-1.5 font-sans text-ev-label"
const choiceClass =
  "border-primary/60 bg-ed-bg-soft text-foreground has-[:checked]:border-primary has-[:checked]:bg-primary has-[:checked]:text-primary-foreground has-[:focus-visible]:outline-primary flex min-h-11 min-w-12 cursor-pointer items-center justify-center border px-4 font-mono text-ev-data transition-colors duration-150 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2"

export const ReviewForm = ({ slug, locale, preview = false }: ReviewFormProps) => {
  const t = useTranslations("reviews")
  const [state, setState] = useState<ReviewSubmitResult>({ status: "idle" })
  const [isPending, startTransition] = useTransition()
  const [verified, setVerified] = useState(!TURNSTILE_ACTIVE)
  const feedbackRef = useRef<HTMLDivElement>(null)
  const thanksRef = useRef<HTMLParagraphElement>(null)
  const [previewSent, setPreviewSent] = useState(false)

  useEffect(() => {
    if (state.status === "sent") thanksRef.current?.focus()
    else if (state.status !== "idle") feedbackRef.current?.focus()
  }, [state])

  // Submitting by hand keeps the text in place when the server asks for a fix.
  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (preview) {
      setPreviewSent(true)
      return
    }
    const formData = new FormData(e.currentTarget)
    startTransition(async () => {
      setState(await submitEventReview(slug, locale, { status: "idle" }, formData))
    })
  }

  if (state.status === "sent") {
    return (
      <div className="mt-10">
        <p ref={thanksRef} tabIndex={-1} className={HEADING_3}>
          {t("sentTitle")}
        </p>
        <p className="text-ed-bone text-ev-body mt-2">{t("sentBody")}</p>
      </div>
    )
  }

  const errors = state.errors ?? {}
  const feedback =
    state.status === "invalid"
      ? t("errorSummary")
      : state.status === "limited"
        ? t("errorLimited")
        : state.status === "unverified"
          ? t("errorUnverified")
          : state.status === "closed"
            ? t("errorClosed")
            : state.status === "error"
              ? t("errorServer")
              : null

  const errorId = (field: ReviewField) => `review-${field}-error`
  const errorNode = (field: ReviewField) =>
    errors[field] ? (
      <p id={errorId(field)} className="text-ev-meta mt-2 font-sans text-red-300">
        {t(`error.${errors[field]}`, {
          min: REVIEW_COMMENT_MIN,
          max: field === "authorName" ? REVIEW_NAME_MAX : REVIEW_COMMENT_MAX,
        })}
      </p>
    ) : null
  const describedBy = (field: ReviewField, hint?: string) =>
    [hint, errors[field] && errorId(field)].filter(Boolean).join(" ") || undefined

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      aria-labelledby="review-form-title"
      aria-describedby="review-charter"
      className="mt-10 space-y-6"
    >
      <div className="absolute -left-[9999px]" aria-hidden="true">
        <label htmlFor="review-website">Ne pas remplir</label>
        <input type="text" id="review-website" name="website" tabIndex={-1} autoComplete="off" />
      </div>

      <div>
        <h3 id="review-form-title" className={HEADING_3}>
          {t("formTitle")}
        </h3>
        <p className="text-ed-bone text-ev-meta mt-2">{t("formIntro")}</p>
      </div>

      {feedback && (
        <div
          ref={feedbackRef}
          tabIndex={-1}
          role="alert"
          className="text-ev-meta border-l-2 border-red-400 bg-red-500/10 px-4 py-3 text-red-200"
        >
          {feedback}
        </div>
      )}

      <fieldset
        aria-invalid={errors.rating ? true : undefined}
        aria-describedby={describedBy("rating")}
      >
        <legend className={labelClass}>
          {t("ratingLabel")}{" "}
          <span className="text-primary" aria-hidden="true">
            *
          </span>
          <span className="sr-only">({t("required")})</span>
        </legend>
        <div className="flex flex-wrap gap-2">
          {REVIEW_RATINGS.map((value) => (
            <label key={value} className={choiceClass}>
              <input type="radio" name="rating" value={value} className="sr-only" />
              <span aria-hidden="true">{value}</span>
              <span className="sr-only">{t("rating", { value })}</span>
            </label>
          ))}
        </div>
        {errorNode("rating")}
      </fieldset>

      <div>
        <label htmlFor="review-comment" className={labelClass}>
          {t("commentLabel")}{" "}
          <span className="text-primary" aria-hidden="true">
            *
          </span>
          <span className="sr-only">({t("required")})</span>
        </label>
        <textarea
          id="review-comment"
          name="comment"
          rows={5}
          maxLength={REVIEW_COMMENT_MAX}
          aria-invalid={errors.comment ? true : undefined}
          aria-describedby={describedBy("comment", "review-comment-hint")}
          className={cn(FIELD, "resize-y")}
        />
        <p id="review-comment-hint" className={hintClass}>
          {t("commentHint", { min: REVIEW_COMMENT_MIN, max: REVIEW_COMMENT_MAX })}
        </p>
        {errorNode("comment")}
      </div>

      <div>
        <label htmlFor="review-name" className={labelClass}>
          {t("nameLabel")}{" "}
          <span className="text-primary" aria-hidden="true">
            *
          </span>
          <span className="sr-only">({t("required")})</span>
        </label>
        <input
          id="review-name"
          name="authorName"
          type="text"
          maxLength={REVIEW_NAME_MAX}
          autoComplete="given-name"
          aria-invalid={errors.authorName ? true : undefined}
          aria-describedby={describedBy("authorName", "review-name-hint")}
          className={cn(FIELD, "md:max-w-sm")}
        />
        <p id="review-name-hint" className={hintClass}>
          {t("nameHint")}
        </p>
        {errorNode("authorName")}
      </div>

      {preview ? null : (
        <TurnstileWidget
          locale={locale}
          resetKey={state.status === "invalid" ? null : state}
          onVerifiedChange={setVerified}
        />
      )}

      <button
        type="submit"
        disabled={isPending || (!preview && !verified)}
        className={cn(BUTTON_PRIMARY, "w-full cursor-pointer md:w-auto")}
      >
        {isPending ? (
          t("sending")
        ) : (
          <>
            <Send className="size-5" aria-hidden="true" />
            {t("send")}
          </>
        )}
      </button>
      {preview ? (
        <p role="status" className="text-primary text-ev-meta">
          {previewSent ? t("previewNotice") : null}
        </p>
      ) : null}
    </form>
  )
}
