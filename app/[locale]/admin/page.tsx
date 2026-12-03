import { cookies } from "next/headers"
import { AlertTriangle, RefreshCw } from "lucide-react"
import { requireAdminPage, requireRole } from "@/lib/rbac"
import { departmentScope, isNationalUser } from "@/lib/department-scope"
import { DEPARTMENTS } from "@/lib/festival/departments"
import { Link } from "@/lib/i18n/routing"
import { getSyncLine, getTodoCounts, getTodoItems } from "@/lib/admin/todo"
import { syncView, toTodoView } from "@/lib/admin/todo-view"
import { TODO_DEPARTMENT_COOKIE } from "@/lib/admin/todo-filter"
import { isAiConfigured } from "@/lib/ai/client"
import { TodoBoard } from "@/components/admin/todo/todo-board"
import { DepartmentChips } from "@/components/admin/todo/department-chips"
import { TextCorrectionCard } from "@/components/admin/text-correction-card"
import { cn } from "@/lib/utils"

export const metadata = {
  title: "À traiter - Administration",
  robots: { index: false, follow: false },
}

type Props = {
  searchParams: Promise<Record<string, string | undefined>>
}

const AdminTodoRoute = async ({ searchParams }: Props) => {
  const params = await searchParams
  await requireAdminPage()
  const user = await requireRole("EDITOR")
  const scope = departmentScope(user)
  const allowed = DEPARTMENTS.filter((dept) => !scope || scope.includes(dept.enum))
  // The URL wins; without it, the last choice kept in a cookie.
  const requested = params.departement ?? (await cookies()).get(TODO_DEPARTMENT_COOKIE)?.value
  const department = allowed.length > 1 ? allowed.find((dept) => dept.code === requested) : undefined

  const [counts, items, sync] = await Promise.all([
    getTodoCounts(user, department?.enum),
    getTodoItems(user, department?.enum),
    getSyncLine(),
  ])
  const view = toTodoView(counts, items)
  const line = syncView(sync)
  const showProofreading = isNationalUser(user) && !department

  return (
    <div className="mx-auto grid w-full max-w-6xl gap-6">
      <div className="space-y-3">
        <h1 className="font-serif text-2xl font-bold text-amber-500">À traiter</h1>
        <p
          className={cn(
            "flex items-start gap-2 text-sm",
            line.tone === "alert" ? "text-amber-300" : "text-muted-foreground"
          )}
          data-testid="todo-sync"
        >
          {line.tone === "alert" ? (
            <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          ) : (
            <RefreshCw className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          )}
          <span>
            {line.text}{" "}
            <Link
              href="/admin/stats#synchro"
              className="text-amber-300 underline underline-offset-4 focus-visible:ring-2 focus-visible:ring-amber-500/60 focus-visible:outline-none"
            >
              Détails
            </Link>
          </span>
        </p>
        {allowed.length > 1 ? (
          <DepartmentChips
            departments={allowed.map((dept) => ({ code: dept.code, name: dept.nameFr }))}
            selected={department?.code ?? null}
          />
        ) : null}
      </div>

      <TodoBoard
        // A new department mounts a fresh board, so hidden items never leak across filters.
        key={department?.code ?? "tous"}
        view={view}
        qualityQuery={department ? `&departement=${department.code}` : ""}
        eventsQuery={department ? `&department=${department.enum}` : ""}
      />

      {showProofreading ? (
        <TextCorrectionCard pending={counts.textCorrections} aiConfigured={isAiConfigured()} />
      ) : null}
    </div>
  )
}

export default AdminTodoRoute
