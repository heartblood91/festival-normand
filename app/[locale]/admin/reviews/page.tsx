import type { ReviewDecider } from "@prisma/client"
import { getAdminReviews, type ReviewFilters } from "@/lib/actions/reviews"
import { requireAdminPage, requireRole } from "@/lib/rbac"
import { departmentScope } from "@/lib/department-scope"
import { DEPARTMENTS } from "@/lib/festival/departments"
import { AdminReviewsPage, type ReviewQuery } from "@/components/admin/reviews/admin-reviews-page"

export const metadata = {
  title: "Avis visiteurs - Administration",
  robots: { index: false, follow: false },
}

type Props = {
  searchParams: Promise<Record<string, string | undefined>>
}

// URL values are French slugs; older English ones still work.
const STATUS_PARAMS: Record<string, ReviewFilters["status"]> = {
  "a-valider": "PENDING",
  pending: "PENDING",
  publies: "APPROVED",
  approved: "APPROVED",
  refuses: "REJECTED",
  rejected: "REJECTED",
  tous: "ALL",
}

const DECIDER_PARAMS: Record<string, ReviewDecider> = { ia: "AI", equipe: "EDITOR" }

const DAY = /^\d{4}-\d{2}-\d{2}$/

const AdminReviewsRoute = async ({ searchParams }: Props) => {
  const params = await searchParams
  await requireAdminPage()
  const user = await requireRole("EDITOR")
  const scope = departmentScope(user)
  const departments = DEPARTMENTS.filter((dept) => !scope || scope.includes(dept.enum))
  const department = departments.find((dept) => dept.code === params.departement)

  const status = STATUS_PARAMS[params.statut ?? ""] ?? "PENDING"
  const decidedBy = DECIDER_PARAMS[params.decision ?? ""]
  const query: ReviewQuery = {
    statut: status === "PENDING" ? undefined : params.statut,
    decision: decidedBy ? params.decision : undefined,
    q: params.q?.trim().slice(0, 100) || undefined,
    evenement: params.evenement || undefined,
    departement: department?.code,
    du: params.du && DAY.test(params.du) ? params.du : undefined,
    au: params.au && DAY.test(params.au) ? params.au : undefined,
  }
  const data = await getAdminReviews({
    status,
    decidedBy,
    q: query.q,
    eventId: query.evenement,
    department: department?.enum,
    from: query.du,
    to: query.au,
    page: Number.parseInt(params.page ?? "1", 10) || 1,
  })

  return (
    <AdminReviewsPage
      status={status}
      query={query}
      departments={departments.map((dept) => ({ code: dept.code, name: dept.nameFr }))}
      isAdmin={user.role === "ADMIN"}
      {...data}
    />
  )
}

export default AdminReviewsRoute
