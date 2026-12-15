/** Every place the app calls the AI, as recorded in the usage register. */
export const AI_FEATURES = {
  translation: "Traduction FR → EN",
  "import-correction": "Correction des textes importés",
  "spelling-review": "Orthographe après validation",
  "review-moderation": "Modération des avis",
  "seo-check": "Vérification SEO",
  "accessibility-check": "Vérification accessibilité",
  "spelling-check": "Vérification orthographe (éditeur)",
  "alt-text": "Textes alternatifs",
  "quality-agent": "Assistant qualité",
  falc: "Version FALC (facile à lire)",
} as const

export type AiFeature = keyof typeof AI_FEATURES

export const featureLabel = (feature: string) => AI_FEATURES[feature as AiFeature] ?? feature
