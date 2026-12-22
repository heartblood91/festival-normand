export type DemoOutcome = "published" | "refused" | "waiting"

/** Texts to paste in the demo review form, one per outcome (checked by the tests). */
export const DEMO_REVIEW_EXAMPLES: { outcome: DemoOutcome; rating: number; comment: string }[] = [
  {
    outcome: "published",
    rating: 5,
    comment:
      "Une très belle soirée, les bougies dans la nef étaient magnifiques. Merci aux bénévoles !",
  },
  {
    outcome: "refused",
    rating: 5,
    comment: "Gagnez un séjour gratuit en Normandie, cliquez vite sur www.exemple-pub.com",
  },
  {
    outcome: "waiting",
    rating: 1,
    comment: "Le guide était désagréable et n'a répondu à aucune de nos questions.",
  },
]
