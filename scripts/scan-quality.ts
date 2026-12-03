// Re-checks every event and stores the issues: the first backfill after the
// quality_issues migration, or a full refresh after changing a rule.
// Dismissals hold as long as the checked values did not change.
//
//   pnpm tsx scripts/scan-quality.ts            every event
//   pnpm tsx scripts/scan-quality.ts <id>...   these events only (e2e fixtures written in SQL)
import "dotenv/config"
import { prisma } from "@/lib/prisma"
import { QUALITY_RULES, isQualityRuleCode } from "@/lib/quality/rules"
import { refreshAllQuality, refreshEventQuality } from "@/lib/quality/store"

const main = async () => {
  const eventIds = process.argv.slice(2)
  if (eventIds.length) {
    for (const id of eventIds) await refreshEventQuality(id)
    console.log(`Re-checked ${eventIds.length} event(s)`)
    return
  }
  const startedAt = Date.now()
  const { events, issues, byCode } = await refreshAllQuality()
  const seconds = ((Date.now() - startedAt) / 1000).toFixed(1)
  console.log(`${issues} issues on ${events} events (${seconds} s)`)
  const rows = Object.entries(byCode).sort(([, a], [, b]) => b - a)
  for (const [code, count] of rows) {
    const rule = isQualityRuleCode(code) ? QUALITY_RULES[code] : null
    console.log(`${String(count).padStart(6)}  ${code.padEnd(31)} ${rule?.severity ?? ""}`)
  }
  const dismissed = await prisma.qualityIssue.count({ where: { dismissedAt: { not: null } } })
  console.log(`Dismissed and still valid: ${dismissed}`)
}

main()
  .catch((error) => {
    console.error(error)
    process.exitCode = 1
  })
  .finally(() => prisma.$disconnect())
