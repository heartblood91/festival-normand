import { notFound } from "next/navigation"
import { getAdminSurveyById } from "@/lib/actions/surveys"
import { SurveyForm } from "@/components/admin/surveys/survey-form"
import { ADMIN_H1 } from "@/lib/ui/classes"

export const metadata = {
  title: "Modifier le questionnaire - Administration",
  robots: { index: false, follow: false },
}

type Props = {
  params: Promise<{ id: string }>
}

const EditSurveyRoute = async ({ params }: Props) => {
  const { id } = await params
  const survey = await getAdminSurveyById(id)

  if (!survey) {
    notFound()
  }

  return (
    <div className="w-full max-w-4xl">
      <h1 className={`${ADMIN_H1} mb-6`}>Modifier le questionnaire</h1>
      <SurveyForm survey={survey} />
    </div>
  )
}

export default EditSurveyRoute
