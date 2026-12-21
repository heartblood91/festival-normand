"use client"

import { useState } from "react"
import { Link } from "@/lib/i18n/routing"
import { useSearchParams } from "next/navigation"
import { toast } from "sonner"
import { Mail, Loader2, CheckCircle, LogIn } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { PasswordInput } from "@/components/ui/password-input"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { authClient } from "@/lib/auth-client"
import { authErrorMessage, TRY_AGAIN } from "@/lib/auth-error-message"
import { safeCallbackUrl } from "@/lib/utils/safe-callback"
import { FormError } from "@/components/admin/shared/form-error"
import { ADMIN_LINK_QUIET } from "@/lib/ui/classes"

type LoginFormProps = {
  emailEnabled: boolean
}

export const LoginForm = ({ emailEnabled }: LoginFormProps) => {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [isSent, setIsSent] = useState(false)
  const [mode, setMode] = useState<"password" | "magic-link">("password")
  const searchParams = useSearchParams()
  const callbackUrl = safeCallbackUrl(searchParams.get("callbackUrl"))
  // better-auth sends expired and used links back here with ?error=….
  const [error, setError] = useState(
    searchParams.get("error")
      ? "Ce lien de connexion n'est plus valable. Demandez-en un nouveau."
      : ""
  )

  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!email.trim() || !password.trim()) {
      setError("Saisissez votre adresse email et votre mot de passe.")
      return
    }

    setError("")
    setIsLoading(true)
    try {
      const { data, error: failure } = await authClient.signIn.email({
        email,
        password,
      })

      if (failure) {
        setError(authErrorMessage(failure))
        setIsLoading(false)
        return
      }

      if ((data as { twoFactorRedirect?: boolean })?.twoFactorRedirect) {
        window.location.href = `/fr/admin/verify-2fa?callbackUrl=${encodeURIComponent(callbackUrl)}`
        return
      }

      toast.success("Connexion réussie !")
      window.location.href = callbackUrl
    } catch {
      setError(TRY_AGAIN)
    } finally {
      setIsLoading(false)
    }
  }

  const handleMagicLink = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!email.trim()) {
      setError("Saisissez votre adresse email.")
      return
    }

    setError("")
    setIsLoading(true)
    try {
      const { error: failure } = await authClient.signIn.magicLink({
        email,
        callbackURL: callbackUrl,
        errorCallbackURL: "/fr/admin/login",
      })

      if (failure) {
        setError(authErrorMessage(failure))
        setIsLoading(false)
        return
      }

      setIsSent(true)
    } catch {
      setError(TRY_AGAIN)
    } finally {
      setIsLoading(false)
    }
  }

  const switchMode = (next: "password" | "magic-link") => {
    setError("")
    setMode(next)
  }

  if (isSent) {
    return (
      <Card className="border-white/10 bg-white/5">
        <CardContent className="pt-6">
          <div className="flex flex-col items-center gap-4 text-center">
            <CheckCircle className="h-12 w-12 text-green-500" />
            <div>
              <h2 className="text-lg font-semibold text-white">Email envoyé !</h2>
              <p className="text-muted-foreground mt-1 text-sm">
                Si un compte existe avec l&apos;adresse{" "}
                <span className="text-foreground font-medium">{email}</span>, un lien de connexion
                vient de lui être envoyé. Il est valable 10 minutes.
              </p>
            </div>
            <Button
              variant="outline"
              size="lg"
              onClick={() => {
                setIsSent(false)
                setEmail("")
              }}
            >
              Utiliser une autre adresse
            </Button>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="border-white/10 bg-white/5">
      <CardHeader>
        <CardTitle className="text-white">Connexion</CardTitle>
        <CardDescription className="text-muted-foreground">
          {mode === "password"
            ? "Connectez-vous avec votre email et mot de passe."
            : "Recevez un lien de connexion par email."}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form
          onSubmit={mode === "password" ? handlePasswordLogin : handleMagicLink}
          className="space-y-4"
        >
          <div className="space-y-2">
            <Label htmlFor="email" className="text-muted-foreground">
              Adresse email
            </Label>
            <Input
              id="email"
              name="email"
              type="email"
              placeholder="prenom.nom@exemple.fr"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
              autoFocus
              className="placeholder:text-muted-foreground border-white/10 bg-white/5 text-white"
            />
          </div>

          {mode === "password" && (
            <div className="space-y-2">
              <Label htmlFor="password" className="text-muted-foreground">
                Mot de passe
              </Label>
              <PasswordInput
                id="password"
                name="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="current-password"
                className="placeholder:text-muted-foreground border-white/10 bg-white/5 text-white"
              />
            </div>
          )}

          <FormError message={error} />

          <Button type="submit" disabled={isLoading} size="lg" className="w-full">
            {isLoading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                {mode === "password" ? "Connexion…" : "Envoi…"}
              </>
            ) : mode === "password" ? (
              <>
                <LogIn className="mr-2 h-4 w-4" />
                Se connecter
              </>
            ) : (
              <>
                <Mail className="mr-2 h-4 w-4" />
                Envoyer le lien
              </>
            )}
          </Button>
        </form>

        <div className="mt-4 flex flex-col items-center">
          {mode === "magic-link" ? (
            <button
              type="button"
              className={ADMIN_LINK_QUIET}
              onClick={() => switchMode("password")}
            >
              Se connecter avec un mot de passe
            </button>
          ) : emailEnabled ? (
            <>
              <button
                type="button"
                className={ADMIN_LINK_QUIET}
                onClick={() => switchMode("magic-link")}
              >
                Recevoir un lien de connexion par email
              </button>
              <Link href="/admin/forgot-password" className={ADMIN_LINK_QUIET}>
                Mot de passe oublié ?
              </Link>
            </>
          ) : (
            <p className="text-muted-foreground text-center text-sm">
              Mot de passe oublié ? Demandez à un administrateur de le réinitialiser : l&apos;envoi
              d&apos;emails n&apos;est pas actif.
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
