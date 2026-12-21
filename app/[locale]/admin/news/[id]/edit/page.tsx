import { headers } from "next/headers"
import { redirect, notFound } from "next/navigation"
import { auth } from "@/lib/auth"
import { getAdminNewsById } from "@/lib/actions/news"
import { NewsForm } from "@/components/admin/news/news-form"
import { ADMIN_H1 } from "@/lib/ui/classes"

export const metadata = {
  title: "Modifier l'article - Administration",
  robots: { index: false, follow: false },
}

type Props = {
  params: Promise<{ id: string }>
}

const EditNewsRoute = async ({ params }: Props) => {
  const session = await auth.api.getSession({
    headers: await headers(),
  })

  if (!session) {
    redirect("/admin/login")
  }

  const { id } = await params
  const article = await getAdminNewsById(id)

  if (!article) {
    notFound()
  }

  return (
    <div className="w-full max-w-4xl">
      <h1 className={`${ADMIN_H1} mb-6`}>Modifier l&apos;article</h1>
      <NewsForm article={article} />
    </div>
  )
}

export default EditNewsRoute
