"use client"

import { useState } from "react"
import { useSearchParams } from "next/navigation"
import { authClient } from "@/lib/auth-client"
import { authErrorMessage } from "@/lib/auth-error-message"
import { Link } from "@/lib/i18n/routing"
import { FormError } from "@/components/admin/shared/form-error"
import { ADMIN_LINK_QUIET } from "@/lib/ui/classes"
import { safeCallbackUrl } from "@/lib/utils/safe-callback"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

export const TwoFactorVerifyForm = () => {
  const [mode, setMode] = useState<"totp" | "backup">("totp")
  const [code, setCode] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const searchParams = useSearchParams()
  const callbackUrl = safeCallbackUrl(searchParams.get("callbackUrl"))

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError("")
    const { error: failure } =
      mode === "totp"
        ? await authClient.twoFactor.verifyTotp({ code })
        : await authClient.twoFactor.verifyBackupCode({ code })
    setLoading(false)
    if (failure) {
      setError(authErrorMessage(failure))
      return
    }
    window.location.href = callbackUrl
  }

  return (
    <Card className="border-white/10 bg-white/5">
      <CardHeader>
        <CardTitle className="text-white">
          {mode === "totp" ? "Code à 6 chiffres" : "Code de secours"}
        </CardTitle>
        <CardDescription className="text-muted-foreground">
          {mode === "totp"
            ? "Ouvrez votre application d'authentification et saisissez le code."
            : "Utilisez l'un des codes de secours sauvegardés lors de l'activation."}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="code" className="text-muted-foreground">
              {mode === "totp" ? "Code" : "Code de secours"}
            </Label>
            <Input
              id="code"
              type="text"
              inputMode={mode === "totp" ? "numeric" : "text"}
              maxLength={mode === "totp" ? 6 : 64}
              required
              autoFocus
              autoComplete="one-time-code"
              value={code}
              onChange={(e) =>
                setCode(mode === "totp" ? e.target.value.replace(/\D/g, "") : e.target.value.trim())
              }
              className="border-white/10 bg-white/5 text-white"
            />
          </div>
          <FormError message={error} />
          <Button type="submit" disabled={loading || !code} size="lg" className="w-full">
            {loading ? "Vérification…" : "Valider"}
          </Button>
        </form>
        <div className="mt-4 text-center">
          <button
            type="button"
            onClick={() => {
              setMode(mode === "totp" ? "backup" : "totp")
              setCode("")
              setError("")
            }}
            className={ADMIN_LINK_QUIET}
          >
            {mode === "totp" ? "Utiliser un code de secours" : "Revenir au code de l'application"}
          </button>
        </div>
        <div className="text-center">
          <Link href="/admin/login" className={ADMIN_LINK_QUIET}>
            Retour à la connexion
          </Link>
        </div>
      </CardContent>
    </Card>
  )
}
