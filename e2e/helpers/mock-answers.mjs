// Fixed answers of e2e/helpers/mock-openrouter.mjs, importable by the specs
// without starting the server.

export const SPELLING_FIXES = { chateau: "château", Chateau: "Château", batiment: "bâtiment" }

export const MOCK_ALT = {
  fr: "Façade de pierre illuminée de nuit par des projections dorées",
  en: "Stone facade lit at night by golden projections",
}

// Words a review comment carries to get a clear verdict from the moderation mock.
export const REVIEW_MARKERS = { approve: "[e2e-ia-publie]", spam: "[e2e-ia-spam]" }
