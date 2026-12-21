import { TwoFactorVerifyForm } from "@/components/admin/two-factor-verify-form"
import { ADMIN_H1 } from "@/lib/ui/classes"

export const metadata = {
  title: "Connexion en deux étapes - Administration",
  robots: { index: false, follow: false },
}

const Verify2faPage = () => (
  <div className="bg-background flex min-h-dvh items-center justify-center px-4">
    <div className="w-full max-w-md space-y-6">
      <div className="text-center">
        <h1 className={ADMIN_H1}>Pierres en Lumières</h1>
        <p className="text-muted-foreground mt-1 text-sm">Connexion en deux étapes</p>
      </div>
      <TwoFactorVerifyForm />
    </div>
  </div>
)

export default Verify2faPage
