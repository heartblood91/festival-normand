import { headers } from "next/headers"
import { redirect, notFound } from "next/navigation"
import { auth } from "@/lib/auth"
import { getAdminPageById } from "@/lib/actions/pages"
import { PageForm } from "@/components/admin/pages/page-form"
import { ADMIN_H1 } from "@/lib/ui/classes"

export const metadata = {
  title: "Modifier la page - Administration",
  robots: { index: false, follow: false },
}

type Props = {
  params: Promise<{ id: string }>
}

const EditPageRoute = async ({ params }: Props) => {
  const session = await auth.api.getSession({
    headers: await headers(),
  })

  if (!session) {
    redirect("/admin/login")
  }

  const { id } = await params
  const page = await getAdminPageById(id)

  if (!page) {
    notFound()
  }

  return (
    <div className="w-full max-w-4xl">
      <h1 className={`${ADMIN_H1} mb-6`}>Modifier la page</h1>
      <PageForm page={page} />
    </div>
  )
}

export default EditPageRoute
