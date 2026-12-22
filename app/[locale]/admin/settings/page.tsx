import { headers } from "next/headers"
import { redirect } from "next/navigation"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { ChangePasswordForm } from "@/components/admin/settings/change-password-form"
import { TwoFactorSection } from "@/components/admin/settings/two-factor-section"
import { ADMIN_H1 } from "@/lib/ui/classes"

export const metadata = {
  title: "Paramètres - Administration",
  robots: { index: false, follow: false },
}

const SettingsPage = async () => {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session) redirect("/fr/admin/login")

  const fullUser = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { twoFactorEnabled: true },
  })

  return (
    <div className="w-full max-w-4xl space-y-8">
      <div>
        <h1 className={ADMIN_H1}>Paramètres du compte</h1>
        <p className="text-muted-foreground mt-2">
          {session.user.name}, {session.user.email}
        </p>
      </div>

      <section className="rounded-xl border border-white/10 bg-white/5 p-6 md:p-8">
        <h2 className="text-foreground font-display mb-1 text-xl font-medium">Mot de passe</h2>
        <p className="text-muted-foreground mb-6 text-sm">
          Le changer déconnecte vos autres appareils.
        </p>
        <ChangePasswordForm />
      </section>

      <section className="rounded-xl border border-white/10 bg-white/5 p-6 md:p-8">
        <h2 className="text-foreground font-display mb-1 text-xl font-medium">
          Connexion en deux étapes
        </h2>
        <p className="text-muted-foreground mb-6 text-sm">
          Protège votre compte même si quelqu&apos;un connaît votre mot de passe.
        </p>
        <TwoFactorSection initialEnabled={fullUser?.twoFactorEnabled ?? false} />
      </section>
    </div>
  )
}

export default SettingsPage
