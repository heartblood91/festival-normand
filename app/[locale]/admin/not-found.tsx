import { Link } from "@/lib/i18n/routing"
import { ADMIN_H1, ADMIN_LINK_QUIET } from "@/lib/ui/classes"

// Also shown to a local editor who opens an event outside their departments.
const AdminNotFound = () => (
  <div className="max-w-2xl space-y-4">
    <title>Page introuvable | Administration</title>
    <h1 className={ADMIN_H1}>Page introuvable</h1>
    <p className="text-foreground">
      Ce contenu n&apos;existe plus, ou il ne fait pas partie de vos départements.
    </p>
    <Link href="/admin" className={ADMIN_LINK_QUIET}>
      Retour à la page « À traiter »
    </Link>
  </div>
)

export default AdminNotFound
