import { NextRequest, NextResponse } from "next/server"
import { revalidateTag, revalidatePath } from "next/cache"
import { z } from "zod"
import { secretMatches } from "@/lib/secret-match"

// A route pattern ("/[locale]/evenement/[slug]") needs the "page" type; a
// concrete URL ("/fr/evenement/x") must not get it, otherwise the tag becomes
// "/fr/evenement/x/page" and matches no cached page.
const revalidateRoute = (path: string) =>
  path.includes("[") ? revalidatePath(path, "page") : revalidatePath(path)

const entries = z.array(z.string().min(1).max(300)).max(100).default([])
const bodySchema = z.object({ tags: entries, paths: entries })

export const POST = async (request: NextRequest) => {
  if (!secretMatches(request.headers.get("x-revalidate-token"), process.env.REVALIDATE_TOKEN)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  }

  const body = bodySchema.safeParse(await request.json().catch(() => null))
  if (!body.success) return NextResponse.json({ error: "invalid body" }, { status: 400 })
  const { tags, paths } = body.data

  // Expire at once, like an admin save, instead of serving stale content once more.
  for (const tag of tags) revalidateTag(tag, { expire: 0 })
  for (const path of paths) revalidateRoute(path)

  return NextResponse.json({ revalidated: true, tags, paths })
}
