import { headers } from "next/headers"
import { redirect } from "next/navigation"
import { auth } from "@/lib/auth"
import { PartnerForm } from "@/components/admin/partners/partner-form"
import { ADMIN_H1 } from "@/lib/ui/classes"

export const metadata = {
  title: "Nouveau partenaire - Administration",
  robots: { index: false, follow: false },
}

const NewPartnerRoute = async () => {
  const session = await auth.api.getSession({
    headers: await headers(),
  })

  if (!session) {
    redirect("/admin/login")
  }

  return (
    <div className="w-full max-w-4xl">
      <h1 className={`${ADMIN_H1} mb-6`}>Nouveau partenaire</h1>
      <PartnerForm />
    </div>
  )
}

export default NewPartnerRoute
