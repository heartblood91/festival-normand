import { RefreshCw } from "lucide-react"
import { syncedFieldsSummary } from "@/lib/tourinsoft/synced-fields"

type TourinsoftBannerProps = {
  updatedAt: Date | null
  /** First editor action on the event: from then on every Tourinsoft change waits. */
  humanActionAt: Date | null
  source?: { title: string | null; description: string | null; correctedAt: Date | null }
}

const formatDate = (date: Date) =>
  new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeZone: "Europe/Paris" }).format(date)

/** Tells editors which fields the next Tourinsoft update changes, and which stay theirs. */
export const TourinsoftBanner = ({ updatedAt, humanActionAt, source }: TourinsoftBannerProps) => (
  <section
    aria-labelledby="tourinsoft-banner-title"
    className="rounded-lg border border-violet-500/30 bg-violet-500/10 p-4 text-sm text-violet-100"
  >
    <h2 id="tourinsoft-banner-title" className="flex items-center gap-2 font-semibold text-white">
      <RefreshCw className="size-4 text-violet-300" aria-hidden="true" />
      Fiche synchronisée depuis Tourinsoft
    </h2>
    <p className="mt-1">
      {updatedAt ? `Dernière mise à jour Tourinsoft : ${formatDate(new Date(updatedAt))}. ` : ""}
      {humanActionAt
        ? `Un éditeur est intervenu sur cette fiche le ${formatDate(new Date(humanActionAt))} : quand elle change dans Tourinsoft, plus rien n'est remplacé automatiquement. Chaque nouvelle valeur (textes, dates, tarifs, catégorie, photos…) vous est proposée et vous choisissez de l'accepter ou de garder la version actuelle.`
        : "Tant qu'aucun éditeur n'est intervenu sur cette fiche, la synchronisation applique directement les changements Tourinsoft. Dès la première action (modification, publication, choix d'un tarif, décision sur une proposition…), chaque nouvelle valeur Tourinsoft vous sera proposée au lieu d'être appliquée."}{" "}
      La publication, la mise en avant, l&apos;accessibilité et les textes alternatifs restent les
      vôtres.
    </p>
    <details className="mt-2">
      <summary className="min-h-11 cursor-pointer content-center text-violet-300 underline-offset-4 hover:underline">
        Champs suivis par la synchronisation
      </summary>
      <p className="mt-1 text-violet-200">
        {syncedFieldsSummary()}. Les traductions anglaises de ces champs sont refaites quand le
        français change.
      </p>
    </details>
    {source?.title && (
      <details className="mt-2">
        <summary className="min-h-11 cursor-pointer content-center text-violet-300 underline-offset-4 hover:underline">
          Texte d&apos;origine importé
        </summary>
        <p className="mt-1 text-violet-200">
          {source.correctedAt
            ? `Le titre et la description affichés ont été relus par l'IA le ${formatDate(new Date(source.correctedAt))} (orthographe, majuscules, typographie). Voici le texte reçu :`
            : "Ce texte n'a pas encore été relu par l'IA. Voici le texte reçu :"}
        </p>
        <div className="mt-2 rounded-md border border-violet-500/20 bg-black/20 p-3 text-violet-100">
          <p className="font-semibold">{source.title}</p>
          {source.description && <p className="mt-2 whitespace-pre-line">{source.description}</p>}
        </div>
      </details>
    )}
  </section>
)
