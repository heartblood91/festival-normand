type AuthError = { status?: number; code?: string }

export const TRY_AGAIN = "Une erreur est survenue. Réessayez dans un instant."

// better-auth answers in English: its codes are translated here.
const MESSAGES: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: "Email ou mot de passe incorrect.",
  INVALID_EMAIL: "Cette adresse email n'est pas valide.",
  INVALID_PASSWORD: "Le mot de passe actuel est incorrect.",
  PASSWORD_TOO_SHORT: "Le mot de passe doit contenir au moins 8 caractères.",
  PASSWORD_TOO_LONG: "Le mot de passe est trop long.",
  INVALID_TOKEN: "Ce lien n'est plus valable. Demandez-en un nouveau.",
  INVALID_CODE: "Ce code est incorrect ou expiré.",
  INVALID_BACKUP_CODE: "Ce code de secours est incorrect ou déjà utilisé.",
  INVALID_TWO_FACTOR_COOKIE: "La vérification a expiré. Reconnectez-vous.",
}

/** French message for an authentication error, never the library's English one. */
export const authErrorMessage = (error: AuthError | null | undefined, fallback = TRY_AGAIN) => {
  if (error?.status === 429) return "Trop de tentatives. Attendez une minute, puis réessayez."
  return (error?.code && MESSAGES[error.code]) || fallback
}
