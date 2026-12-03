import { describe, it, expect, vi, beforeEach } from "vitest"
import { prismaMock } from "@/lib/test-utils"

vi.mock("next/cache", () => ({ unstable_cache: (fn: Function) => fn }))
vi.mock("@/lib/prisma", () => ({ prisma: prismaMock }))

import { loadTravelBook } from "./travel-book"

beforeEach(() => {
  vi.clearAllMocks()
})

describe("loadTravelBook", () => {
  it("falls back to French for an unknown locale and ignores non-list input", async () => {
    prismaMock.event.findMany.mockResolvedValue([])

    expect(await loadTravelBook("nope", "de")).toEqual([])
    expect(prismaMock.event.findMany).not.toHaveBeenCalled()

    await loadTravelBook(["a"], "de")
    expect(prismaMock.event.findMany).toHaveBeenCalledTimes(1)
  })
})
