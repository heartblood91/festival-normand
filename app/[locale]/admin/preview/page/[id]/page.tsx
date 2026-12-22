import type { Locale } from "@/lib/i18n/config"
import { notFound } from "next/navigation"
import { prisma } from "@/lib/prisma"
import { localizeEntity } from "@/lib/i18n/db"
import { PreviewBar } from "@/components/admin/preview-bar"
import { ClassicPage } from "@/components/editorial/classic-page"
import { requireAdminPage } from "@/lib/rbac"

type PagePreviewPageProps = {
  params: Promise<{ locale: string; id: string }>
}

const PagePreviewPage = async ({ params }: PagePreviewPageProps) => {
  await requireAdminPage()
  const { locale, id } = (await params) as { locale: Locale; id: string }

  const rawPage = await prisma.page.findUnique({
    where: { id },
  })

  if (!rawPage) {
    notFound()
  }

  const page = localizeEntity(rawPage, locale, ["title", "content"])

  // Same shell as the public page, inside the editorial palette the public layout applies.
  return (
    <div className="editorial bg-background text-foreground min-h-dvh pt-16 font-sans">
      <PreviewBar backUrl={`/admin/pages/${id}/edit`} />
      <main>
        <ClassicPage title={page.title} content={page.content} frFallbacks={page.frFallbacks} />
      </main>
    </div>
  )
}

export default PagePreviewPage
