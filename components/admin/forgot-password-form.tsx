"use client"

import { useState } from "react"
import { Link } from "@/lib/i18n/routing"
import { CheckCircle, Loader2, Mail } from "lucide-react"
import { authClient } from "@/lib/auth-client"
import { authErrorMessage, TRY_AGAIN } from "@/lib/auth-error-message"
import { FormError } from "@/components/admin/shared/form-error"
import { ADMIN_LINK_QUIET } from "@/lib/ui/classes"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

type ForgotPasswordFormProps = {
  emailEnabled: boolean
}

export const ForgotPasswordForm = ({ emailEnabled }: ForgotPasswordFormProps) => {
  const [email, setEmail] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [isSent, setIsSent] = useState(false)
  const [error, setError] = useState("")

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!email.trim()) {
      setError("Saisissez votre adresse email.")
      return
    }

    setError("")
    setIsLoading(true)
    try {
      const { error: failure } = await authClient.requestPasswordReset({
        email,
        redirectTo: "/fr/admin/reset-password",
      })

      if (failure) {
        setError(authErrorMessage(failure))
        return
      }

      // Always show the same confirmation regardless of whether the email
      // matched a real user — avoids account enumeration.
      setIsSent(true)
    } catch {
      setError(TRY_AGAIN)
    } finally {
      setIsLoading(false)
    }
  }

  if (!emailEnabled) {
    return (
      <Card className="border-white/10 bg-white/5">
        <CardHeader>
          <CardTitle className="text-white">Mot de passe oublié</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-muted-foreground text-sm">
            L&apos;envoi d&apos;emails n&apos;est pas actif sur le site. Demandez à un
            administrateur de réinitialiser votre mot de passe.
          </p>
          <Button asChild variant="outline" size="lg" className="w-full">
            <Link href="/admin/login">Retour à la connexion</Link>
          </Button>
        </CardContent>
      </Card>
    )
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
                <span className="font-medium text-white">{email}</span>, un lien de réinitialisation
                vient de lui être envoyé.
              </p>
            </div>
            <Button asChild variant="outline" size="lg" className="w-full">
              <Link href="/admin/login">Retour à la connexion</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="border-white/10 bg-white/5">
      <CardHeader>
        <CardTitle className="text-white">Mot de passe oublié</CardTitle>
        <CardDescription className="text-muted-foreground">
          Recevez un lien de réinitialisation par email.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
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

          <FormError message={error} />

          <Button type="submit" disabled={isLoading} size="lg" className="w-full">
            {isLoading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Envoi…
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
          <Link href="/admin/login" className={ADMIN_LINK_QUIET}>
            Retour à la connexion
          </Link>
        </div>
      </CardContent>
    </Card>
  )
}
