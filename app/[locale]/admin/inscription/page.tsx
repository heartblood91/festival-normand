import { redirect } from "next/navigation"

// Moved under "Paramètres du festival"; old bookmarks keep working.
const Moved = async ({ params }: { params: Promise<{ locale: string }> }) => {
  const { locale } = await params
  redirect(`/${locale}/admin/festival/inscriptions`)
}

export default Moved
