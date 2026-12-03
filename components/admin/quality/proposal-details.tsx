import { ExternalLink } from "lucide-react"
import {
  confidenceLabel,
  formatProposalValue,
  isWebSource,
  PROPOSAL_FIELD_LABELS,
  isProposalField,
} from "@/lib/quality/agent/targets"
import { cn } from "@/lib/utils"

export type ProposalDetailsData = {
  field: string
  value: string | null
  valueEn: string | null
  source: string
  sourceQuote: string | null
  confidence: number
  rationale: string | null
  model: string | null
}

export const proposalFieldLabel = (field: string) =>
  isProposalField(field) ? PROPOSAL_FIELD_LABELS[field] : field

const CONFIDENCE_CLASS: Record<string, string> = {
  élevée: "border-emerald-500/40 bg-emerald-500/10 text-emerald-200",
  moyenne: "border-amber-500/40 bg-amber-500/10 text-amber-200",
  faible: "border-rose-500/40 bg-rose-500/10 text-rose-200",
}

/** A source shown as a link when it is a web page, as its name otherwise. */
export const ProposalSource = ({ source }: { source: string }) =>
  isWebSource(source) ? (
    <a
      href={source}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex min-h-11 items-center gap-1 break-all text-amber-300 underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-amber-500/60 focus-visible:outline-none"
    >
      {source}
      <ExternalLink className="size-3.5 shrink-0" aria-hidden="true" />
      <span className="sr-only"> (nouvel onglet)</span>
    </a>
  ) : (
    <span className="text-white">{source}</span>
  )

/** What the assistant proposes, where it read it and how sure it is. */
export const ProposalDetails = ({ proposal }: { proposal: ProposalDetailsData }) => {
  const level = confidenceLabel(proposal.confidence)
  const long = proposal.field === "descriptionFr"
  return (
    <div className="space-y-2 text-sm">
      <div className={cn("text-white", long && "max-h-48 overflow-y-auto whitespace-pre-line")}>
        {long ? (
          formatProposalValue(proposal.field, proposal.value)
        ) : (
          <span className="font-medium">
            « {formatProposalValue(proposal.field, proposal.value)} »
          </span>
        )}
      </div>
      {proposal.valueEn && (
        <p className="text-muted-foreground">
          <span lang="en">EN : « {proposal.valueEn} »</span>
        </p>
      )}
      <dl className="grid gap-x-3 gap-y-1 md:grid-cols-[auto_1fr]">
        <dt className="text-muted-foreground">Source</dt>
        <dd className="min-w-0">
          <ProposalSource source={proposal.source} />
        </dd>
        {proposal.sourceQuote && (
          <>
            <dt className="text-muted-foreground">Extrait</dt>
            <dd>
              <blockquote className="border-l-2 border-amber-500/40 pl-2 text-white/80 italic">
                « {proposal.sourceQuote} »
              </blockquote>
            </dd>
          </>
        )}
        <dt className="text-muted-foreground">Confiance</dt>
        <dd>
          <span className={cn("rounded-full border px-2 py-0.5 text-xs", CONFIDENCE_CLASS[level])}>
            {level} ({Math.round(proposal.confidence * 100)} %)
          </span>
        </dd>
        {proposal.rationale && (
          <>
            <dt className="text-muted-foreground">Pourquoi</dt>
            <dd className="text-white/80">{proposal.rationale}</dd>
          </>
        )}
        {proposal.model && (
          <>
            <dt className="text-muted-foreground">Modèle</dt>
            <dd className="text-white/60">{proposal.model}</dd>
          </>
        )}
      </dl>
    </div>
  )
}
