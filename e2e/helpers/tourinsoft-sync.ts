// Runs one Tourinsoft sync on DATABASE_URL with the offers of a JSON file
// instead of the real feed, then describes the images of those offers' events,
// as a real sync ends (scripts/sync-tourinsoft.ts) but without the rest of the base.
//
//   pnpm -s tsx e2e/helpers/tourinsoft-sync.ts <offers.json>
//
// Prints {runId, stats} as JSON. Photo URLs must be reachable from this process.
import "dotenv/config"
import { readFileSync } from "node:fs"
import { fillEventAlts } from "@/lib/images/auto-alt"
import { prisma } from "@/lib/prisma"
import { runTourinsoftSync } from "@/lib/tourinsoft/sync"
import type { TourinsoftOffer } from "@/lib/tourinsoft/types"

const main = async () => {
  const offers = JSON.parse(readFileSync(process.argv[2], "utf8")) as TourinsoftOffer[]
  const result = await runTourinsoftSync({ trigger: "cli", fetchOffers: async () => offers })
  if (result.status === "skipped") throw new Error("Another Tourinsoft sync is running")
  const events = await prisma.event.findMany({
    where: { tourinsoftId: { in: offers.map((offer) => String(offer.SyndicObjectID)) } },
    select: { id: true },
  })
  for (const { id } of events) await fillEventAlts(id)
  process.stdout.write(`${JSON.stringify({ runId: result.runId, stats: result.stats })}\n`)
  if (result.status === "FAILED") process.exitCode = 1
}

main()
  .catch((error) => {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`)
    process.exitCode = 1
  })
  .finally(() => prisma.$disconnect())
