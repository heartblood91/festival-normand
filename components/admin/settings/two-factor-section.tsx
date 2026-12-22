"use client"

import { useEffect, useState } from "react"
import QRCode from "qrcode"
import { toast } from "sonner"
import { CheckCircle } from "lucide-react"
import { authClient } from "@/lib/auth-client"
import { authErrorMessage } from "@/lib/auth-error-message"
import { FormError } from "@/components/admin/shared/form-error"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { PasswordInput } from "@/components/ui/password-input"

type Props = { initialEnabled: boolean }

type EnrolState =
  | { step: "idle" }
  | { step: "password"; password: string }
  | { step: "verify"; totpURI: string; backupCodes: string[]; qrDataUrl: string; code: string }

export const TwoFactorSection = ({ initialEnabled }: Props) => {
  const [enabled, setEnabled] = useState(initialEnabled)
  const [state, setState] = useState<EnrolState>({ step: "idle" })
  const [loading, setLoading] = useState(false)
  const [disablePassword, setDisablePassword] = useState("")
  const [error, setError] = useState("")

  const goTo = (next: EnrolState) => {
    setError("")
    setState(next)
  }

  const totpURI = state.step === "verify" ? state.totpURI : null
  useEffect(() => {
    if (!totpURI) return
    QRCode.toDataURL(totpURI, { width: 220 }).then((qrDataUrl) => {
      setState((s) => (s.step === "verify" && !s.qrDataUrl ? { ...s, qrDataUrl } : s))
    })
  }, [totpURI])

  const handleEnable = async (e: React.FormEvent) => {
    e.preventDefault()
    if (state.step !== "password") return
    setError("")
    setLoading(true)
    const { data, error: failure } = await authClient.twoFactor.enable({ password: state.password })
    setLoading(false)
    if (failure || !data || data.method !== "totp") {
      setError(authErrorMessage(failure))
      return
    }
    setState({
      step: "verify",
      totpURI: data.totpURI,
      backupCodes: data.backupCodes,
      qrDataUrl: "",
      code: "",
    })
  }

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault()
    if (state.step !== "verify") return
    setError("")
    setLoading(true)
    const { error: failure } = await authClient.twoFactor.verifyTotp({ code: state.code })
    setLoading(false)
    if (failure) {
      setError(authErrorMessage(failure))
      return
    }
    toast.success("Connexion en deux étapes activée")
    setEnabled(true)
    setState({ step: "idle" })
  }

  const handleDisable = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    setLoading(true)
    const { error: failure } = await authClient.twoFactor.disable({ password: disablePassword })
    setLoading(false)
    if (failure) {
      setError(authErrorMessage(failure))
      return
    }
    toast.success("Connexion en deux étapes désactivée")
    setEnabled(false)
    setDisablePassword("")
  }

  if (enabled) {
    return (
      <form onSubmit={handleDisable} className="max-w-md space-y-4">
        <p className="text-foreground flex items-center gap-2 text-sm">
          <CheckCircle className="size-4 text-emerald-400" aria-hidden="true" />
          La connexion en deux étapes est activée.
        </p>
        <div className="space-y-2">
          <Label htmlFor="disable-password">Mot de passe</Label>
          <PasswordInput
            id="disable-password"
            required
            autoComplete="current-password"
            value={disablePassword}
            onChange={(e) => setDisablePassword(e.target.value)}
          />
        </div>
        <FormError message={error} />
        <Button type="submit" variant="destructive" size="lg" disabled={loading}>
          {loading ? "Désactivation…" : "Désactiver la connexion en deux étapes"}
        </Button>
      </form>
    )
  }

  if (state.step === "idle") {
    return (
      <div className="space-y-4">
        <p className="text-muted-foreground text-sm">
          À chaque connexion, vous saisissez en plus un code affiché par une application de votre
          téléphone (Google Authenticator, 1Password, Authy…).
        </p>
        <Button size="lg" onClick={() => goTo({ step: "password", password: "" })}>
          Activer la connexion en deux étapes
        </Button>
      </div>
    )
  }

  if (state.step === "password") {
    return (
      <form onSubmit={handleEnable} className="max-w-md space-y-4">
        <div className="space-y-2">
          <Label htmlFor="enable-password">Mot de passe actuel</Label>
          <PasswordInput
            id="enable-password"
            required
            autoComplete="current-password"
            value={state.password}
            onChange={(e) => setState({ step: "password", password: e.target.value })}
          />
        </div>
        <FormError message={error} />
        <div className="flex gap-2">
          <Button type="submit" size="lg" disabled={loading}>
            {loading ? "Vérification…" : "Continuer"}
          </Button>
          <Button type="button" variant="outline" size="lg" onClick={() => goTo({ step: "idle" })}>
            Annuler
          </Button>
        </div>
      </form>
    )
  }

  const secret = (() => {
    try {
      return new URL(state.totpURI).searchParams.get("secret") ?? ""
    } catch {
      return ""
    }
  })()

  const copySecret = async () => {
    try {
      await navigator.clipboard.writeText(secret)
      toast.success("Clé copiée dans le presse-papier")
    } catch {
      toast.error("Impossible de copier la clé")
    }
  }

  return (
    <form onSubmit={handleVerify} className="max-w-md space-y-4">
      <div className="space-y-3">
        <p className="text-sm">
          Scannez ce QR code avec votre application, ou saisissez-y la clé :
        </p>
        {state.qrDataUrl ? (
          // Data URL QR code — next/image is overkill for a dynamic base64 string
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={state.qrDataUrl}
            alt="QR code pour l'application d'authentification"
            width={220}
            height={220}
            className="rounded-lg bg-white p-2"
          />
        ) : (
          <div className="size-[220px] animate-pulse rounded-lg bg-white/10" />
        )}
        <div className="space-y-1">
          <p className="text-foreground text-sm font-medium">Clé de configuration</p>
          <div className="flex items-center gap-2">
            <code className="flex-1 rounded-lg border border-white/10 bg-black/30 p-2 font-mono text-xs break-all select-all">
              {secret}
            </code>
            <Button type="button" variant="outline" size="sm" onClick={copySecret}>
              Copier
            </Button>
          </div>
        </div>
      </div>

      <div className="space-y-2">
        <p className="text-sm font-medium">Codes de secours</p>
        <p className="text-muted-foreground text-xs">
          Notez-les dans un endroit sûr : chacun permet une connexion si vous perdez votre
          téléphone.
        </p>
        <pre className="rounded-lg border border-white/10 bg-black/30 p-3 font-mono text-xs">
          {state.backupCodes.join("\n")}
        </pre>
      </div>

      <div className="space-y-2">
        <Label htmlFor="totp-code">Code à 6 chiffres</Label>
        <Input
          id="totp-code"
          type="text"
          inputMode="numeric"
          pattern="[0-9]{6}"
          maxLength={6}
          required
          autoComplete="one-time-code"
          value={state.code}
          onChange={(e) => setState({ ...state, code: e.target.value.replace(/\D/g, "") })}
        />
      </div>

      <FormError message={error} />

      <div className="flex gap-2">
        <Button type="submit" size="lg" disabled={loading || state.code.length !== 6}>
          {loading ? "Vérification…" : "Activer"}
        </Button>
        <Button type="button" variant="outline" size="lg" onClick={() => goTo({ step: "idle" })}>
          Annuler
        </Button>
      </div>
    </form>
  )
}
