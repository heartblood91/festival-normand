import { beforeEach, describe, expect, it, vi } from "vitest"

const { mockChat } = vi.hoisted(() => ({ mockChat: vi.fn() }))

vi.mock("@/lib/ai/client", async () => {
  const actual = await vi.importActual<typeof import("@/lib/ai/client")>("@/lib/ai/client")
  return { chatCompletion: mockChat, extractJson: actual.extractJson }
})

import { proofreadEditorTexts } from "./spelling"

const texts = {
  titleFr: "Le chateau illuminé",
  descriptionFr: "<p>Les tour du <strong>château</strong> s'éclaire à la tombée de la nuit.</p>",
}

const answer = (title: string, description: string) =>
  mockChat.mockResolvedValue(JSON.stringify({ title, description }))

beforeEach(() => vi.clearAllMocks())

describe("proofreadEditorTexts", () => {
  it("returns the corrected texts and records the call as a spelling review", async () => {
    answer(
      "Le château illuminé",
      "<p>Les tours du <strong>château</strong> s'éclairent à la tombée de la nuit.</p>"
    )

    const result = await proofreadEditorTexts(texts, { eventId: "e1", userId: "u1" })

    expect(result).toEqual({
      titleFr: "Le château illuminé",
      descriptionFr:
        "<p>Les tours du <strong>château</strong> s'éclairent à la tombée de la nuit.</p>",
    })
    expect(mockChat).toHaveBeenCalledWith(expect.any(Array), {
      eventId: "e1",
      userId: "u1",
      feature: "spelling-review",
      temperature: 0,
      json: true,
    })
  })

  it("keeps a text whose HTML or length the model changed", async () => {
    answer(
      "Un titre complètement réécrit par le modèle, bien plus long",
      "<p>Les tours du château s'éclairent à la tombée de la nuit.</p>"
    )

    expect(await proofreadEditorTexts(texts)).toEqual(texts)
  })

  it("keeps both texts when the answer is not JSON", async () => {
    mockChat.mockResolvedValue("Désolé, je ne peux pas.")

    expect(await proofreadEditorTexts(texts)).toEqual(texts)
  })
})
