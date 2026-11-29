// A stand-in for OpenRouter's chat completions, for e2e runs of the quality
// assistant. Start it, then start the app with
//   OPENROUTER_BASE_URL=http://127.0.0.1:<port> OPENROUTER_API_KEY=test
//
//   node e2e/helpers/mock-openrouter.mjs [port]
//
// Every answer quotes the sheet written by e2e/quality-assistant.spec.ts; the
// app keeps only the fields it asked for and the quotes it finds in the sheet.
// Other AI calls (publish review, translation) get a 503, as during an
// OpenRouter outage, so the other specs can share the server.
import { createServer } from "node:http"

const port = Number(process.argv[2] ?? 4011)

// Written in the quality assistant's request (lib/quality/agent/ai.ts).
const QUALITY_PROMPT_MARKER = "Champs à trouver"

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
  if (request.method !== "POST" || !request.url?.endsWith("/chat/completions")) {
    response.writeHead(404).end()
    return
  }
  const chunks = []
  request.on("data", (chunk) => chunks.push(chunk))
  request.on("end", () => {
    if (!Buffer.concat(chunks).toString("utf8").includes(QUALITY_PROMPT_MARKER)) {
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
