import { headers } from "next/headers"
import { redirect } from "next/navigation"
import { auth } from "@/lib/auth"
import { NewsForm } from "@/components/admin/news/news-form"
import { ADMIN_H1 } from "@/lib/ui/classes"

export const metadata = {
  title: "Nouvel article - Administration",
  robots: { index: false, follow: false },
}

const NewNewsRoute = async () => {
  const session = await auth.api.getSession({
    headers: await headers(),
  })

  if (!session) {
    redirect("/admin/login")
  }

  return (
    <div className="w-full max-w-4xl">
      <h1 className={`${ADMIN_H1} mb-6`}>Nouvel article</h1>
      <NewsForm />
    </div>
  )
}

export default NewNewsRoute
