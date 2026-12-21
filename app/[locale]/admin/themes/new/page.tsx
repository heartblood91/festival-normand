import { requireAdminPage, requireRole } from "@/lib/rbac"
import { ThemeForm } from "@/components/admin/themes/theme-form"
import { ADMIN_H1 } from "@/lib/ui/classes"

export const metadata = {
  title: "Nouvelle thématique - Administration",
  robots: { index: false, follow: false },
}

const NewThemeRoute = async () => {
  await requireAdminPage()
  await requireRole("EDITOR")

  return (
    <div className="w-full max-w-4xl">
      <h1 className={`${ADMIN_H1} mb-6`}>Nouvelle thématique</h1>
      <ThemeForm />
    </div>
  )
}

export default NewThemeRoute
