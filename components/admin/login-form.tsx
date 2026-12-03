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
import { safeCallbackUrl } from "@/lib/utils/safe-callback"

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

  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!email.trim() || !password.trim()) {
      toast.error("Veuillez remplir tous les champs.")
      return
    }

    setIsLoading(true)
    try {
      const { data, error } = await authClient.signIn.email({
        email,
        password,
      })

      if (error) {
        toast.error(error.message || "Email ou mot de passe incorrect.")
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
      toast.error("Une erreur est survenue. Veuillez réessayer.")
    } finally {
      setIsLoading(false)
    }
  }

  const handleMagicLink = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!email.trim()) {
      toast.error("Veuillez saisir votre adresse email.")
      return
    }

    setIsLoading(true)
    try {
      const { error } = await authClient.signIn.magicLink({
        email,
        callbackURL: callbackUrl,
      })

      if (error) {
        toast.error(error.message || "Une erreur est survenue.")
        setIsLoading(false)
        return
      }

      setIsSent(true)
      toast.success("Lien de connexion envoyé !")
    } catch {
      toast.error("Une erreur est survenue. Veuillez réessayer.")
    } finally {
      setIsLoading(false)
    }
  }

  if (isSent) {
    return (
      <Card className="border-white/10 bg-white/5 backdrop-blur-xl">
        <CardContent className="pt-6">
          <div className="flex flex-col items-center gap-4 text-center">
            <CheckCircle className="h-12 w-12 text-green-500" />
            <div>
              <h2 className="text-lg font-semibold text-white">Email envoyé !</h2>
              <p className="text-muted-foreground mt-1 text-sm">
                Un lien de connexion a été envoyé à{" "}
                <span className="font-medium text-white">{email}</span>.
              </p>
            </div>
            <Button
              variant="ghost"
              className="text-amber-500 hover:text-amber-400"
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
    <Card className="border-white/10 bg-white/5 backdrop-blur-xl">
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
              placeholder="admin@pierresenlumieres.fr"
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

          <Button
            type="submit"
            disabled={isLoading}
            className="text-primary-foreground w-full bg-amber-500 hover:bg-amber-400"
          >
            {isLoading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Connexion...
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

        <div className="mt-4 text-center">
          <button
            type="button"
            disabled={mode === "password" && !emailEnabled}
            title={
              mode === "password" && !emailEnabled
                ? "Envoi d'email désactivé sur cet environnement"
                : undefined
            }
            className="text-muted-foreground disabled:hover:text-muted-foreground text-sm transition-colors hover:text-amber-500 disabled:cursor-not-allowed disabled:opacity-50"
            onClick={() => setMode(mode === "password" ? "magic-link" : "password")}
          >
            {mode === "password" ? "Utiliser un lien magique" : "Se connecter avec un mot de passe"}
          </button>
          {mode === "password" && !emailEnabled && (
            <p className="text-muted-foreground mt-1 text-xs">
              L&apos;envoi d&apos;email est désactivé sur cet environnement.
            </p>
          )}
        </div>

        {mode === "password" && (
          <div className="mt-2 text-center">
            {emailEnabled ? (
              <Link
                href="/admin/forgot-password"
                className="text-muted-foreground text-xs underline-offset-2 transition-colors hover:text-amber-500 hover:underline"
              >
                Mot de passe oublié ?
              </Link>
            ) : (
              <span
                className="text-muted-foreground cursor-not-allowed text-xs"
                title="Envoi d'email désactivé sur cet environnement"
              >
                Mot de passe oublié ?
              </span>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
