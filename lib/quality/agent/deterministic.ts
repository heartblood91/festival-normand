import { departmentByEnum } from "@/lib/festival/departments"
import { communesOfPostalCode, findCommune, nearestCommune } from "@/lib/quality/communes"
import { COMMUNES_SOURCE, type ProposalField } from "@/lib/quality/agent/targets"
import type { QualityEventInput } from "@/lib/quality/types"

// A pin this close to a commune's centre is inside it for a rural festival venue.
const MAX_PIN_DISTANCE_KM = 3

/** A proposal before it is stored: the resolvers (lists or AI) return these. */
export type DraftProposal = {
  field: ProposalField
  value: string
  valueEn?: string
  source: string
  sourceQuote?: string
  confidence: number
  rationale: string
}

const hasPin = (
  event: QualityEventInput
): event is QualityEventInput & {
  latitude: number
  longitude: number
} =>
  event.latitude !== null &&
  event.longitude !== null &&
  !(event.latitude === 0 && event.longitude === 0)

const departmentCodeOf = (event: QualityEventInput) => departmentByEnum(event.department)?.code

const onlyCommuneOf = (postalCode: string, departmentCode?: string) => {
  if (!/^\d{5}$/.test(postalCode)) return null
  const communes = communesOfPostalCode(postalCode).filter(
    (commune) => !departmentCode || commune.departmentCode === departmentCode
  )
  return communes.length === 1 ? communes[0] : null
}

const pinCommune = (event: QualityEventInput) => {
  if (!hasPin(event)) return null
  const nearest = nearestCommune(event, departmentCodeOf(event))
  return nearest && nearest.distanceKm <= MAX_PIN_DISTANCE_KM ? nearest : null
}

const kmText = (distanceKm: number) => `${distanceKm.toFixed(1).replace(".", ",")} km`

/** Missing town: the only commune of the postal code, else the commune under the map pin. */
const cityFromLists = (event: QualityEventInput): DraftProposal[] => {
  const postalCode = event.postalCode.trim()
  const byPostalCode = onlyCommuneOf(postalCode, departmentCodeOf(event))
  if (byPostalCode) {
    return [
      {
        field: "city",
        value: byPostalCode.name,
        source: COMMUNES_SOURCE,
        sourceQuote: `${postalCode} : ${byPostalCode.name}`,
        confidence: 0.9,
        rationale: `Le code postal ${postalCode} ne dessert que ${byPostalCode.name}.`,
      },
    ]
  }
  const nearest = pinCommune(event)
  if (!nearest) return []
  const { commune, distanceKm } = nearest
  return [
    {
      field: "city",
      value: commune.name,
      source: COMMUNES_SOURCE,
      sourceQuote: `${commune.name} (${commune.latitude.toFixed(4)}, ${commune.longitude.toFixed(4)})`,
      // The nearest centre is not always the commune the pin sits in.
      confidence: distanceKm < 1 ? 0.8 : 0.65,
      rationale: `Le point sur la carte est à ${kmText(distanceKm)} du centre de ${commune.name}.`,
    },
  ]
}

/** Invalid postal code: the town's only postal code, the town being written or under the pin. */
const postalCodeFromLists = (event: QualityEventInput): DraftProposal[] => {
  const commune =
    findCommune(event.city, { departmentCode: departmentCodeOf(event) }) ??
    pinCommune(event)?.commune
  if (commune?.postalCodes.length !== 1) return []
  const [postalCode] = commune.postalCodes
  return [
    {
      field: "postalCode",
      value: postalCode,
      source: COMMUNES_SOURCE,
      sourceQuote: `${commune.name} : ${postalCode}`,
      confidence: event.city.trim() ? 0.95 : 0.7,
      rationale: event.city.trim()
        ? `${commune.name} n'a qu'un code postal.`
        : `Le point sur la carte est dans ${commune.name}, qui n'a qu'un code postal.`,
    },
  ]
}

/** Proposals the official communes list proves, without AI. */
export const listProposals = (code: string, event: QualityEventInput): DraftProposal[] => {
  if (code === "CITY_MISSING") return cityFromLists(event)
  if (code === "POSTAL_CODE_INVALID") return postalCodeFromLists(event)
  return []
}
