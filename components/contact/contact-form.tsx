"use client"

import { useActionState } from "react"
import { useEffect, useRef, useState } from "react"
import { useLocale, useTranslations } from "next-intl"
import { Send } from "lucide-react"
import { DEPARTMENT_OPTIONS } from "@/lib/contact-schema"
import { TURNSTILE_ACTIVE, TurnstileWidget } from "@/components/forms/turnstile-widget"
import { sendContactEmail, type ContactActionResult } from "@/lib/actions/contact"
import { cn } from "@/lib/utils"
import { BUTTON_PRIMARY, FIELD } from "@/lib/ui/classes"
import { Notice } from "@/components/editorial/notice"

const initialState: ContactActionResult = {
  success: false,
  message: "",
}

const labelClass = "text-foreground text-ev-meta mb-2 block font-sans font-semibold"
const errorClass = "text-ev-meta mt-2 font-sans text-red-300"

const ContactForm = () => {
  const t = useTranslations()
  const locale = useLocale()
  const [state, formAction, isPending] = useActionState(sendContactEmail, initialState)
  const [verified, setVerified] = useState(!TURNSTILE_ACTIVE)
  const formRef = useRef<HTMLFormElement>(null)

  useEffect(() => {
    if (state.success) formRef.current?.reset()
  }, [state])

  // Field errors and the mail fallback speak for themselves; other outcomes stay until the next send.
  const showOutcome = !!state.message && !state.errors && !state.fallback

  const required = (
    <>
      {" "}
      <span className="text-primary" aria-hidden="true">
        *
      </span>
      <span className="sr-only"> ({t("contact.required")})</span>
    </>
  )

  return (
    <form ref={formRef} action={formAction} className="space-y-6" noValidate>
      <p className="text-ed-bone text-ev-meta">{t("contact.requiredHint")}</p>

      {/* Honeypot - hidden from real users */}
      <div className="absolute -left-[9999px]" aria-hidden="true">
        <label htmlFor="honeypot">Ne pas remplir</label>
        <input type="text" id="honeypot" name="honeypot" tabIndex={-1} autoComplete="off" />
      </div>

      <div>
        <label htmlFor="name" className={labelClass}>
          {t("contact.name")}
          {required}
        </label>
        <input
          type="text"
          id="name"
          name="name"
          autoComplete="name"
          required
          minLength={2}
          maxLength={100}
          className={FIELD}
          defaultValue={state.values?.name}
          aria-describedby={state.errors?.name ? "name-error" : undefined}
          aria-invalid={state.errors?.name ? true : undefined}
        />
        {state.errors?.name && (
          <p id="name-error" className={errorClass} role="alert">
            {state.errors.name[0]}
          </p>
        )}
      </div>

      <div>
        <label htmlFor="email" className={labelClass}>
          {t("contact.email")}
          {required}
        </label>
        <input
          type="email"
          id="email"
          name="email"
          autoComplete="email"
          required
          className={FIELD}
          defaultValue={state.values?.email}
          aria-describedby={state.errors?.email ? "email-error" : undefined}
          aria-invalid={state.errors?.email ? true : undefined}
        />
        {state.errors?.email && (
          <p id="email-error" className={errorClass} role="alert">
            {state.errors.email[0]}
          </p>
        )}
      </div>

      <div>
        <label htmlFor="department" className={labelClass}>
          {t("contact.departmentLabel")}
          {required}
        </label>
        {/* The key remounts the select: React's post-action form reset ignores a changed defaultValue on selects. */}
        <select
          key={state.values?.department ?? ""}
          id="department"
          name="department"
          required
          className={FIELD}
          defaultValue={state.values?.department ?? ""}
          aria-describedby={state.errors?.department ? "department-error" : undefined}
          aria-invalid={state.errors?.department ? true : undefined}
        >
          <option value="" disabled className="bg-ed-bg-soft">
            {t("contact.departmentPlaceholder")}
          </option>
          {DEPARTMENT_OPTIONS.map((dept) => (
            <option key={dept.value} value={dept.value} className="bg-ed-bg-soft">
              {dept.label}
            </option>
          ))}
        </select>
        {state.errors?.department && (
          <p id="department-error" className={errorClass} role="alert">
            {state.errors.department[0]}
          </p>
        )}
      </div>

      <div>
        <label htmlFor="message" className={labelClass}>
          {t("contact.message")}
          {required}
        </label>
        <textarea
          id="message"
          name="message"
          required
          minLength={10}
          maxLength={5000}
          rows={6}
          className={cn(FIELD, "resize-y")}
          defaultValue={state.values?.message}
          aria-describedby={state.errors?.message ? "message-error" : undefined}
          aria-invalid={state.errors?.message ? true : undefined}
        />
        {state.errors?.message && (
          <p id="message-error" className={errorClass} role="alert">
            {state.errors.message[0]}
          </p>
        )}
      </div>

      {state.fallback && (
        <div data-testid="contact-fallback" role="alert">
          <Notice tone="error">
            <p>{t("contact.unavailable")}</p>
            <a
              href={state.fallback.href}
              className="mt-2 inline-flex min-h-11 items-center font-semibold break-all underline underline-offset-4"
            >
              {state.fallback.email}
            </a>
          </Notice>
        </div>
      )}

      <TurnstileWidget
        locale={locale}
        resetKey={state.errors ? null : state}
        onVerifiedChange={setVerified}
      />

      <button
        type="submit"
        disabled={isPending || !verified}
        className={cn(BUTTON_PRIMARY, "w-full cursor-pointer md:w-auto")}
      >
        {isPending ? (
          t("contact.sending")
        ) : (
          <>
            <Send className="size-4" aria-hidden="true" />
            {t("contact.send")}
          </>
        )}
      </button>

      {showOutcome ? (
        <Notice tone={state.success ? "info" : "error"} role={state.success ? "status" : "alert"}>
          {state.message}
        </Notice>
      ) : null}
    </form>
  )
}

export { ContactForm }
