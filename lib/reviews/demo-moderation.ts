import type { ModerationCategory, ModerationVerdict } from "@/lib/ai/moderate-review"
import { containsContactData } from "@/lib/reviews/auto-moderation"

export const DEMO_MODEL = "simulation"

type ReviewText = { authorName: string; rating: number; comment: string }

const plain = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()

const ADVERTISING =
  /\b(promo(tion)?s?|bitcoins?|cryptos?|casino|code promo|gagnez|cliquez|achetez)\b/
const INSULTS =
  /\b(connard|connasse|conne?s?|idiote?s?|imbeciles?|debiles?|cretins?|abrutie?s?|merde|encule|salope?s?|batard|nuls? a chier|ta gueule)\b/
const ADDRESS = /\b\d{1,4}\s*(bis|ter)?,?\s+(rue|avenue|boulevard|impasse|chemin|allee)\b/
const POLITICS =
  /\b(votez|elections?|candidate?s?|parti politique|depute|municipales|presidentielle)\b/
const TARGETS_SOMEONE =
  /\b(le|la|les|un|une) (guide|benevoles?|organisat(eur|rice)s?|maire|proprietaires?|responsables?)\b/
const COMPLAINT =
  /\b(desagreables?|incompetente?s?|impolie?s?|honteu(x|se)|scandaleu(x|se)|inadmissibles?|arnaque|decue?s?|nulle?s?|mauvaise?s?|horribles?|catastroph\w+)\b/
const PRAISE =
  /\b(magnifiques?|superbes?|merveilleu(x|se)|excellente?s?|geniale?s?|adore|bravo|parfaite?s?)\b/

const answer = (
  verdict: ModerationVerdict["verdict"],
  reason: string,
  confidence: number,
  category: ModerationCategory | null = null
): ModerationVerdict => ({ verdict, reason, confidence, category, model: DEMO_MODEL })

/**
 * Stands in for the AI on a demo site without an AI key, so a posted review shows the
 * three outcomes. A few keywords only: never a substitute for the model on the real site.
 */
export const simulateModeration = ({
  authorName,
  rating,
  comment,
}: ReviewText): ModerationVerdict => {
  const raw = `${authorName}\n${comment}`
  const text = plain(raw)
  if (containsContactData(raw)) {
    return answer(
      "reject",
      "Contient un lien, une adresse e-mail ou un numéro de téléphone.",
      0.97,
      "spam"
    )
  }
  if (ADVERTISING.test(text)) {
    return answer("reject", "Ressemble à de la publicité.", 0.95, "spam")
  }
  if (INSULTS.test(text)) return answer("reject", "Contient une insulte.", 0.96, "abuse")
  if (ADDRESS.test(text)) {
    return answer("reject", "Contient une adresse postale.", 0.94, "personal-data")
  }
  if (POLITICS.test(text)) return answer("doubt", "Le texte aborde un sujet politique.", 0.6)
  if (TARGETS_SOMEONE.test(text) && COMPLAINT.test(text)) {
    return answer("doubt", "Critique vive qui vise une personne.", 0.6)
  }
  const contradicts =
    (rating <= 2 && PRAISE.test(text) && !COMPLAINT.test(text)) ||
    (rating >= 4 && COMPLAINT.test(text) && !PRAISE.test(text))
  if (contradicts) return answer("doubt", "La note ne correspond pas au ton du texte.", 0.6)
  return answer("approve", "Avis courtois, en rapport avec la visite.", 0.97)
}
