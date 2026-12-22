import { redirect } from "next/navigation"
import { getAuthenticatedUser } from "@/lib/rbac"
import { departmentScope } from "@/lib/department-scope"
import { EventForm } from "@/components/admin/events/event-form"
import { getCurrentEdition } from "@/lib/queries/edition"
import { getThemeOptions } from "@/lib/actions/themes"
import { ADMIN_H1 } from "@/lib/ui/classes"

export const metadata = {
  title: "Nouvel événement - Administration",
  robots: { index: false, follow: false },
}

const NewEventRoute = async () => {
  const user = await getAuthenticatedUser()

  if (!user) {
    redirect("/admin/login")
  }
  const [edition, themes] = await Promise.all([getCurrentEdition(), getThemeOptions()])

  return (
    <div className="w-full max-w-4xl xl:max-w-7xl">
      <h1 className={`${ADMIN_H1} mb-6`}>Nouvel événement</h1>
      <EventForm
        defaultDateStart={edition.dateStart}
        themes={themes}
        departmentScope={departmentScope(user) ?? []}
      />
    </div>
  )
}

export default NewEventRoute
