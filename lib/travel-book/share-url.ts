import { createParser, createSerializer, parseAsArrayOf } from "nuqs/server"
import { MAX_STOPS, isEventId } from "@/lib/travel-book/favorites"

export const SHARE_PARAM = "etapes"
export const SHARE_MAX_STOPS = MAX_STOPS
// MAX_STOPS ids of at most 64 characters, plus the separators.
const SHARE_MAX_LENGTH = SHARE_MAX_STOPS * 65

const parseAsEventId = createParser({
  parse: (value) => (isEventId(value.trim()) ? value.trim() : null),
  serialize: (value: string) => value,
})

/** `?etapes=id1.id2`: ids never contain ".", so the value needs no encoding. */
export const shareParsers = { [SHARE_PARAM]: parseAsArrayOf(parseAsEventId, ".") }

const serialize = createSerializer(shareParsers)

export type ShareParam =
  | { status: "absent" }
  | { status: "invalid" }
  | { status: "ok"; ids: string[] }

export const buildShareUrl = (origin: string, locale: string, ids: string[]) =>
  serialize(new URL(`/${locale}/parcours`, origin), {
    [SHARE_PARAM]: ids.slice(0, SHARE_MAX_STOPS),
  })

/** Reads `etapes` from the page's searchParams; malformed ids are dropped. */
export const parseShareParam = (value: string | string[] | undefined): ShareParam => {
  const raw = Array.isArray(value) ? value[0] : value
  if (raw === undefined) return { status: "absent" }
  if (raw.length > SHARE_MAX_LENGTH) return { status: "invalid" }
  const ids = [...new Set(shareParsers[SHARE_PARAM].parseServerSide(raw) ?? [])].slice(
    0,
    SHARE_MAX_STOPS
  )
  return ids.length > 0 ? { status: "ok", ids } : { status: "invalid" }
}
