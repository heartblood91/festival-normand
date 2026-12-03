"use server"

import { requireRole } from "@/lib/rbac"
import { translateText } from "@/lib/ai/client"

export const translateContent = async (
  text: string,
  fromLang: string,
  toLang: string
): Promise<string> => {
  const user = await requireRole("EDITOR")
  return translateText(text, fromLang, toLang, { userId: user.id })
}
