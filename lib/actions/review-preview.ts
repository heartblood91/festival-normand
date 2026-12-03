"use server"

import { requireRole } from "@/lib/rbac"

/**
 * The event page is static, so the editor review preview (?apercu-avis=…) is
 * resolved in the browser. This only says whether the caller may see it; it
 * never changes what the server accepts.
 */
export const canPreviewReviews = async (): Promise<boolean> => {
  try {
    await requireRole("EDITOR")
    return true
  } catch {
    return false
  }
}
