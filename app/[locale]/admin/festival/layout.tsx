import { getTranslations } from "next-intl/server"
import { requireAdminPage, requireRole } from "@/lib/rbac"
import { FestivalTabs } from "@/components/admin/festival/festival-tabs"
import { ADMIN_H1 } from "@/lib/ui/classes"

const FestivalSettingsLayout = async ({ children }: { children: React.ReactNode }) => {
  // A forged cookie gets the login page, not an error.
  await requireAdminPage()
  await requireRole("EDITOR")
  const t = await getTranslations("admin.festival")

  return (
    <div className="space-y-6">
      <h1 className={ADMIN_H1}>{t("title")}</h1>
      <FestivalTabs />
      {children}
    </div>
  )
}

export default FestivalSettingsLayout
