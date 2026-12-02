import { getDepartmentSettings } from "@/lib/queries/department-settings"
import { getEditionSettings } from "@/lib/queries/edition"
import { getAuthenticatedUser } from "@/lib/rbac"
import { canEditDepartment } from "@/lib/department-scope"
import { DEFAULT_EDITION_SETTINGS, buildEdition } from "@/lib/festival/edition"
import { EditionDatesForm } from "@/components/admin/edition/edition-dates-form"
import { DepartmentEmbargoForm } from "@/components/admin/edition/department-embargo-form"

export const metadata = {
  title: "Paramètres du festival - Administration",
  robots: { index: false, follow: false },
}

const FestivalEditionRoute = async () => {
  const [user, settings, edition] = await Promise.all([
    getAuthenticatedUser(),
    getDepartmentSettings(),
    getEditionSettings(),
  ])
  // A local editor sets the embargo of their departments only (the action enforces it too).
  const ownSettings = user
    ? settings.filter(({ department }) => canEditDepartment(user, department))
    : []

  return (
    <div className="space-y-6">
      <EditionDatesForm
        settings={edition}
        defaultBilanFrom={buildEdition({ ...edition, bilanFrom: null }).bilanFrom}
        isDefault={edition === DEFAULT_EDITION_SETTINGS}
      />
      <DepartmentEmbargoForm settings={ownSettings} />
    </div>
  )
}

export default FestivalEditionRoute
