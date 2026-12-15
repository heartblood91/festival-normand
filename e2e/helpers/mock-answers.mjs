// Fixed answers of e2e/helpers/mock-openrouter.mjs and mock-legacy-api.mjs,
// importable by the specs without starting the servers.

export const SPELLING_FIXES = { chateau: "château", Chateau: "Château", batiment: "bâtiment" }

export const MOCK_ALT = {
  fr: "Façade de pierre illuminée de nuit par des projections dorées",
  en: "Stone facade lit at night by golden projections",
}

// Easy-to-read (FALC) version of any event; `sentence` identifies it on the page.
export const MOCK_FALC = {
  sentence: "Vous pouvez visiter le lieu avec un guide.",
  html:
    "<p>Le soir, des lumières éclairent le monument.</p>" +
    "<p>Vous pouvez visiter le lieu avec un guide.</p>" +
    "<p><strong>Informations pratiques</strong></p>" +
    "<ul><li><strong>Prix :</strong> gratuit</li></ul>",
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

// More sites than one recovery batch (20) holds, each alone at its own place, so the
// list always exceeds the cap. Their ids never match a seeded event.
export const LEGACY_FILLER_SITES = Array.from({ length: 22 }, (_, index) => ({
  id: `E2ELEGFILLER${String(index + 1).padStart(2, "0")}`,
  title: `Lanterne témoin numéro ${index + 1}`,
  category: "Illumination",
  place: {
    city: `Hameau Témoin ${index + 1}`,
    latitude: 48.95 + index * 0.01,
    longitude: -0.9,
  },
}))
