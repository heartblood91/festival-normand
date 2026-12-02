// A stand-in for the old site's public Directus API (pierresenlumieres.fr/backend),
// so e2e runs of "Sites à récupérer" never call the live site. Start it, then
// start the app with LEGACY_API_URL=http://127.0.0.1:<port>
//
//   node e2e/helpers/mock-legacy-api.mjs [port]
//
// Two 2026 sites at the chapel of e2e/recovery.spec.ts: a visit the matcher takes
// for the spec's local event, and a concert at the same place it must not. Filler
// sites elsewhere push the list past one batch.
import { createServer } from "node:http"
import { LEGACY_FILLER_SITES, LEGACY_PLACE, LEGACY_SITES } from "./mock-answers.mjs"

const port = Number(process.argv[2] ?? 4012)

const record = ({ id, title, category, place = LEGACY_PLACE }) => ({
  id: `mock-${id}`,
  status: "published",
  title,
  description: `${title}, à la lueur des lanternes.`,
  raison_social: "Mairie",
  departement: "Manche",
  categories: [category],
  datehorairess: [
    {
      Datedebut: `${LEGACY_PLACE.day}T00:00:00`,
      Datefin: `${LEGACY_PLACE.day}T00:00:00`,
      Heureouvert1: "20:30:00",
      Heurefermeture1: "22:30:00",
    },
  ],
  lieu_principaux: [
    { Lieuprincipal: place.city.toUpperCase(), Adresse1: "Chapelle", Codepostal: "50270" },
  ],
  organismes: [],
  // Contacts as the old site holds them: a bare domain and two emails.
  contacts: [{ mail: "a@example.org; b@example.org", web: "example.org", tel: null }],
  tarifs: [{ Intituletarifs: "Gratuit" }],
  geo: { type: "Point", coordinates: [place.longitude, place.latitude] },
  photos: [],
  syndic_object_id: id,
})

createServer((request, response) => {
  // Readiness probe of the Playwright webServer entry.
  if (request.method === "GET" && request.url === "/health") {
    response.writeHead(200).end("ok")
    return
  }
  const url = new URL(request.url ?? "/", "http://localhost")
  if (request.method !== "GET" || url.pathname !== "/items/evenements") {
    response.writeHead(404).end()
    return
  }
  const offset = Number(url.searchParams.get("offset") ?? 0)
  const data = offset === 0 ? [...LEGACY_SITES, ...LEGACY_FILLER_SITES].map(record) : []
  response.writeHead(200, { "content-type": "application/json" })
  response.end(JSON.stringify({ data }))
}).listen(port, "127.0.0.1")
