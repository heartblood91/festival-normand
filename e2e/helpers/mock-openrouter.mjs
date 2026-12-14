// A stand-in for OpenRouter's chat completions, for e2e runs of the quality
// assistant. Start it, then start the app with
//   OPENROUTER_BASE_URL=http://127.0.0.1:<port> OPENROUTER_API_KEY=test
//
//   node e2e/helpers/mock-openrouter.mjs [port]
//
// Every answer quotes the sheet written by e2e/quality-assistant.spec.ts; the
// app keeps only the fields it asked for and the quotes it finds in the sheet.
// Image descriptions (alt texts) get a fixed FR/EN text, or a 422 when the page
// context contains ALT_FAILURE_MARKER. The spelling review fixes the words of
// SPELLING_FIXES in the texts it gets. Review moderation follows the markers of
// REVIEW_MARKERS in the comment and doubts otherwise. Easy-to-read (FALC)
// requests get MOCK_FALC. Other AI calls (publish
// review, translation) get a 503, as during an OpenRouter outage, so the other
// specs can share the server.
import { createServer } from "node:http"
import { MOCK_ALT, MOCK_FALC, REVIEW_MARKERS, SPELLING_FIXES } from "./mock-answers.mjs"

const port = Number(process.argv[2] ?? 4011)

// Written in the quality assistant's request (lib/quality/agent/ai.ts).
const QUALITY_PROMPT_MARKER = "Champs à trouver"
// Written in the alt text request (lib/ai/alt-text.ts).
const ALT_PROMPT_MARKER = "textes alternatifs d'une image"
const ALT_FAILURE_MARKER = "[alt-ko]"
// Written in the spelling review request (lib/ai/spelling.ts).
const SPELLING_PROMPT_MARKER = "rédigés par un éditeur"
// Written in the review moderation request (lib/ai/moderate-review.ts).
const MODERATION_PROMPT_MARKER = "Tu modères les avis de visiteurs"
// Written in the easy-to-read request (lib/ai/falc.ts).
const FALC_PROMPT_MARKER = "facile à lire et à comprendre"

const fixSpelling = (text) =>
  Object.entries(SPELLING_FIXES).reduce(
    (fixed, [wrong, right]) =>
      fixed.replace(new RegExp(`(?<!\\p{L})${wrong}(?!\\p{L})`, "gu"), right),
    text
  )

const spellingAnswer = (body) => {
  const { messages } = JSON.parse(body)
  const { title, description } = JSON.parse(messages.at(-1).content)
  return { title: fixSpelling(title), description: fixSpelling(description) }
}

const moderationAnswer = (body) => {
  const { messages } = JSON.parse(body)
  const { comment } = JSON.parse(messages.at(-1).content)
  if (comment.includes(REVIEW_MARKERS.approve)) {
    return { verdict: "approve", confidence: 0.96, reason: "Avis courtois sur la visite." }
  }
  if (comment.includes(REVIEW_MARKERS.spam)) {
    return { verdict: "reject", category: "spam", confidence: 0.97, reason: "Publicité." }
  }
  return { verdict: "doubt", confidence: 0.5, reason: "Ton ambigu, à relire." }
}

const ANSWER = {
  proposals: [
    {
      field: "timeStart",
      value: "20:30",
      source: "fiche",
      quote: "Rendez-vous à 20h30 devant le portail",
      confidence: 0.9,
      rationale: "La description donne l'heure du rendez-vous.",
    },
    {
      field: "email",
      value: "visites@abbaye-e2e.fr",
      source: "fiche",
      quote: "Réservation : visites@abbaye-e2e.fr",
      confidence: 0.85,
      rationale: "Adresse de réservation citée dans la description.",
    },
    // Not in the sheet: the app must drop it.
    {
      field: "phone",
      value: "02 31 00 00 00",
      source: "fiche",
      quote: "Téléphone : 02 31 00 00 00",
      confidence: 0.9,
    },
  ],
  notFound: ["descriptionFr", "website"],
}

createServer((request, response) => {
  // Readiness probe of the Playwright webServer entry.
  if (request.method === "GET" && request.url === "/health") {
    response.writeHead(200).end("ok")
    return
  }
  if (request.method !== "POST" || !request.url?.endsWith("/chat/completions")) {
    response.writeHead(404).end()
    return
  }
  const chunks = []
  request.on("data", (chunk) => chunks.push(chunk))
  request.on("end", () => {
    const body = Buffer.concat(chunks).toString("utf8")
    if (body.includes(ALT_PROMPT_MARKER)) {
      if (body.includes(ALT_FAILURE_MARKER)) {
        response.writeHead(422).end()
        return
      }
      response.writeHead(200, { "Content-Type": "application/json" })
      response.end(
        JSON.stringify({
          model: "mock/alt-text",
          choices: [{ message: { content: JSON.stringify(MOCK_ALT) } }],
          usage: { prompt_tokens: 850, completion_tokens: 60, cost: 0.0004 },
        })
      )
      return
    }
    if (body.includes(SPELLING_PROMPT_MARKER)) {
      response.writeHead(200, { "Content-Type": "application/json" })
      response.end(
        JSON.stringify({
          model: "mock/spelling",
          choices: [{ message: { content: JSON.stringify(spellingAnswer(body)) } }],
          usage: { prompt_tokens: 420, completion_tokens: 90, cost: 0.0002 },
        })
      )
      return
    }
    if (body.includes(FALC_PROMPT_MARKER)) {
      response.writeHead(200, { "Content-Type": "application/json" })
      response.end(
        JSON.stringify({
          model: "mock/falc",
          choices: [{ message: { content: JSON.stringify({ html: MOCK_FALC.html }) } }],
          usage: { prompt_tokens: 900, completion_tokens: 120, cost: 0.0003 },
        })
      )
      return
    }
    if (body.includes(MODERATION_PROMPT_MARKER)) {
      response.writeHead(200, { "Content-Type": "application/json" })
      response.end(
        JSON.stringify({
          model: "mock/review-moderation",
          choices: [{ message: { content: JSON.stringify(moderationAnswer(body)) } }],
          usage: { prompt_tokens: 380, completion_tokens: 40, cost: 0.0001 },
        })
      )
      return
    }
    if (!body.includes(QUALITY_PROMPT_MARKER)) {
      response.writeHead(503).end()
      return
    }
    response.writeHead(200, { "Content-Type": "application/json" })
    response.end(
      JSON.stringify({
        model: "mock/quality-assistant",
        choices: [{ message: { content: JSON.stringify(ANSWER) } }],
        usage: { prompt_tokens: 1200, completion_tokens: 150, cost: 0.0012 },
      })
    )
  })
}).listen(port, "127.0.0.1", () => {
  process.stdout.write(`Mock OpenRouter on http://127.0.0.1:${port}\n`)
})
