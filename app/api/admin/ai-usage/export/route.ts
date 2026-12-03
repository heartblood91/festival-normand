import { buildUsageCsv, reportSince } from "@/lib/ai/usage-report"
import { prisma } from "@/lib/prisma"
import { getAuthenticatedUser } from "@/lib/rbac"

/** CSV of the AI usage register over the report window, for admins only (providers, user ids). */
export const GET = async () => {
  // Middleware skips /api, so this check is the only guard on the register.
  const user = await getAuthenticatedUser()
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 })
  if (user.role !== "ADMIN") return Response.json({ error: "Forbidden" }, { status: 403 })

  const now = new Date()
  const rows = await prisma.aiUsage.findMany({
    where: { createdAt: { gte: reportSince(now) } },
    orderBy: { createdAt: "asc" },
    select: {
      createdAt: true,
      feature: true,
      provider: true,
      model: true,
      inputTokens: true,
      outputTokens: true,
      cachedTokens: true,
      exact: true,
      costUsd: true,
      durationMs: true,
      success: true,
      errorKind: true,
      eventId: true,
      runId: true,
      userId: true,
    },
  })
  return new Response(buildUsageCsv(rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="consommation-ia-${now.toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "no-store",
    },
  })
}
