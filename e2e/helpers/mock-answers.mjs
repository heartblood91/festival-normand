// Fixed answers of e2e/helpers/mock-openrouter.mjs and mock-legacy-api.mjs,
// importable by the specs without starting the servers.

export const SPELLING_FIXES = { chateau: "château", Chateau: "Château", batiment: "bâtiment" }

export const MOCK_ALT = {
  fr: "Façade de pierre illuminée de nuit par des projections dorées",
  en: "Stone facade lit at night by golden projections",
}

// Words a review comment carries to get a clear verdict from the moderation mock.
export const REVIEW_MARKERS = { approve: "[e2e-ia-publie]", spam: "[e2e-ia-spam]" }

// The chapel of e2e/helpers/mock-legacy-api.mjs (old site) and e2e/recovery.spec.ts.
export const LEGACY_PLACE = {
  city: "Barneville-Carteret",
  latitude: 49.3842,
  longitude: -1.7623,
  day: "2026-06-06",
}

export const LEGACY_SITES = [
  { id: "E2ELEGVISIT", title: "Visite de la chapelle Saint-Germain", category: "Visite" },
  {
    id: "E2ELEGCONCERT",
    title: "Concert du chœur à la chapelle Saint-Germain",
    category: "Animation",
  },
]
