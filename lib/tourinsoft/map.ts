import { Category, Department } from "@prisma/client"
import { normalizeNormandyCoordinates } from "@/lib/geo/normandy"
import { findCommune } from "@/lib/quality/communes"
import { comparisonKey } from "@/lib/quality/text"
import { slugify } from "@/lib/schemas/event"
import { toTitleCase } from "@/lib/text/title-case"
import {
  audienceFromText,
  isFreeLabel,
  pricingFromTariffs,
  type AudiencePricing,
  type TariffAudience,
} from "@/lib/events/pricing"
import type {
  TourinsoftContact,
  TourinsoftHoraire,
  TourinsoftOffer,
  TourinsoftPhoto,
  TourinsoftTarif,
  TourinsoftThesaurusItem,
} from "./types"

export type MappedPhoto = {
  url: string
  credit: string | null
  title: string | null
  order: number
}

export type MappedOffer = AudiencePricing & {
  tourinsoftId: string
  titleFr: string
  slug: string
  descriptionFr: string
  location: string
  city: string
  postalCode: string
  department: Department
  category: Category
  tourinsoftCategories: string | null
  tourinsoftUpdatedAt: Date | null
  dateStart: Date
  dateEnd: Date | null
  timeStart: string | null
  timeEnd: string | null
  pricingFr: string | null
  organizer: string | null
  email: string | null
  phone: string | null
  website: string | null
  latitude: number | null
  longitude: number | null
  photos: MappedPhoto[]
}

// Tourinsoft sometimes serializes empty values as the literal string "null".
const clean = (value: string | null | undefined): string | null => {
  const trimmed = (value ?? "").trim()
  return trimmed === "" || trimmed.toLowerCase() === "null" ? null : trimmed
}

const INSEE_DEPARTMENT: Record<string, Department> = {
  "14": Department.CALVADOS,
  "27": Department.EURE,
  "50": Department.MANCHE,
  "61": Department.ORNE,
  "76": Department.SEINE_MARITIME,
}

// Tourinsoft has no department field; derive it from the INSEE code (or postal
// code) prefix. Defaults to CALVADOS so the draft is always insertable.
// Tourinsoft writes towns in capitals without accents ("COLOMBIERES"): the official
// name of the same commune brings them back ("Colombières"). Unknown towns keep theirs.
const officialCity = (rawCity: string, postalCode: string, insee: string | null | undefined) => {
  const commune = findCommune(rawCity, { postalCode, departmentCode: insee?.slice(0, 2) })
  return commune && comparisonKey(commune.name) === comparisonKey(rawCity)
    ? commune.name
    : toTitleCase(rawCity)
}

const mapDepartment = (insee: string | null | undefined, postalCode: string | null): Department => {
  const prefix = (clean(insee) ?? clean(postalCode) ?? "").slice(0, 2)
  return INSEE_DEPARTMENT[prefix] ?? Department.CALVADOS
}

// Hardcoded mapping of Tourinsoft category codes to our enum (4→4, stable).
const CATEGORY_BY_CODE: Record<string, Category> = {
  ILLUM: Category.ILLUMINATIONS,
  N0002: Category.VISITES,
  ANIMVIV: Category.ANIMATIONS,
  EXPOS: Category.EXPOSITIONS,
}

// One category per event (v1). When an offer has several, keep the most specific
// so the listing stays balanced — 205/312 offers carry ILLUM.
const CATEGORY_PRIORITY: Category[] = [
  Category.EXPOSITIONS,
  Category.ANIMATIONS,
  Category.VISITES,
  Category.ILLUMINATIONS,
]

const mapCategory = (categories: TourinsoftThesaurusItem[] | null | undefined): Category => {
  const mapped = new Set(
    (categories ?? [])
      .map((c) => (c.ThesCode ? CATEGORY_BY_CODE[c.ThesCode] : undefined))
      .filter((c): c is Category => c !== undefined)
  )
  return CATEGORY_PRIORITY.find((category) => mapped.has(category)) ?? Category.ANIMATIONS
}

const normalizeTime = (time: string | null | undefined): string | null => {
  const cleaned = clean(time)
  return cleaned ? cleaned.slice(0, 5) : null
}

type MappedSchedule = Pick<MappedOffer, "dateStart" | "dateEnd" | "timeStart" | "timeEnd">

type DatedHoraire = TourinsoftHoraire & { Datedebut: string }

// Tourinsoft lists one entry per day, sometimes one per session. An event keeps one span
// of days and one daily window: the first day's first opening to its last session's closing.
const mapSchedule = (horaires: TourinsoftHoraire[] | null | undefined): MappedSchedule => {
  const sorted = (horaires ?? [])
    .filter((horaire): horaire is DatedHoraire => Boolean(clean(horaire.Datedebut)))
    .sort(
      (a, b) =>
        a.Datedebut.localeCompare(b.Datedebut) ||
        (normalizeTime(a.Heureouvert1) ?? "").localeCompare(normalizeTime(b.Heureouvert1) ?? "")
    )
  const [first] = sorted
  if (!first) return { dateStart: new Date(), dateEnd: null, timeStart: null, timeEnd: null }
  const firstDay = sorted.filter((horaire) => horaire.Datedebut === first.Datedebut)
  const lastSession = firstDay[firstDay.length - 1]
  const ends = sorted.flatMap((horaire) => clean(horaire.Datefin) ?? []).sort()
  const lastEnd = ends[ends.length - 1]
  return {
    dateStart: new Date(first.Datedebut),
    dateEnd: lastEnd ? new Date(lastEnd) : null,
    timeStart: normalizeTime(first.Heureouvert1),
    timeEnd: normalizeTime(lastSession.Heurefermeture2 ?? lastSession.Heurefermeture1),
  }
}

const parseCoord = (value: string | null | undefined): number | null => {
  const cleaned = clean(value)
  if (!cleaned) return null
  const num = Number(cleaned.replace(",", "."))
  return Number.isFinite(num) ? num : null
}

const firstContact = (contacts: TourinsoftContact[] | null | undefined): string | null =>
  clean(contacts?.[0]?.CoordonneesTelecom)

// Build a human pricing line, e.g. "5 € Tarif réduit (tarif unique), Gratuit (moins de 10 ans)".
const composePricing = (tarifs: TourinsoftOffer["Tarifs"]): string | null => {
  const parts = (tarifs ?? [])
    .map((t) => {
      const label = clean(t.Intituletarifs?.ThesLibelle)
      const min = t.MinimumEuro ?? null
      const max = t.MaximumEuro ?? null
      let amount: string | null = null
      if (min !== null && max !== null) {
        amount = min === max ? `${min} €` : `${min}–${max} €`
      } else if (min !== null) {
        amount = `${min} €`
      }
      const complement = clean(t.Complementtarif)
      const head = [amount, label].filter(Boolean).join(" ")
      return complement ? `${head} (${complement})`.trim() : head
    })
    .filter((part) => part.length > 0)
  return parts.length > 0 ? parts.join(", ") : null
}

const hasAgeLimit = (tarif: TourinsoftTarif) => {
  const age = Number(clean(String(tarif.Agemaxipourreduction ?? "")) ?? Number.NaN)
  return Number.isFinite(age) && age > 0
}

// TAREN is a child tariff and REDUI a reduced one. GRAT is free for everyone, unless
// an age limit or its complement ("moins de 10 ans") restricts it to children.
const tariffAudience = (tarif: TourinsoftTarif): TariffAudience => {
  const code = tarif.Intituletarifs?.ThesCode
  if (code === "TAREN") return "children"
  if (code === "REDUI") return "reduced"
  const text = audienceFromText(tarif.Intituletarifs?.ThesLibelle, tarif.Complementtarif)
  if (code === "GRAT") return hasAgeLimit(tarif) || text === "children" ? "children" : "general"
  return text
}

const mapPricing = (tarifs: TourinsoftOffer["Tarifs"]): AudiencePricing =>
  pricingFromTariffs(
    (tarifs ?? []).map((t) => ({
      audience: tariffAudience(t),
      label: clean(t.Intituletarifs?.ThesLibelle) ?? clean(t.Complementtarif),
      free: t.Intituletarifs?.ThesCode === "GRAT" || isFreeLabel(t.Intituletarifs?.ThesLibelle),
      min: t.MinimumEuro ?? null,
      max: t.MaximumEuro ?? null,
    }))
  )

const mapPhotos = (photoss: TourinsoftPhoto[] | null | undefined): MappedPhoto[] =>
  (photoss ?? [])
    .map((photo, index): MappedPhoto | null => {
      const url = clean(photo.Photo?.Url)
      if (!url) return null
      return {
        url,
        credit: clean(photo.Photo?.Credit),
        title: clean(photo.Photo?.Titre),
        order: photo.Ordre ?? index + 1,
      }
    })
    .filter((photo): photo is MappedPhoto => photo !== null)

// Pure mapping of one raw offer to our Event shape. Photos keep their remote URL;
// downloading/persisting happens in the sync route, not here.
export const mapOffer = (offer: TourinsoftOffer): MappedOffer => {
  const tourinsoftId = clean(offer.SyndicObjectID)
  const titleFr = clean(offer.NomOffre)
  if (!tourinsoftId || !titleFr) {
    throw new Error("Tourinsoft offer missing SyndicObjectID or NomOffre")
  }

  const lieu = offer.LieuPrincipals?.[0]
  const organisme = offer.Organismes?.[0]

  const rawCity = clean(lieu?.Lieuprincipal) ?? clean(organisme?.Commune)
  const postalCode = clean(lieu?.Codepostal) ?? clean(organisme?.Codepostal) ?? "00000"
  const city = rawCity ? officialCity(rawCity, postalCode, offer.Insee) : "Inconnu"
  const location = clean(lieu?.Adresse1) ?? clean(organisme?.Adresse1) ?? city

  const categoriesText = (offer.Categories ?? [])
    .map((c) => clean(c.ThesLibelle))
    .filter(Boolean)
    .join(", ")
  const coordinates = normalizeNormandyCoordinates({
    latitude: parseCoord(offer.GmapLatitude) ?? parseCoord(offer.Latitude),
    longitude: parseCoord(offer.GmapLongitude) ?? parseCoord(offer.Longitude),
  })

  return {
    tourinsoftId,
    titleFr,
    slug: slugify(titleFr),
    descriptionFr: clean(offer.Descriptif) ?? clean(offer.DescriptifCourt) ?? titleFr,
    location,
    city,
    postalCode,
    department: mapDepartment(offer.Insee, postalCode),
    category: mapCategory(offer.Categories),
    tourinsoftCategories: categoriesText.length > 0 ? categoriesText : null,
    tourinsoftUpdatedAt: offer.Updated ? new Date(offer.Updated) : null,
    ...mapSchedule(offer.DateHorairess),
    pricingFr: composePricing(offer.Tarifs),
    ...mapPricing(offer.Tarifs),
    organizer: clean(offer.RaisonSocial),
    email: firstContact(offer.ContactMails),
    phone: firstContact(offer.ContactTels) ?? firstContact(offer.ContactMobils),
    website: firstContact(offer.ContactWebs),
    latitude: coordinates.latitude,
    longitude: coordinates.longitude,
    photos: mapPhotos(offer.Photoss),
  }
}
