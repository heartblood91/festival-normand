import { getRegistrationLinks } from "@/lib/queries/registration-links"
import { adminRegistrationLinks } from "@/lib/festival/registration"
import { RegistrationLinksForm } from "@/components/admin/inscription/registration-links-form"
import { requireAdminPage } from "@/lib/rbac"

export const metadata = {
  title: "Liens d'inscription - Administration",
  robots: { index: false, follow: false },
}

const AdminRegistrationLinksRoute = async () => {
  await requireAdminPage()
  const links = adminRegistrationLinks(await getRegistrationLinks())

  return <RegistrationLinksForm links={links} />
}

export default AdminRegistrationLinksRoute
