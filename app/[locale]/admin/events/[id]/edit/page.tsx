import { headers } from "next/headers"
import { redirect, notFound } from "next/navigation"
import { auth } from "@/lib/auth"
import { getAdminEventById } from "@/lib/actions/events"
import { getThemeOptions } from "@/lib/actions/themes"
import { getFundraisingSuggestions } from "@/lib/actions/fundraising"
import { EventForm } from "@/components/admin/events/event-form"
import { EventCommunityCard } from "@/components/admin/events/event-community-card"
import { getEventCommunity } from "@/lib/actions/community"
import { getEventQualityIssues } from "@/lib/actions/quality"
import { getEventTourinsoftChanges } from "@/lib/actions/tourinsoft-changes"
import { getAgentSettings, getEventProposals } from "@/lib/actions/quality-agent"

export const metadata = {
  title: "Modifier l'événement - Administration",
  robots: { index: false, follow: false },
}

type Props = {
  params: Promise<{ id: string }>
}

const EditEventRoute = async ({ params }: Props) => {
  const session = await auth.api.getSession({
    headers: await headers(),
  })

  if (!session) {
    redirect("/admin/login")
  }

  const { id } = await params
  const [
    event,
    themes,
    fundraisingSuggestions,
    community,
    qualityIssues,
    tourinsoftChanges,
    proposals,
    agentSettings,
  ] = await Promise.all([
    getAdminEventById(id),
    getThemeOptions(),
    getFundraisingSuggestions(id),
    getEventCommunity(id),
    getEventQualityIssues(id),
    getEventTourinsoftChanges(id),
    getEventProposals(id),
    getAgentSettings(),
  ])

  if (!event || !community) {
    notFound()
  }

  return (
    <div className="mx-auto w-full max-w-4xl">
      <h1 className="mb-6 font-serif text-2xl font-bold text-amber-500">
        Modifier l&apos;événement
      </h1>
      {/* Accepting a Tourinsoft value changes the event: remount to show it. */}
      <EventForm
        key={event.updatedAt.toISOString()}
        event={event}
        themes={themes}
        fundraisingSuggestions={fundraisingSuggestions}
        qualityIssues={qualityIssues}
        tourinsoftChanges={tourinsoftChanges}
        proposals={proposals}
        agentSettings={agentSettings}
      />
      <EventCommunityCard eventId={event.id} community={community} />
    </div>
  )
}

export default EditEventRoute
