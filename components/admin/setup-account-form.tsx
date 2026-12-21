"use client"

import { useState } from "react"
import { usePathname, useRouter } from "next/navigation"
import { toast } from "sonner"
import { setupAccount } from "@/lib/actions/users"
import { TRY_AGAIN } from "@/lib/auth-error-message"
import { Link } from "@/lib/i18n/routing"
import { FormError } from "@/components/admin/shared/form-error"
import { Button } from "@/components/ui/button"
import { PasswordInput } from "@/components/ui/password-input"
import { ADMIN_H1 } from "@/lib/ui/classes"

type SetupAccountFormProps = {
  token?: string
  email?: string
}

export const SetupAccountForm = ({ token, email }: SetupAccountFormProps) => {
  const router = useRouter()
  const pathname = usePathname()
  const locale = pathname?.split("/")[1] === "en" ? "en" : "fr"
  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState("")

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!token || !email) return

    if (!password || !confirmPassword) {
      setError("Saisissez votre mot de passe deux fois.")
      return
    }

    if (password.length < 8) {
      setError("Le mot de passe doit contenir au moins 8 caractères.")
      return
    }

    if (password !== confirmPassword) {
      setError("Les deux mots de passe ne sont pas identiques.")
      return
    }

    setError("")
    setIsSubmitting(true)

    try {
      const result = await setupAccount({ token, email, password })

      if (!result.success) {
        setError(result.message)
        return
      }

      toast.success("Votre compte est prêt : connectez-vous.")
      setTimeout(() => {
        router.push(`/${locale}/admin/login`)
      }, 1500)
    } catch {
      setError(TRY_AGAIN)
    } finally {
      setIsSubmitting(false)
    }
  }

  if (!token || !email) {
    return (
      <div className="w-full max-w-md rounded-xl border border-white/10 bg-white/5 p-8">
        <h1 className={`${ADMIN_H1} mb-4`}>Lien invalide</h1>
        <p className="text-muted-foreground mb-6">
          Ce lien d&apos;invitation est incomplet ou n&apos;est plus valable. Demandez une nouvelle
          invitation à un administrateur. Si votre compte existe déjà, connectez-vous.
        </p>
        <Button asChild variant="outline" size="lg" className="w-full">
          <Link href="/admin/login">Aller à la connexion</Link>
        </Button>
      </div>
    )
  }

  return (
    <div className="w-full max-w-md rounded-xl border border-white/10 bg-white/5 p-8">
      <div className="mb-8">
        <h1 className={`${ADMIN_H1} mb-2`}>Configurer votre compte</h1>
        <p className="text-muted-foreground text-sm">
          Créez un mot de passe pour accéder à l&apos;administration.
        </p>
        <p className="text-muted-foreground mt-1 text-sm">{email}</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-2">
          <label htmlFor="password" className="text-foreground block text-sm font-medium">
            Mot de passe
          </label>
          <PasswordInput
            id="password"
            autoComplete="new-password"
            placeholder="Au moins 8 caractères"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={isSubmitting}
            className="placeholder:text-muted-foreground border-white/10 bg-white/5 text-white"
            required
            minLength={8}
          />
        </div>

        <div className="space-y-2">
          <label htmlFor="confirmPassword" className="text-foreground block text-sm font-medium">
            Confirmer le mot de passe
          </label>
          <PasswordInput
            id="confirmPassword"
            autoComplete="new-password"
            placeholder="Confirmez votre mot de passe"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            disabled={isSubmitting}
            className="placeholder:text-muted-foreground border-white/10 bg-white/5 text-white"
            required
            minLength={8}
          />
        </div>

        <FormError message={error} />

        <Button type="submit" disabled={isSubmitting} size="lg" className="w-full">
          {isSubmitting ? "Création…" : "Créer mon compte"}
        </Button>
      </form>
    </div>
  )
}
