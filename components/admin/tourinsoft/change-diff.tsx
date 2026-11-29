import { diffWords, EMPTY_VALUE, formatChangeValue } from "@/lib/tourinsoft/change-display"
import { cn } from "@/lib/utils"

type ChangeDiffProps = {
  field: string
  previousValue: string | null
  editorValue: string | null
  upstreamValue: string | null
}

// Free-text fields read better as a word diff; the others are short values.
const TEXT_FIELDS = new Set(["titleFr", "descriptionFr", "location", "pricingFr", "organizer"])

const ValueBox = ({
  title,
  value,
  tone,
}: {
  title: string
  value: string
  tone: "editor" | "upstream"
}) => (
  <div
    className={cn(
      "rounded-lg border p-3",
      tone === "editor"
        ? "border-white/10 bg-white/[0.03]"
        : "border-violet-500/30 bg-violet-500/10"
    )}
  >
    <p className="text-muted-foreground text-xs font-medium tracking-wide uppercase">{title}</p>
    <p
      className={cn(
        "mt-1 max-h-48 overflow-y-auto text-sm break-words whitespace-pre-line",
        value === EMPTY_VALUE ? "text-muted-foreground italic" : "text-white"
      )}
    >
      {value}
    </p>
  </div>
)

/** The editor's value next to the new Tourinsoft one, with a word diff for texts. */
export const ChangeDiff = ({
  field,
  previousValue,
  editorValue,
  upstreamValue,
}: ChangeDiffProps) => {
  const editor = formatChangeValue(field, editorValue)
  const upstream = formatChangeValue(field, upstreamValue)
  const parts =
    TEXT_FIELDS.has(field) && editorValue && upstreamValue ? diffWords(editor, upstream) : null
  return (
    <div className="space-y-3">
      {parts && (
        <div>
          <p className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
            Différences
          </p>
          <p className="mt-1 max-h-48 overflow-y-auto rounded-lg border border-white/10 bg-black/20 p-3 text-sm break-words whitespace-pre-line text-white/90">
            {parts.map((part, index) =>
              part.kind === "removed" ? (
                <del
                  key={index}
                  className="rounded bg-red-500/20 px-0.5 text-red-200 decoration-red-300"
                >
                  <span className="sr-only">[retiré : </span>
                  {part.text}
                  <span className="sr-only">]</span>
                </del>
              ) : part.kind === "added" ? (
                <ins
                  key={index}
                  className="rounded bg-emerald-500/20 px-0.5 text-emerald-200 no-underline"
                >
                  <span className="sr-only">[ajouté : </span>
                  {part.text}
                  <span className="sr-only">]</span>
                </ins>
              ) : (
                <span key={index}>{part.text}</span>
              )
            )}
          </p>
          <p className="text-muted-foreground mt-1 text-xs">
            <span className="text-red-200 line-through">Barré</span> : retiré par Tourinsoft ·{" "}
            <span className="text-emerald-200">surligné</span> : ajouté par Tourinsoft
          </p>
        </div>
      )}
      <div className="grid gap-3 md:grid-cols-2">
        <ValueBox title="Version de l'éditeur (en ligne)" value={editor} tone="editor" />
        <ValueBox title="Nouvelle version Tourinsoft" value={upstream} tone="upstream" />
      </div>
      {previousValue !== null && (
        <p className="text-muted-foreground text-xs">
          Ancienne valeur Tourinsoft : {formatChangeValue(field, previousValue)}
        </p>
      )}
    </div>
  )
}
