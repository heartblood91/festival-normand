"use server"

import { revalidatePath } from "next/cache"
import { prisma } from "@/lib/prisma"
import { requireRole } from "@/lib/rbac"
import { actionErrorMessage, requireDepartmentInScope } from "@/lib/department-scope"
import { registrationLinkUrlSchema } from "@/lib/schemas/registration-link"
import { DEPARTMENTS_BY_CODE } from "@/lib/festival/registration"
import { getEditionSettings } from "@/lib/queries/edition"

export type RegistrationLinkActionResult = {
  success: boolean
  message: string
}

// The 5 Norman departments are fixed, so the admin only edits their URLs. The
// form posts one field per department; each is validated, then upserted on
// (edition, department) so a department missing from the table is created on
// save and saving twice changes nothing.
export const updateRegistrationLinks = async (
  formData: FormData
): Promise<RegistrationLinkActionResult> => {
  try {
    const user = await requireRole("EDITOR")
    const { year: editionYear } = await getEditionSettings()

    const updates = DEPARTMENTS_BY_CODE.flatMap((dept, order) => {
      if (!formData.has(dept.enum)) return []
      // A local editor's form only posts their departments; anything else is refused.
      requireDepartmentInScope(user, dept.enum)
      const raw = String(formData.get(dept.enum) ?? "").trim()
      const parsed = registrationLinkUrlSchema.safeParse(raw)
      if (!parsed.success) {
        throw new Error(`URL invalide pour ${dept.nameFr}.`)
      }
      return [
        prisma.registrationLink.upsert({
          where: { editionYear_department: { editionYear, department: dept.enum } },
          update: { url: parsed.data },
          create: { editionYear, department: dept.enum, url: parsed.data, order },
        }),
      ]
    })

    await prisma.$transaction(updates)

    revalidatePath("/fr/inscription")
    revalidatePath("/en/inscription")

    return { success: true, message: "Liens d'inscription mis à jour." }
  } catch (error) {
    return {
      success: false,
      message: actionErrorMessage(error),
    }
  }
}
