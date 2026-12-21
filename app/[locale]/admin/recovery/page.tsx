import Link from "next/link"
import { redirect } from "next/navigation"
import { getAuthenticatedUser } from "@/lib/rbac"
import { previewLegacyRecovery } from "@/lib/actions/recovery"
import { RecoveryForm } from "@/components/admin/recovery/recovery-form"
import { ADMIN_CHIP, ADMIN_CHIP_SELECTED, ADMIN_H1 } from "@/lib/ui/classes"
import { cn } from "@/lib/utils"

export const metadata = {
  title: "Sites à récupérer - Administration",
  robots: { index: false, follow: false },
}

// Reads the live v1 API on every visit: the list must reflect this database now.
export const dynamic = "force-dynamic"

const DEFAULT_YEAR = "2026"

type RecoveryPageProps = {
  params: Promise<{ locale: string }>
  searchParams: Promise<{ year?: string }>
}

const loadPreview = async (year: string) => {
  try {
    return { preview: await previewLegacyRecovery(year), error: null }
  } catch (error) {
    return {
      preview: null,
      error: error instanceof Error ? error.message : "Ancien site injoignable.",
    }
  }
}

const AdminRecoveryRoute = async ({ params, searchParams }: RecoveryPageProps) => {
  const { locale } = await params
  // Admins only: it creates events from another site's data.
  if ((await getAuthenticatedUser())?.role !== "ADMIN") redirect(`/${locale}/admin`)
  const { year: requested } = await searchParams
  const year = requested && /^\d{4}$/.test(requested) ? requested : DEFAULT_YEAR
  const { preview, error } = await loadPreview(year)
  const known = preview ? preview.knownById + preview.duplicates.length : 0

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className={ADMIN_H1}>Sites à récupérer</h1>
        <p className="text-muted-foreground max-w-3xl text-sm">
          Événements publiés sur l&apos;ancien site (pierresenlumieres.fr) qui manquent ici.
          L&apos;import crée des <strong className="text-foreground">brouillons</strong> à relire
          avant publication. Il ne modifie, ne dépublie et ne supprime aucun événement existant, et
          un site déjà présent n&apos;est jamais importé deux fois.
        </p>
      </div>

      {preview ? (
        <nav aria-label="Édition de l'ancien site" className="flex flex-wrap gap-2">
          {preview.years.map((value) => (
            <Link
              key={value}
              href={`/${locale}/admin/recovery?year=${value}`}
              aria-current={value === year ? "page" : undefined}
              className={cn(ADMIN_CHIP, value === year && ADMIN_CHIP_SELECTED)}
            >
              {value}
            </Link>
          ))}
        </nav>
      ) : null}

      {error ? (
        <p role="alert" className="rounded-md border border-red-500/40 bg-red-500/10 p-4 text-sm">
          Impossible de lire l&apos;ancien site : {error}
        </p>
      ) : null}

      {preview ? (
        <>
          <dl className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-lg border border-white/10 bg-white/5 p-4">
              <dt className="text-muted-foreground text-sm">Publiés sur l&apos;ancien site</dt>
              <dd className="text-foreground text-2xl font-semibold">{preview.total}</dd>
            </div>
            <div className="rounded-lg border border-white/10 bg-white/5 p-4">
              <dt className="text-muted-foreground text-sm">Déjà présents ici</dt>
              <dd className="text-foreground text-2xl font-semibold">{known}</dd>
            </div>
            <div className="rounded-lg border border-amber-500/40 bg-white/5 p-4">
              <dt className="text-muted-foreground text-sm">À récupérer</dt>
              <dd data-testid="recovery-missing" className="text-foreground text-2xl font-semibold">
                {preview.planned.length}
              </dd>
            </div>
          </dl>
          <RecoveryForm
            key={year}
            year={year}
            planned={preview.planned}
            duplicates={preview.duplicates}
          />
        </>
      ) : null}
    </div>
  )
}

export default AdminRecoveryRoute
