import { Loader2 } from "lucide-react"

const AdminLoading = () => (
  <div
    role="status"
    className="text-muted-foreground flex min-h-[50vh] items-center justify-center gap-3 text-sm"
  >
    <Loader2 className="size-5 animate-spin" aria-hidden="true" />
    Chargement…
  </div>
)

export default AdminLoading
