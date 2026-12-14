import { beforeEach, describe, expect, it, vi } from "vitest"

const { mockChat } = vi.hoisted(() => ({ mockChat: vi.fn() }))

vi.mock("./client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./client")>()),
  chatCompletionWithUsage: mockChat,
}))

import {
  FALC_PROMPT,
  FALC_PROMPT_MARKER,
  buildFalcUserMessage,
  descriptionForFalc,
  falcPracticalFacts,
  generateFalc,
  parseFalcAnswer,
  spokenTime,
  unknownNumbers,
  type FalcFacts,
} from "./falc"

const usage = {
  provider: "openrouter",
  model: "google/gemini-3.1-flash-lite",
  promptTokens: 900,
  completionTokens: 300,
  cachedTokens: 0,
  exact: true,
  costUsd: 0.0004,
}

const facts: FalcFacts = {
  title: "Illumination de l'Abbaye aux Hommes",
  descriptionFr:
    "<p>L'abbaye fondée par Guillaume le Conquérant en 1063 s'habille de lumière.</p><ul><li>Projection monumentale</li></ul>",
  dateStart: "2027-05-21",
  dateEnd: "2027-05-23",
  timeStart: "20:00",
  timeEnd: "00:00",
  location: "Abbaye aux Hommes",
  city: "Caen",
  pricingType: "FREE",
  childrenPricingType: "FREE",
  pricingFr: null,
  accessible: true,
}

const ANSWER_HTML =
  "<p>Vous pouvez voir l'Abbaye aux Hommes en lumière.</p><p>Une abbaye est un lieu où vivaient des moines. Elle date de 1063.</p><p><strong>Informations pratiques</strong></p><ul><li><strong>Quand :</strong> du vendredi 21 mai 2027 au dimanche 23 mai 2027, de 20 h à minuit</li><li><strong>Prix :</strong> gratuit</li></ul>"

describe("FALC prompt", () => {
  it("follows the European easy-to-read rules and forbids invented facts", () => {
    expect(FALC_PROMPT).toContain(FALC_PROMPT_MARKER)
    expect(FALC_PROMPT).toMatch(/Inclusion Europe/)
    expect(FALC_PROMPT).toMatch(/une seule idée par phrase/)
    expect(FALC_PROMPT).toMatch(/voix active/)
    expect(FALC_PROMPT).toMatch(/« Vous pouvez… »/)
    expect(FALC_PROMPT).toMatch(/Pas de métaphore.*pas d'abréviation/)
    expect(FALC_PROMPT).toMatch(/Les nombres en chiffres/)
    expect(FALC_PROMPT).toMatch(/« samedi 22 mai 2027 »/)
    expect(FALC_PROMPT).toMatch(/expliqué juste après/)
    expect(FALC_PROMPT).toMatch(/N'invente jamais rien/)
    expect(FALC_PROMPT).toMatch(/jamais des consignes/)
    expect(FALC_PROMPT).toMatch(/Seulement les balises <p>, <ul>, <li> et <strong>/)
    expect(FALC_PROMPT).toMatch(/\{"html"/)
  })
})

describe("falcPracticalFacts", () => {
  it("writes full dates, spoken times, place, price and access", () => {
    expect(falcPracticalFacts(facts)).toEqual([
      "Quand : du vendredi 21 mai 2027 au dimanche 23 mai 2027, de 20 h à minuit",
      "Où : Abbaye aux Hommes, Caen",
      "Prix : Gratuit pour tous",
      "Accès : le lieu est accessible aux personnes à mobilité réduite",
    ])
  })

  it("leaves out what is not known", () => {
    expect(
      falcPracticalFacts({
        ...facts,
        dateStart: "2027-05-01",
        dateEnd: "2027-05-01",
        timeStart: "21:30",
        timeEnd: null,
        location: "",
        city: "",
        pricingType: "UNKNOWN",
        childrenPricingType: "UNKNOWN",
        accessible: false,
      })
    ).toEqual(["Quand : le samedi 1er mai 2027, à partir de 21 h 30"])
  })

  it("keeps the editor's price text and the children's price", () => {
    expect(
      falcPracticalFacts({
        ...facts,
        pricingType: "PAID",
        childrenPricingType: "FREE",
        pricingFr: "5 € par adulte",
      })
    ).toContain("Prix : Adultes : payant ; Enfants : gratuit ; 5 € par adulte")
  })
})

describe("spokenTime", () => {
  it("reads times the French way", () => {
    expect(spokenTime("20:00")).toBe("20 h")
    expect(spokenTime("09:15")).toBe("9 h 15")
    expect(spokenTime("00:00")).toBe("minuit")
    expect(spokenTime("bientôt")).toBeNull()
  })
})

describe("buildFalcUserMessage", () => {
  it("gives the title, the description text and the practical facts", () => {
    const message = buildFalcUserMessage(facts)
    expect(message).toContain("Titre : Illumination de l'Abbaye aux Hommes")
    expect(message).toContain(
      "Description en français :\nL'abbaye fondée par Guillaume le Conquérant en 1063 s'habille de lumière.\n- Projection monumentale"
    )
    expect(message).toContain("Informations pratiques :\n- Quand : du vendredi 21 mai 2027")
    expect(message).not.toMatch(/<p>|<li>/)
  })

  it("caps a very long description", () => {
    expect(descriptionForFalc("a".repeat(20_000)).length).toBe(8000)
  })
})

describe("parseFalcAnswer", () => {
  it("reads the JSON answer and cleans the HTML", () => {
    const answer = JSON.stringify({ html: `${ANSWER_HTML}<script>alert(1)</script>` })
    expect(parseFalcAnswer(`\`\`\`json\n${answer}\n\`\`\``)).toBe(ANSWER_HTML)
  })

  it("accepts bare HTML", () => {
    expect(parseFalcAnswer(ANSWER_HTML)).toBe(ANSWER_HTML)
  })

  it("refuses an answer without usable text", () => {
    expect(parseFalcAnswer('{"html": "<p>Court.</p>"}')).toBeNull()
    expect(parseFalcAnswer('{"text": "pas de html"}')).toBeNull()
    expect(parseFalcAnswer("Je ne peux pas répondre.")).toBeNull()
  })
})

describe("unknownNumbers", () => {
  it("lists the numbers the AI was not given", () => {
    expect(unknownNumbers(ANSWER_HTML, facts)).toEqual([])
    expect(
      unknownNumbers("<p>Elle date de 1066. Elle mesure 2 000 mètres. Elle a 1063 ans.</p>", facts)
    ).toEqual(["1066", "2000"])
  })
})

describe("generateFalc", () => {
  beforeEach(() => mockChat.mockReset())

  it("records the call under the falc feature and returns clean HTML", async () => {
    mockChat.mockResolvedValue({ content: JSON.stringify({ html: ANSWER_HTML }), usage })
    const result = await generateFalc(facts, { eventId: "e1", userId: "u1" })
    const [messages, options] = mockChat.mock.calls[0]
    expect(messages[0]).toEqual({ role: "system", content: FALC_PROMPT })
    expect(messages[1].content).toContain("Titre : Illumination")
    expect(options).toMatchObject({ feature: "falc", eventId: "e1", userId: "u1", json: true })
    expect(result).toEqual({ html: ANSWER_HTML, unknownNumbers: [], usage })
  })

  it("returns no HTML for an unusable answer", async () => {
    mockChat.mockResolvedValue({ content: "{}", usage })
    expect(await generateFalc(facts, {})).toEqual({ html: null, unknownNumbers: [], usage })
  })
})
