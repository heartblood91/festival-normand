import { getRegistrationLinks } from "@/lib/queries/registration-links"
import { getEditionSettings } from "@/lib/queries/edition"
import { getAuthenticatedUser } from "@/lib/rbac"
import { departmentScope } from "@/lib/department-scope"
import { adminRegistrationLinks } from "@/lib/festival/registration"
import { RegistrationLinksForm } from "@/components/admin/inscription/registration-links-form"

export const metadata = {
  title: "Liens d'inscription - Administration",
  robots: { index: false, follow: false },
}

const FestivalRegistrationsRoute = async () => {
  const [user, { year }] = await Promise.all([getAuthenticatedUser(), getEditionSettings()])
  if (!user) return null
  const scope = departmentScope(user)
  // One input per department of the current edition, saved or not yet.
  const links = adminRegistrationLinks(await getRegistrationLinks(year), scope)

  return <RegistrationLinksForm links={links} year={year} local={scope !== null} />
}

export default FestivalRegistrationsRoute
