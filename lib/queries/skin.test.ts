import { describe, it, expect, vi, beforeEach } from "vitest"
import { Prisma } from "@prisma/client"
import { prismaMock } from "@/lib/test-utils"

vi.mock("next/cache", () => ({ unstable_cache: (fn: Function) => fn }))
vi.mock("@/lib/prisma", () => ({ prisma: prismaMock }))

import { getActiveSkin } from "@/lib/queries/skin"

beforeEach(() => {
  vi.clearAllMocks()
  prismaMock.departmentSetting.findMany.mockResolvedValue([])
})

const MILLENNIUM_ROW = {
  slug: "millenaire",
  skin: "millennium",
  skinLogo: "/uploads/logo.png",
  ribbonTitleFr: "Millénaire normand",
  ribbonTitleEn: null,
  ribbonDatesFr: null,
  ribbonDatesEn: null,
  ribbonCtaFr: null,
  ribbonCtaEn: null,
  _count: { events: 2 },
}

describe("getActiveSkin", () => {
  it("asks only for themes shown this year that carry a skin", async () => {
    prismaMock.theme.findMany.mockResolvedValue([])

    await expect(getActiveSkin(2027)).resolves.toBeNull()
    expect(prismaMock.theme.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          skin: { not: null },
          OR: [{ years: { isEmpty: true } }, { years: { has: 2027 } }],
        },
      })
    )
  })

  it("returns the first theme whose skin still exists in the code", async () => {
    prismaMock.theme.findMany.mockResolvedValue([
      { slug: "old", skin: "removed-skin", skinLogo: null, _count: { events: 0 } },
      MILLENNIUM_ROW,
    ])

    await expect(getActiveSkin(2027)).resolves.toEqual({
      key: "millennium",
      themeSlug: "millenaire",
      logo: "/uploads/logo.png",
      texts: {
        ribbonTitleFr: "Millénaire normand",
        ribbonTitleEn: null,
        ribbonDatesFr: null,
        ribbonDatesEn: null,
        ribbonCtaFr: null,
        ribbonCtaEn: null,
      },
      hasEvents: true,
    })
  })

  it("counts the theme's public events of the edition, like the theme page", async () => {
    prismaMock.theme.findMany.mockResolvedValue([{ ...MILLENNIUM_ROW, _count: { events: 0 } }])

    await expect(getActiveSkin(2027)).resolves.toMatchObject({ hasEvents: false })
    expect(prismaMock.theme.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        select: expect.objectContaining({
          _count: {
            select: {
              events: {
                where: {
                  published: true,
                  dateStart: {
                    gte: new Date("2027-01-01T00:00:00"),
                    lt: new Date("2028-01-01T00:00:00"),
                  },
                },
              },
            },
          },
        }),
      })
    )
  })

  it("renders the regular site when the migration has not run", async () => {
    prismaMock.theme.findMany.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError("column missing", {
        code: "P2022",
        clientVersion: "test",
      })
    )

    await expect(getActiveSkin(2027)).resolves.toBeNull()
  })

  it("does not hide other database errors", async () => {
    prismaMock.theme.findMany.mockRejectedValue(new Error("connection refused"))

    await expect(getActiveSkin(2027)).rejects.toThrow("connection refused")
  })
})
