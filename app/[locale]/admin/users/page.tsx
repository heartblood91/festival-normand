import { redirect } from "next/navigation"
import { getAdminUsers } from "@/lib/actions/users"
import { isEmailEnabled } from "@/lib/email"
import { getAuthenticatedUser } from "@/lib/rbac"
import { AdminUsersPage } from "@/components/admin/users/admin-users-page"

export const metadata = {
  title: "Utilisateurs - Administration",
  robots: { index: false, follow: false },
}

const AdminUsersRoute = async ({ params }: { params: Promise<{ locale: string }> }) => {
  const currentUser = await getAuthenticatedUser()
  if (currentUser?.role !== "ADMIN") redirect(`/${(await params).locale}/admin`)
  const users = await getAdminUsers()

  return (
    <AdminUsersPage
      users={users}
      currentUserId={currentUser?.id || ""}
      emailEnabled={isEmailEnabled()}
    />
  )
}

export default AdminUsersRoute
