import { departmentByEnum } from "@/lib/festival/departments"
import { descriptionToPlainText } from "@/lib/events/description"
import { distanceKm } from "@/lib/geo/distance"
import { isInNormandyBounds } from "@/lib/geo/normandy"
import { toLocalDateInput } from "@/lib/admin/form-status"
import { explainEndBeforeStart } from "@/lib/quality/end-date"
import { closestCommuneName, findCommune, nearestCommune } from "@/lib/quality/communes"
import { formatSpellingChanges, pendingSpelling, spellingChanges } from "@/lib/quality/spelling"
import { frenchTitleCase } from "@/lib/quality/text"
import type {
  DetectedIssue,
  QualityContext,
  QualityEventInput,
  QualityField,
  QualitySeverityValue,
} from "@/lib/quality/types"

type RuleMeta = {
  severity: QualitySeverityValue
  field: QualityField
  labelFr: string
}

/** Every check the engine runs, as listed on /admin/qualite. */
export const QUALITY_RULES = {
  TITLE_PAST_YEAR: { severity: "WARNING", field: "titleFr", labelFr: "Année passée dans le titre" },
  TITLE_UPPERCASE: { severity: "INFO", field: "titleFr", labelFr: "Mots en majuscules (titre)" },
  TEXT_NOT_PROOFREAD: { severity: "INFO", field: "titleFr", labelFr: "Texte importé non relu" },
  TEXT_SPELLING: {
    severity: "WARNING",
    field: "descriptionFr",
    labelFr: "Fautes d'orthographe",
  },
  DESCRIPTION_MISSING: {
    severity: "ERROR",
    field: "descriptionFr",
    labelFr: "Description absente",
  },
  DESCRIPTION_TOO_SHORT: {
    severity: "WARNING",
    field: "descriptionFr",
    labelFr: "Description trop courte",
  },
  LOCATION_MISSING: { severity: "WARNING", field: "location", labelFr: "Lieu non renseigné" },
  CITY_MISSING: { severity: "ERROR", field: "city", labelFr: "Commune absente" },
  CITY_SPELLING: { severity: "WARNING", field: "city", labelFr: "Commune mal orthographiée" },
  CITY_UNKNOWN: { severity: "INFO", field: "city", labelFr: "Commune inconnue" },
  CITY_DEPARTMENT: {
    severity: "WARNING",
    field: "department",
    labelFr: "Commune hors du département",
  },
  POSTAL_CODE_INVALID: { severity: "ERROR", field: "postalCode", labelFr: "Code postal invalide" },
  POSTAL_CODE_DEPARTMENT: {
    severity: "ERROR",
    field: "postalCode",
    labelFr: "Code postal hors du département",
  },
  POSTAL_CODE_CITY: {
    severity: "WARNING",
    field: "postalCode",
    labelFr: "Code postal d'une autre commune",
  },
  COORDINATES_MISSING: {
    severity: "ERROR",
    field: "coordinates",
    labelFr: "Position sur la carte absente",
  },
  COORDINATES_OUTSIDE_NORMANDY: {
    severity: "ERROR",
    field: "coordinates",
    labelFr: "Position hors de Normandie",
  },
  COORDINATES_OUTSIDE_DEPARTMENT: {
    severity: "WARNING",
    field: "coordinates",
    labelFr: "Position hors du département",
  },
  COORDINATES_FAR_FROM_CITY: {
    severity: "WARNING",
    field: "coordinates",
    labelFr: "Position loin de la commune",
  },
  DATE_END_BEFORE_START: {
    severity: "ERROR",
    field: "dateEnd",
    labelFr: "Fin avant le début",
  },
  DATE_OUTSIDE_EDITION: {
    severity: "WARNING",
    field: "dateStart",
    labelFr: "Date hors de l'édition",
  },
  TIME_MISSING: { severity: "INFO", field: "timeStart", labelFr: "Horaire non renseigné" },
  // Advice only (product decision): hundreds of v1 events have no price, and the
  // count drowned the real errors.
  PRICING_UNKNOWN: { severity: "INFO", field: "pricingType", labelFr: "Tarif inconnu" },
  PRICING_TYPE_UNSET: {
    severity: "INFO",
    field: "pricingType",
    labelFr: "Type de tarif non choisi",
  },
  CONTACT_MISSING: { severity: "WARNING", field: "email", labelFr: "Aucun contact" },
  EMAIL_INVALID: { severity: "WARNING", field: "email", labelFr: "E-mail invalide" },
  PHONE_INVALID: { severity: "INFO", field: "phone", labelFr: "Téléphone invalide" },
  WEBSITE_INVALID: { severity: "WARNING", field: "website", labelFr: "Adresse du site invalide" },
  COVER_MISSING: { severity: "WARNING", field: "coverImage", labelFr: "Image absente" },
  // Advice on the overview; publishing with a cover still requires it (publishBlocker).
  COVER_ALT_MISSING: {
    severity: "INFO",
    field: "coverImageAltFr",
    labelFr: "Texte alternatif absent",
  },
  DUPLICATE: { severity: "WARNING", field: "location", labelFr: "Doublon possible" },
} as const satisfies Record<string, RuleMeta>

export type QualityRuleCode = keyof typeof QUALITY_RULES

export const QUALITY_RULE_CODES = Object.keys(QUALITY_RULES) as QualityRuleCode[]

export const isQualityRuleCode = (value: string): value is QualityRuleCode =>
  Object.hasOwn(QUALITY_RULES, value)

type Finding = {
  messageFr: string
  messageEn: string
  suggestion?: string
  /** Defaults to the values of the rule's field. */
  fingerprint?: string
}

type Check = (event: QualityEventInput, context: QualityContext) => Finding | null

// Below this, a description does not say what visitors will see.
export const MIN_DESCRIPTION_LENGTH = 80
// A pin further than this from its town is most likely a geocoding mistake.
export const MAX_DISTANCE_FROM_CITY_KM = 15
// Pins near a border sit closer to a neighbour's town hall: allow that much.
const DEPARTMENT_BORDER_MARGIN_KM = 3
const FIRST_FESTIVAL_YEAR = 2009

const blank = (value: string | null | undefined) => !value?.trim()

const departmentOf = (event: QualityEventInput) => departmentByEnum(event.department)

// "du Calvados", "de l'Eure", "de la Manche"…
const OF_DEPARTMENT: Record<string, string> = {
  CALVADOS: "du Calvados",
  EURE: "de l'Eure",
  MANCHE: "de la Manche",
  ORNE: "de l'Orne",
  SEINE_MARITIME: "de la Seine-Maritime",
}

const inDepartment = (event: QualityEventInput) =>
  `${OF_DEPARTMENT[event.department].replace(/^du /, "dans le ").replace(/^de /, "dans ")} (${departmentOf(event)?.code})`

const ofDepartment = (event: QualityEventInput) =>
  `${OF_DEPARTMENT[event.department]} (${departmentOf(event)?.code})`

/** French elision: "d'Alençon", "de Caen". */
const of = (name: string) => (/^[aeiouyhàâéèêëîïôöûü]/i.test(name) ? `d'${name}` : `de ${name}`)

const dayFormat = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
})
const formatDay = (isoDay: string) => dayFormat.format(new Date(`${isoDay}T12:00:00Z`))

const communeHints = (event: QualityEventInput) => ({
  postalCode: event.postalCode.trim(),
  departmentCode: departmentOf(event)?.code,
})

const hasCoordinates = ({ latitude, longitude }: QualityEventInput) =>
  typeof latitude === "number" &&
  typeof longitude === "number" &&
  // The admin form used to save 0,0 for "no position".
  !(latitude === 0 && longitude === 0)

const formatKm = (km: number) => `${Math.round(km)} km`

const PEL_YEAR = /(Pierres\s+en\s+Lumi[eè]res\s*[-–:,]?\s*)(\d{4})/i
const YEAR = /\b(20\d{2})\b/g

const checkTitlePastYear: Check = (event) => {
  const eventYear = Number(toLocalDateInput(event.dateStart).slice(0, 4))
  const pastYear = [...event.titleFr.matchAll(YEAR)]
    .map((match) => Number(match[1]))
    .find((year) => year >= FIRST_FESTIVAL_YEAR && year < eventYear)
  if (!pastYear) return null
  // Only the festival's own "Pierres en Lumières 2025" gets a replacement: other
  // years in a title can be history ("Jubilé 2025").
  const match = event.titleFr.match(PEL_YEAR)
  const suggestion =
    match && Number(match[2]) === pastYear
      ? event.titleFr.replace(PEL_YEAR, `$1${eventYear}`)
      : undefined
  return {
    messageFr: `Le titre mentionne ${pastYear}, mais l'événement a lieu en ${eventYear}.`,
    messageEn: `The title mentions ${pastYear}, but the event takes place in ${eventYear}.`,
    suggestion,
  }
}

// Shouted words ("au château de COLLEVILLE"), not acronyms or Roman numerals.
const UPPERCASE_RUN = /[A-ZÀ-ÖØ-Þ]{4,}(?:[-'’ ]+[A-ZÀ-ÖØ-Þ]{2,})*/g
const ROMAN_NUMERAL = /^[IVXLCDM]+$/

const recase = (words: string) => {
  const commune = findCommune(words)
  if (commune) return commune.name.replace(/^(Le|La|Les|L') /, (article) => article.toLowerCase())
  return frenchTitleCase(words)
}

const checkTitleUppercase: Check = (event) => {
  const title = event.titleFr
  // A fully capitalised title is the AI proofreading's job (TEXT_NOT_PROOFREAD).
  if (title === title.toLocaleUpperCase("fr")) return null
  const runs = (title.match(UPPERCASE_RUN) ?? []).filter((run) => !ROMAN_NUMERAL.test(run))
  if (!runs.length) return null
  const suggestion = title.replace(UPPERCASE_RUN, (run) =>
    ROMAN_NUMERAL.test(run) ? run : recase(run)
  )
  return {
    messageFr: `Mots écrits en majuscules dans le titre : ${runs.join(", ")}.`,
    messageEn: `Words in capitals in the title: ${runs.join(", ")}.`,
    suggestion: suggestion === title ? undefined : suggestion,
  }
}

const checkTextNotProofread: Check = (event) =>
  event.tourinsoftId && !event.textsCorrectedAt
    ? {
        messageFr:
          "Le titre et la description importés n'ont pas encore été relus par la correction automatique.",
        messageEn: "The imported title and description have not been proofread yet.",
        fingerprint: `${event.titleFr}\n${event.descriptionFr}`,
      }
    : null

// The AI read the editor's texts after a save; the correction waits for their click.
const checkTextSpelling: Check = (event) => {
  const corrected = pendingSpelling(event)
  if (!corrected) return null
  const changes = spellingChanges(event, corrected)
  if (!changes.length) return null
  const count = changes.length
  return {
    messageFr: `L'IA propose ${count} correction${count > 1 ? "s" : ""} d'orthographe dans le titre ou la description. Rien n'est modifié sans votre accord.`,
    messageEn: `The AI suggests ${count} spelling fix${count > 1 ? "es" : ""} in the title or description.`,
    suggestion: formatSpellingChanges(changes),
    fingerprint: JSON.stringify([event.titleFr, event.descriptionFr, corrected]),
  }
}

const descriptionText = (event: QualityEventInput) => descriptionToPlainText(event.descriptionFr)

const checkDescriptionMissing: Check = (event) =>
  descriptionText(event)
    ? null
    : { messageFr: "La description est vide.", messageEn: "The description is empty." }

const checkDescriptionTooShort: Check = (event) => {
  const length = descriptionText(event).length
  return length > 0 && length < MIN_DESCRIPTION_LENGTH
    ? {
        messageFr: `La description ne fait que ${length} caractères (au moins ${MIN_DESCRIPTION_LENGTH} conseillés).`,
        messageEn: `The description is only ${length} characters long (${MIN_DESCRIPTION_LENGTH} or more advised).`,
      }
    : null
}

const checkLocationMissing: Check = (event) =>
  blank(event.location)
    ? {
        messageFr: "Le nom du lieu (église, château…) n'est pas renseigné.",
        messageEn: "The venue name is missing.",
      }
    : null

const checkCityMissing: Check = (event) =>
  blank(event.city)
    ? { messageFr: "La commune n'est pas renseignée.", messageEn: "The town is missing." }
    : null

const checkCitySpelling: Check = (event) => {
  const city = event.city.trim()
  const commune = findCommune(city, communeHints(event))
  if (!commune || commune.name === city) return null
  return {
    messageFr: `Nom de commune mal écrit : « ${city} » au lieu de « ${commune.name} ».`,
    messageEn: `Town name misspelt: "${city}" instead of "${commune.name}".`,
    suggestion: commune.name,
  }
}

const checkCityUnknown: Check = (event) => {
  const city = event.city.trim()
  if (!city || findCommune(city, communeHints(event))) return null
  const closest = closestCommuneName(city, event.postalCode.trim())
  return {
    messageFr: closest
      ? `« ${city} » n'est pas une commune normande connue. Vouliez-vous dire « ${closest.name} » ?`
      : `« ${city} » n'est pas une commune normande connue (lieu-dit, ancienne commune ou faute de frappe ?).`,
    messageEn: closest
      ? `"${city}" is not a known Normandy town. Did you mean "${closest.name}"?`
      : `"${city}" is not a known Normandy town (hamlet, former town or typo?).`,
    suggestion: closest?.name,
    fingerprint: `${city}|${event.postalCode}`,
  }
}

const checkCityDepartment: Check = (event) => {
  const department = departmentOf(event)
  const commune = findCommune(event.city, communeHints(event))
  if (!department || !commune || commune.departmentCode === department.code) return null
  return {
    messageFr: `${commune.name} est dans le département ${commune.departmentCode}, pas ${inDepartment(event)}.`,
    messageEn: `${commune.name} is in department ${commune.departmentCode}, not in ${department.nameEn} (${department.code}).`,
    fingerprint: `${event.city}|${event.department}`,
  }
}

const POSTAL_CODE = /^\d{5}$/

const checkPostalCodeInvalid: Check = (event) =>
  POSTAL_CODE.test(event.postalCode.trim())
    ? null
    : {
        messageFr: event.postalCode.trim()
          ? `Le code postal « ${event.postalCode.trim()} » n'a pas 5 chiffres.`
          : "Le code postal n'est pas renseigné.",
        messageEn: event.postalCode.trim()
          ? `The postal code "${event.postalCode.trim()}" does not have 5 digits.`
          : "The postal code is missing.",
      }

const checkPostalCodeDepartment: Check = (event) => {
  const postalCode = event.postalCode.trim()
  const department = departmentOf(event)
  if (!department || !POSTAL_CODE.test(postalCode) || postalCode.startsWith(department.code)) {
    return null
  }
  return {
    messageFr: `Le code postal ${postalCode} n'est pas un code ${ofDepartment(event)}.`,
    messageEn: `Postal code ${postalCode} does not belong to ${department.nameEn} (${department.code}).`,
    fingerprint: `${postalCode}|${event.department}`,
  }
}

const checkPostalCodeCity: Check = (event) => {
  const postalCode = event.postalCode.trim()
  if (!POSTAL_CODE.test(postalCode)) return null
  const commune = findCommune(event.city, communeHints(event))
  if (!commune || !commune.postalCodes.length || commune.postalCodes.includes(postalCode)) {
    return null
  }
  const expected = commune.postalCodes.join(", ")
  return {
    messageFr: `Le code postal ${of(commune.name)} est ${expected}, pas ${postalCode}.`,
    messageEn: `The postal code of ${commune.name} is ${expected}, not ${postalCode}.`,
    suggestion: commune.postalCodes.length === 1 ? commune.postalCodes[0] : undefined,
    fingerprint: `${postalCode}|${event.city}`,
  }
}

const coordinatesFingerprint = (event: QualityEventInput) =>
  `${event.latitude},${event.longitude}|${event.city}|${event.department}`

const checkCoordinatesMissing: Check = (event) =>
  hasCoordinates(event)
    ? null
    : {
        messageFr: "Le site n'a pas de position : il n'apparaît pas sur la carte.",
        messageEn: "The site has no position: it is missing from the map.",
        fingerprint: coordinatesFingerprint(event),
      }

const checkCoordinatesOutsideNormandy: Check = (event) =>
  hasCoordinates(event) && !isInNormandyBounds(event)
    ? {
        messageFr: `La position (${event.latitude}, ${event.longitude}) est hors de Normandie.`,
        messageEn: `The position (${event.latitude}, ${event.longitude}) is outside Normandy.`,
        fingerprint: coordinatesFingerprint(event),
      }
    : null

const point = (event: QualityEventInput) => ({
  latitude: event.latitude as number,
  longitude: event.longitude as number,
})

const distanceFromCity = (event: QualityEventInput) => {
  if (!hasCoordinates(event) || !isInNormandyBounds(event)) return null
  const commune = findCommune(event.city, communeHints(event))
  return commune ? { commune, km: distanceKm(point(event), commune) } : null
}

const checkCoordinatesFarFromCity: Check = (event) => {
  const distance = distanceFromCity(event)
  if (!distance || distance.km <= MAX_DISTANCE_FROM_CITY_KM) return null
  return {
    messageFr: `Le point sur la carte est à ${formatKm(distance.km)} ${of(distance.commune.name)}.`,
    messageEn: `The map pin is ${formatKm(distance.km)} away from ${distance.commune.name}.`,
    fingerprint: coordinatesFingerprint(event),
  }
}

const checkCoordinatesOutsideDepartment: Check = (event) => {
  const department = departmentOf(event)
  if (!department || !hasCoordinates(event) || !isInNormandyBounds(event)) return null
  // A pin far from its town already has its own issue.
  const distance = distanceFromCity(event)
  if (distance && distance.km > MAX_DISTANCE_FROM_CITY_KM) return null
  const nearest = nearestCommune(point(event))
  const nearestInDepartment = nearestCommune(point(event), department.code)
  if (
    !nearest ||
    !nearestInDepartment ||
    nearest.commune.departmentCode === department.code ||
    nearestInDepartment.distanceKm - nearest.distanceKm <= DEPARTMENT_BORDER_MARGIN_KM
  ) {
    return null
  }
  return {
    messageFr: `Le point sur la carte est près ${of(nearest.commune.name)} (${nearest.commune.departmentCode}), hors ${ofDepartment(event)}.`,
    messageEn: `The map pin is near ${nearest.commune.name} (${nearest.commune.departmentCode}), outside ${department.nameEn}.`,
    fingerprint: coordinatesFingerprint(event),
  }
}

const datesFingerprint = (event: QualityEventInput) =>
  `${toLocalDateInput(event.dateStart)}|${event.dateEnd ? toLocalDateInput(event.dateEnd) : ""}`

const checkDateEndBeforeStart: Check = (event) => {
  if (!event.dateEnd) return null
  const start = toLocalDateInput(event.dateStart)
  const end = toLocalDateInput(event.dateEnd)
  if (end >= start) return null
  const { inference, messageFr, messageEn } = explainEndBeforeStart(start, end)
  return { messageFr, messageEn, suggestion: inference.day, fingerprint: datesFingerprint(event) }
}

// Past editions are archives: only the current edition and later ones are checked.
const checkDateOutsideEdition: Check = (event, { edition }) => {
  const start = toLocalDateInput(event.dateStart)
  const end = event.dateEnd ? toLocalDateInput(event.dateEnd) : start
  const year = Number(start.slice(0, 4))
  if (year < edition.year) return null
  if (year === edition.year && start >= edition.dateStart && end <= edition.dateEnd) return null
  // An end date before the start is reported on its own.
  if (end < start && start >= edition.dateStart && start <= edition.dateEnd) return null
  return {
    messageFr: `Les dates ne tombent pas dans l'édition ${edition.year} (du ${formatDay(edition.dateStart)} au ${formatDay(edition.dateEnd)}).`,
    messageEn: `The dates fall outside the ${edition.year} edition (${edition.dateStart} to ${edition.dateEnd}).`,
    fingerprint: `${datesFingerprint(event)}|${edition.dateStart}|${edition.dateEnd}`,
  }
}

const checkTimeMissing: Check = (event) =>
  blank(event.timeStart)
    ? {
        messageFr: "L'heure de début n'est pas renseignée.",
        messageEn: "The start time is missing.",
      }
    : null

const checkPricingUnknown: Check = (event) =>
  event.pricingType === "UNKNOWN" && blank(event.pricingFr)
    ? {
        messageFr: "Le tarif n'est pas connu : le site affiche « Non communiqué ».",
        messageEn: "The price is unknown: the site shows “Not provided”.",
        fingerprint: `${event.pricingType}|${event.pricingFr ?? ""}`,
      }
    : null

const checkPricingTypeUnset: Check = (event) =>
  event.pricingType === "UNKNOWN" && !blank(event.pricingFr)
    ? {
        messageFr: "Les tarifs sont décrits, mais « Gratuit » ou « Payant » n'est pas choisi.",
        messageEn: "Prices are described, but neither “Free” nor “Paid” is selected.",
        fingerprint: `${event.pricingType}|${event.pricingFr ?? ""}`,
      }
    : null

const checkContactMissing: Check = (event) =>
  blank(event.email) && blank(event.phone) && blank(event.website)
    ? {
        messageFr:
          "Aucun e-mail, téléphone ni site web : les visiteurs ne peuvent pas se renseigner.",
        messageEn: "No email, phone or website: visitors cannot ask for details.",
        fingerprint: "",
      }
    : null

const EMAIL = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i

// Several addresses separated by commas still make a working mailto: link.
const checkEmailInvalid: Check = (event) => {
  const email = event.email?.trim()
  const invalid = email
    ?.split(/[,;]/)
    .map((part) => part.trim())
    .filter((part) => !EMAIL.test(part))
  return invalid?.length
    ? {
        messageFr: `L'adresse e-mail « ${invalid.join(", ")} » n'est pas valide.`,
        messageEn: `The email address "${invalid.join(", ")}" is not valid.`,
      }
    : null
}

// French numbers, possibly several in one field ("02 31 … / 06 …").
const PHONE = /(?:\+33\s?\(?0?\)?|0)\s?[1-9](?:[\s.-]?\d{2}){4}/

const checkPhoneInvalid: Check = (event) => {
  const phone = event.phone?.trim()
  return phone && !PHONE.test(phone)
    ? {
        messageFr: `Le numéro « ${phone} » ne ressemble pas à un téléphone français.`,
        messageEn: `"${phone}" does not look like a French phone number.`,
      }
    : null
}

const BARE_DOMAIN = /^(www\.)?[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}(\/\S*)?$/i

const isWebUrl = (value: string) => {
  try {
    const url = new URL(value)
    return (url.protocol === "https:" || url.protocol === "http:") && url.hostname.includes(".")
  } catch {
    return false
  }
}

const checkWebsiteInvalid: Check = (event) => {
  const website = event.website?.trim()
  if (!website || (isWebUrl(website) && !/\s/.test(website))) return null
  const suggestion = BARE_DOMAIN.test(website) ? `https://${website}` : undefined
  return {
    messageFr: suggestion
      ? `L'adresse du site « ${website} » n'a pas de https:// : le lien ne fonctionne pas.`
      : `L'adresse du site « ${website} » n'est pas une adresse web valide.`,
    messageEn: suggestion
      ? `The website "${website}" lacks https://: the link is broken.`
      : `The website "${website}" is not a valid web address.`,
    suggestion,
  }
}

const checkCoverMissing: Check = (event) =>
  blank(event.coverImage)
    ? {
        messageFr: "Pas d'image : la fiche affiche une image par défaut.",
        messageEn: "No picture: the page shows a default image.",
      }
    : null

// The AI writes the alt on import and upload: the issue only shows when it could not.
const checkCoverAltMissing: Check = (event, context) =>
  !blank(event.coverImage) &&
  blank(event.coverImageAltFr) &&
  (event.coverImageAltFailedAt !== null || !context.aiAvailable)
    ? {
        messageFr: "L'image n'a pas de texte alternatif (obligatoire pour l'accessibilité).",
        messageEn: "The picture has no text alternative (required by RGAA).",
        fingerprint: `${event.coverImage}|${event.coverImageAltFr ?? ""}`,
      }
    : null

const CHECKS: Record<Exclude<QualityRuleCode, "DUPLICATE">, Check> = {
  TITLE_PAST_YEAR: checkTitlePastYear,
  TITLE_UPPERCASE: checkTitleUppercase,
  TEXT_NOT_PROOFREAD: checkTextNotProofread,
  TEXT_SPELLING: checkTextSpelling,
  DESCRIPTION_MISSING: checkDescriptionMissing,
  DESCRIPTION_TOO_SHORT: checkDescriptionTooShort,
  LOCATION_MISSING: checkLocationMissing,
  CITY_MISSING: checkCityMissing,
  CITY_SPELLING: checkCitySpelling,
  CITY_UNKNOWN: checkCityUnknown,
  CITY_DEPARTMENT: checkCityDepartment,
  POSTAL_CODE_INVALID: checkPostalCodeInvalid,
  POSTAL_CODE_DEPARTMENT: checkPostalCodeDepartment,
  POSTAL_CODE_CITY: checkPostalCodeCity,
  COORDINATES_MISSING: checkCoordinatesMissing,
  COORDINATES_OUTSIDE_NORMANDY: checkCoordinatesOutsideNormandy,
  COORDINATES_OUTSIDE_DEPARTMENT: checkCoordinatesOutsideDepartment,
  COORDINATES_FAR_FROM_CITY: checkCoordinatesFarFromCity,
  DATE_END_BEFORE_START: checkDateEndBeforeStart,
  DATE_OUTSIDE_EDITION: checkDateOutsideEdition,
  TIME_MISSING: checkTimeMissing,
  PRICING_UNKNOWN: checkPricingUnknown,
  PRICING_TYPE_UNSET: checkPricingTypeUnset,
  CONTACT_MISSING: checkContactMissing,
  EMAIL_INVALID: checkEmailInvalid,
  PHONE_INVALID: checkPhoneInvalid,
  WEBSITE_INVALID: checkWebsiteInvalid,
  COVER_MISSING: checkCoverMissing,
  COVER_ALT_MISSING: checkCoverAltMissing,
}

const FIELD_VALUE: Record<QualityField, (event: QualityEventInput) => unknown> = {
  titleFr: (event) => event.titleFr,
  descriptionFr: (event) => event.descriptionFr,
  location: (event) => event.location,
  city: (event) => event.city,
  postalCode: (event) => event.postalCode,
  department: (event) => event.department,
  coordinates: (event) => `${event.latitude},${event.longitude}`,
  dateStart: datesFingerprint,
  dateEnd: datesFingerprint,
  timeStart: (event) => event.timeStart,
  pricingType: (event) => event.pricingType,
  email: (event) => event.email,
  phone: (event) => event.phone,
  website: (event) => event.website,
  coverImage: (event) => event.coverImage,
  coverImageAltFr: (event) => event.coverImageAltFr,
}

/** Runs every single-event rule. Duplicates need other events: see ./duplicates. */
export const detectIssues = (event: QualityEventInput, context: QualityContext): DetectedIssue[] =>
  (Object.entries(CHECKS) as [Exclude<QualityRuleCode, "DUPLICATE">, Check][]).flatMap(
    ([code, check]) => {
      const finding = check(event, context)
      if (!finding) return []
      const meta: RuleMeta = QUALITY_RULES[code]
      return [
        {
          code,
          severity: meta.severity,
          field: meta.field,
          key: code,
          messageFr: finding.messageFr,
          messageEn: finding.messageEn,
          ...(finding.suggestion ? { suggestion: finding.suggestion } : {}),
          fingerprint: finding.fingerprint ?? String(FIELD_VALUE[meta.field](event) ?? ""),
        },
      ]
    }
  )
