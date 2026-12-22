import { headers } from "next/headers"
import { redirect } from "next/navigation"
import { auth } from "@/lib/auth"
import { PageForm } from "@/components/admin/pages/page-form"
import { ADMIN_H1 } from "@/lib/ui/classes"

export const metadata = {
  title: "Nouvelle page - Administration",
  robots: { index: false, follow: false },
}

const NewPageRoute = async () => {
  const session = await auth.api.getSession({
    headers: await headers(),
  })

  if (!session) {
    redirect("/admin/login")
  }

  return (
    <div className="w-full max-w-4xl">
      <h1 className={`${ADMIN_H1} mb-6`}>Nouvelle page</h1>
      <PageForm />
    </div>
  )
}

export default NewPageRoute
