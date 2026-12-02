import { prisma } from "@/lib/prisma"
import { getEditionSettings } from "@/lib/queries/edition"

/** The links of one edition, the current one by default. */
export const getRegistrationLinks = async (year?: number) => {
  const editionYear = year ?? (await getEditionSettings()).year
  return prisma.registrationLink.findMany({ where: { editionYear }, orderBy: { order: "asc" } })
}

export type RegistrationLinkItem = Awaited<ReturnType<typeof getRegistrationLinks>>[number]
