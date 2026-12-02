"use server"

import { Department } from "@prisma/client"
import { revalidatePath } from "next/cache"
import { prisma } from "@/lib/prisma"
import { requireRole } from "@/lib/rbac"
import { actionErrorMessage, requireDepartmentInScope } from "@/lib/department-scope"
import { expirePublicData } from "@/lib/revalidate-public"

export type DepartmentSettingsActionResult = {
  success: boolean
  message: string
}

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

// One `<input type="date" name={department}>` per department shown; empty = no embargo.
// A department the form does not post is left as it is.
export const updateDepartmentEmbargo = async (
  formData: FormData
): Promise<DepartmentSettingsActionResult> => {
  try {
    const user = await requireRole("EDITOR")

    const posted = Object.values(Department).filter((department) => formData.has(department))
    for (const department of posted) requireDepartmentInScope(user, department)

    const updates = posted.map((department) => {
      const raw = ((formData.get(department) as string | null) ?? "").trim()
      if (raw && !DATE_PATTERN.test(raw)) {
        throw new Error(`Date invalide pour ${department}.`)
      }
      const publishFrom = raw ? new Date(`${raw}T00:00:00`) : null
      return prisma.departmentSetting.upsert({
        where: { department },
        update: { publishFrom },
        create: { department, publishFrom },
      })
    })

    await prisma.$transaction(updates)
    expirePublicData("events")
    // An embargoed event page renders notFound(); ISR keeps that 404 until it is revalidated.
    revalidatePath("/[locale]/(public)/evenement/[slug]", "page")

    return { success: true, message: "Dates de publication mises à jour." }
  } catch (error) {
    return {
      success: false,
      message: actionErrorMessage(error),
    }
  }
}
