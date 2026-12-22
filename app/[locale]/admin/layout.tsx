import { getAuthenticatedUser } from "@/lib/rbac"
import { getTodoCounts } from "@/lib/admin/todo"
import { AdminShell } from "@/components/admin/layout/admin-shell"

const AdminLayout = async ({ children }: { children: React.ReactNode }) => {
  const user = await getAuthenticatedUser()

  // No session → minimal wrapper (login page, or middleware will redirect)
  if (!user) {
    return (
      <main data-admin className="bg-background flex min-h-dvh flex-col">
        {children}
      </main>
    )
  }

  const counts = await getTodoCounts(user)

  return (
    <AdminShell
      user={{ name: user.name ?? "", email: user.email, role: user.role }}
      counts={{ todo: counts.total, reviews: counts.reviews }}
    >
      {children}
    </AdminShell>
  )
}

export default AdminLayout
