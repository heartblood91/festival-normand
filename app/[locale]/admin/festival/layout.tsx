import { getTranslations } from "next-intl/server"
import { requireAdminPage, requireRole } from "@/lib/rbac"
import { FestivalTabs } from "@/components/admin/festival/festival-tabs"

const FestivalSettingsLayout = async ({ children }: { children: React.ReactNode }) => {
  // A forged cookie gets the login page, not an error.
  await requireAdminPage()
  await requireRole("EDITOR")
  const t = await getTranslations("admin.festival")

  return (
    <div className="space-y-6">
      <h1 className="font-serif text-2xl font-bold text-amber-500">{t("title")}</h1>
      <FestivalTabs />
      {children}
    </div>
  )
}

export default FestivalSettingsLayout
