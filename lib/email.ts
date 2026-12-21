import { Resend, type CreateEmailOptions } from "resend"

const DEFAULT_FROM = "Pierres en Lumières <onboarding@resend.dev>"

/**
 * Returns whether outbound email is configured for the current environment.
 *
 * Local dev and preprod intentionally use a placeholder key so the app boots
 * without crashing. Features that depend on email (magic-link, password reset,
 * invitation emails) read this flag to gate their UI and gracefully fall back
 * to manual link sharing.
 */
export const isEmailEnabled = (): boolean => {
  const key = process.env.RESEND_API_KEY
  if (!key) return false
  if (key.trim().length === 0) return false
  if (key.startsWith("re_placeholder")) return false
  return true
}

/** Sender of every email; its domain must be verified in Resend. */
export const fromAddress = (): string => process.env.RESEND_FROM_EMAIL?.trim() || DEFAULT_FROM

/**
 * Sends one email through Resend. The SDK reports API refusals (unverified
 * domain, bad key, quota) in its result instead of throwing, so they are
 * turned into an error here: callers must never claim a mail left when it did not.
 */
export const sendEmail = async (mail: Omit<CreateEmailOptions, "from">): Promise<void> => {
  const { error } = await new Resend(process.env.RESEND_API_KEY).emails.send({
    ...mail,
    from: fromAddress(),
  } as CreateEmailOptions)
  if (error) throw new Error(`Resend refused the email: ${error.name}`)
}
