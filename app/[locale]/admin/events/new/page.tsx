import { redirect } from "next/navigation"
import { getAuthenticatedUser } from "@/lib/rbac"
import { departmentScope } from "@/lib/department-scope"
import { EventForm } from "@/components/admin/events/event-form"
import { getCurrentEdition } from "@/lib/queries/edition"
import { getThemeOptions } from "@/lib/actions/themes"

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
    <div className="mx-auto w-full max-w-4xl xl:max-w-7xl">
      <h1 className="mb-6 font-serif text-2xl font-bold text-amber-500">Nouvel événement</h1>
      <EventForm
        defaultDateStart={edition.dateStart}
        themes={themes}
        departmentScope={departmentScope(user) ?? []}
      />
    </div>
  )
}

export default NewEventRoute
