import type { Metadata } from "next"
import { ForgotPasswordForm } from "@/components/admin/forgot-password-form"
import { isEmailEnabled } from "@/lib/email"
import { ADMIN_H1 } from "@/lib/ui/classes"

export const metadata: Metadata = {
  title: "Mot de passe oublié — Pierres en Lumières",
  robots: { index: false, follow: false },
}

const ForgotPasswordPage = () => {
  return (
    <div className="flex flex-1 items-center justify-center p-4">
      <div className="w-full max-w-md space-y-8">
        <div className="text-center">
          <h1 className={ADMIN_H1}>Pierres en Lumières</h1>
          <p className="text-muted-foreground mt-2 text-sm">Réinitialisation du mot de passe</p>
        </div>
        <ForgotPasswordForm emailEnabled={isEmailEnabled()} />
      </div>
    </div>
  )
}

export default ForgotPasswordPage
