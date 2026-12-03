// Regenerates lib/quality/normandy-communes.json, the official town names the
// quality checks compare events against (geo.api.gouv.fr, INSEE reference).
// Delegated and associated communes are kept: events often use the old name.
//
//   pnpm tsx scripts/fetch-normandy-communes.ts
import { writeFile } from "node:fs/promises"
import path from "node:path"

const DEPARTMENT_CODES = ["14", "27", "50", "61", "76"]
const API = "https://geo.api.gouv.fr"
const OUTPUT = path.join(process.cwd(), "lib/quality/normandy-communes.json")

type Point = { coordinates: [number, number] }
type Commune = { nom: string; code: string; codesPostaux: string[]; centre?: Point }
type FormerCommune = { nom: string; code: string; chefLieu: string; centre?: Point }

/** [name, department code, postal codes, latitude, longitude, delegated?] */
export type CommuneRow = [string, string, string[], number, number, 0 | 1]

const fetchJson = async <T>(url: string): Promise<T> => {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`)
  return (await response.json()) as T
}

const round = (value: number) => Math.round(value * 10_000) / 10_000

const main = async () => {
  const rows: CommuneRow[] = []
  for (const code of DEPARTMENT_CODES) {
    const communes = await fetchJson<Commune[]>(
      `${API}/departements/${code}/communes?fields=nom,codesPostaux,centre`
    )
    const former = await fetchJson<FormerCommune[]>(
      `${API}/communes_associees_deleguees?codeDepartement=${code}&fields=nom,code,chefLieu,centre`
    )
    const byCode = new Map(communes.map((commune) => [commune.code, commune]))
    for (const commune of communes) {
      if (!commune.centre) continue
      const [lng, lat] = commune.centre.coordinates
      rows.push([commune.nom, code, commune.codesPostaux, round(lat), round(lng), 0])
    }
    for (const commune of former) {
      const parent = byCode.get(commune.chefLieu)
      const centre = commune.centre ?? parent?.centre
      if (!centre) continue
      const [lng, lat] = centre.coordinates
      rows.push([commune.nom, code, parent?.codesPostaux ?? [], round(lat), round(lng), 1])
    }
  }
  rows.sort((a, b) => a[0].localeCompare(b[0], "fr") || a[1].localeCompare(b[1]))
  await writeFile(OUTPUT, `${JSON.stringify(rows)}\n`)
  process.stdout.write(`${rows.length} communes written to ${OUTPUT}\n`)
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`)
  process.exitCode = 1
})
