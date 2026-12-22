import { describe, expect, it } from "vitest"
import { DEMO_REVIEW_EXAMPLES } from "@/lib/demo/review-examples"
import { autoDecision } from "./auto-moderation"
import { simulateModeration } from "./demo-moderation"

const decide = (comment: string, rating = 5, authorName = "Camille") => {
  const review = { authorName, rating, comment }
  return autoDecision(review, simulateModeration(review))
}

describe("simulateModeration", () => {
  it.each(DEMO_REVIEW_EXAMPLES)("gives the announced outcome: $outcome ($rating)", (example) => {
    const expected = { published: "APPROVED", refused: "REJECTED", waiting: null }[example.outcome]
    expect(decide(example.comment, example.rating)).toBe(expected)
  })

  it.each([
    ["Très belle soirée, merci aux bénévoles.", 5],
    ["Un peu trop de monde et peu de places pour se garer, mais l'accueil était bon.", 3],
    ["Visite très courte, je m'attendais à mieux.", 2],
    ["Le concert dans l'église était magnifique, on en veut encore.", 5],
    ["Lovely evening, the candles made the abbey glow.", 5],
  ])("publishes a polite review: %s", (comment, rating) => {
    expect(decide(comment, rating)).toBe("APPROVED")
  })

  it.each([
    "Écrivez-moi à camille@example.org pour les photos.",
    "Appelez le 06 12 34 56 78 pour une visite privée.",
    "Quelle bande d'imbéciles à l'entrée.",
    "La gardienne habite 12 rue des Lilas.",
  ])("refuses: %s", (comment) => {
    expect(decide(comment)).toBe("REJECTED")
  })

  it("leaves a rating that contradicts the text to the team", () => {
    expect(decide("Superbe, vraiment magnifique.", 1)).toBeNull()
  })
})
