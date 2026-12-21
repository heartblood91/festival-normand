import { notFound } from "next/navigation"
import { getAdminThemeById } from "@/lib/actions/themes"
import { ThemeForm } from "@/components/admin/themes/theme-form"
import { ADMIN_H1 } from "@/lib/ui/classes"

export const metadata = {
  title: "Modifier la thématique - Administration",
  robots: { index: false, follow: false },
}

type Props = {
  params: Promise<{ id: string }>
}

const EditThemeRoute = async ({ params }: Props) => {
  const { id } = await params
  const theme = await getAdminThemeById(id)

  if (!theme) {
    notFound()
  }

  return (
    <div className="w-full max-w-4xl">
      <h1 className={`${ADMIN_H1} mb-6`}>Modifier la thématique</h1>
      <ThemeForm theme={theme} />
    </div>
  )
}

export default EditThemeRoute
