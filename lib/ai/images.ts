import { readFile } from "node:fs/promises"
import path from "node:path"
import { GetObjectCommand } from "@aws-sdk/client-s3"
import sharp from "sharp"
import { fetchPublicImage } from "@/lib/events/fetch-public-page"
import { getS3, MEDIA_KEY_PATTERN, MEDIA_PREFIX, s3Bucket } from "@/lib/s3"
import type { AiImage } from "./providers/types"

const IMAGE_FILE = /\.(webp|jpe?g|png|avif)$/i
// Enough detail to describe a photo; larger only costs tokens.
const MAX_SIDE = 1024

const siteOrigins = () =>
  [process.env.NEXT_PUBLIC_SITE_URL, process.env.NEXT_PUBLIC_BASE_URL]
    .map((value) => {
      try {
        return value ? new URL(value).origin : null
      } catch {
        return null
      }
    })
    .filter((origin): origin is string => Boolean(origin))

// Our own images are read from storage directly: the private bucket is not reachable from outside.
export const readOwnImage = async (pathname: string): Promise<Buffer> => {
  if (pathname.startsWith(MEDIA_PREFIX)) {
    const key = pathname.slice(MEDIA_PREFIX.length)
    const bucket = s3Bucket()
    if (!bucket || !MEDIA_KEY_PATTERN.test(key)) throw new Error("Unknown media")
    const object = await getS3().send(new GetObjectCommand({ Bucket: bucket, Key: key }))
    if (!object.Body) throw new Error("Empty media")
    return Buffer.from(await object.Body.transformToByteArray())
  }
  // Local uploads and static seed images live under public/.
  const publicDir = path.join(process.cwd(), "public")
  const file = path.resolve(publicDir, `.${decodeURIComponent(pathname)}`)
  if (!file.startsWith(`${publicDir}${path.sep}`) || !IMAGE_FILE.test(file))
    throw new Error("Unknown image")
  return readFile(file)
}

export const ownPathname = (url: string): string | null => {
  if (url.startsWith("/")) return url
  try {
    const parsed = new URL(url)
    return siteOrigins().includes(parsed.origin) ? parsed.pathname : null
  } catch {
    return null
  }
}

/** Downloads an event image and shrinks it to a JPEG the vision models accept. */
export const loadAiImage = async (url: string): Promise<AiImage> => {
  const pathname = ownPathname(url)
  const raw = pathname ? await readOwnImage(pathname) : (await fetchPublicImage(url)).data
  const data = await sharp(raw)
    .rotate()
    .resize(MAX_SIDE, MAX_SIDE, { fit: "inside", withoutEnlargement: true })
    .jpeg({ quality: 80 })
    .toBuffer()
  return { mediaType: "image/jpeg", data, url }
}
