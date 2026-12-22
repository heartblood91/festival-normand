import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { ArrowRight } from "lucide-react"
import { Link } from "@/lib/i18n/routing"
import { DEMO_FEATURES } from "@/lib/demo/features"
import { isDemoSite } from "@/lib/demo/site"
import { cn } from "@/lib/utils"
import { BUTTON_QUIET, CONTAINER, HEADING_2 } from "@/lib/ui/classes"

export const dynamic = "force-dynamic"

export const metadata: Metadata = { title: "Démonstration des nouveautés" }

const DemoPage = () => {
  if (!isDemoSite()) notFound()

  return (
    <div className={cn(CONTAINER, "py-12 md:py-16")}>
      <h1 className="text-foreground font-display text-4xl font-medium text-balance md:text-5xl">
        Les nouveautés à essayer
      </h1>
      <p className="text-ed-bone text-ev-body mt-4 max-w-3xl text-pretty">
        Ce site est une copie réservée aux essais : clique, écris et envoie sans crainte, rien ne
        touche le vrai site. Les lieux, les avis et les associations de la démonstration sont
        inventés.
      </p>
      <p className="text-ed-bone text-ev-body mt-2 max-w-3xl text-pretty">
        Les liens marqués « compte » demandent un compte de l&apos;équipe.{" "}
        <Link
          href="/admin/login"
          className="text-primary font-semibold underline-offset-4 hover:underline"
        >
          Se connecter
        </Link>
      </p>

      <div className="border-primary/15 divide-primary/15 mt-10 divide-y border-y">
        {DEMO_FEATURES.map(({ title, text, when, links }) => (
          <section key={title} className="grid gap-x-12 gap-y-4 py-8 lg:grid-cols-[3fr_2fr]">
            <div>
              <h2 className={HEADING_2}>{title}</h2>
              <p className="text-ed-bone text-ev-body mt-3 text-pretty">{text}</p>
              <p className="text-ed-mute text-ev-meta mt-2">Sur le vrai site : {when}</p>
            </div>
            <ul className="lg:pt-1">
              {links.map(({ label, href, account }) => (
                <li key={href}>
                  <Link href={href} prefetch={false} className={BUTTON_QUIET}>
                    {label}
                    {account ? (
                      <span className="text-ed-mute text-ev-label font-normal">(compte)</span>
                    ) : null}
                    <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  )
}

export default DemoPage
