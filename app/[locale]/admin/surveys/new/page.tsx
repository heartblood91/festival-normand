import { requireAdminPage, requireRole } from "@/lib/rbac"
import { SurveyForm } from "@/components/admin/surveys/survey-form"
import { ADMIN_H1 } from "@/lib/ui/classes"

export const metadata = {
  title: "Nouveau questionnaire - Administration",
  robots: { index: false, follow: false },
}

const NewSurveyRoute = async () => {
  await requireAdminPage()
  await requireRole("EDITOR")

  return (
    <div className="w-full max-w-4xl">
      <h1 className={`${ADMIN_H1} mb-6`}>Nouveau questionnaire</h1>
      <SurveyForm />
    </div>
  )
}

export default NewSurveyRoute
