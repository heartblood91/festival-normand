"use client"

import { useState } from "react"
import { Link, useRouter } from "@/lib/i18n/routing"
import { CheckCircle, KeyRound, Loader2 } from "lucide-react"
import { authClient } from "@/lib/auth-client"
import { authErrorMessage, TRY_AGAIN } from "@/lib/auth-error-message"
import { FormError } from "@/components/admin/shared/form-error"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { PasswordInput } from "@/components/ui/password-input"

type ResetPasswordFormProps = {
  token?: string
}

export const ResetPasswordForm = ({ token }: ResetPasswordFormProps) => {
  const router = useRouter()
  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [isDone, setIsDone] = useState(false)
  const [error, setError] = useState("")

  if (!token) {
    return (
      <Card className="border-white/10 bg-white/5">
        <CardHeader>
          <CardTitle className="text-white">Lien invalide</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-muted-foreground text-sm">
            Ce lien n&apos;est plus valable : il a expiré ou a déjà servi. Demandez-en un nouveau.
          </p>
          <Button asChild variant="outline" size="lg" className="w-full">
            <Link href="/admin/forgot-password">Demander un nouveau lien</Link>
          </Button>
        </CardContent>
      </Card>
    )
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (password.length < 8) {
      setError("Le mot de passe doit contenir au moins 8 caractères.")
      return
    }
    if (password !== confirmPassword) {
      setError("Les deux mots de passe ne sont pas identiques.")
      return
    }

    setError("")
    setIsLoading(true)
    try {
      const { error: failure } = await authClient.resetPassword({ newPassword: password, token })

      if (failure) {
        setError(authErrorMessage(failure))
        return
      }

      setIsDone(true)
      setTimeout(() => router.push("/admin/login"), 2000)
    } catch {
      setError(TRY_AGAIN)
    } finally {
      setIsLoading(false)
    }
  }

  if (isDone) {
    return (
      <Card className="border-white/10 bg-white/5">
        <CardContent className="pt-6">
          <div className="flex flex-col items-center gap-4 text-center">
            <CheckCircle className="h-12 w-12 text-green-500" />
            <div>
              <h2 className="text-lg font-semibold text-white">Mot de passe mis à jour</h2>
              <p className="text-muted-foreground mt-1 text-sm">
                La page de connexion va s&apos;ouvrir…
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="border-white/10 bg-white/5">
      <CardHeader>
        <CardTitle className="text-white">Nouveau mot de passe</CardTitle>
        <CardDescription className="text-muted-foreground">
          Choisissez un nouveau mot de passe pour votre compte.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="new-password" className="text-muted-foreground">
              Nouveau mot de passe
            </Label>
            <PasswordInput
              id="new-password"
              autoComplete="new-password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="placeholder:text-muted-foreground border-white/10 bg-white/5 text-white"
              placeholder="Au moins 8 caractères"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="confirm-password" className="text-muted-foreground">
              Confirmer le mot de passe
            </Label>
            <PasswordInput
              id="confirm-password"
              autoComplete="new-password"
              required
              minLength={8}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="placeholder:text-muted-foreground border-white/10 bg-white/5 text-white"
              placeholder="Confirmez votre mot de passe"
            />
          </div>

          <FormError message={error} />

          <Button type="submit" disabled={isLoading} size="lg" className="w-full">
            {isLoading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Mise à jour…
              </>
            ) : (
              <>
                <KeyRound className="mr-2 h-4 w-4" />
                Mettre à jour le mot de passe
              </>
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}
