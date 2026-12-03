"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { updateUserDepartments, type AdminUser } from "@/lib/actions/users"
import { DepartmentCheckboxes } from "./department-checkboxes"

type EditDepartmentsDialogProps = {
  user: AdminUser | null
  onOpenChange: (open: boolean) => void
}

export const EditDepartmentsDialog = ({ user, onOpenChange }: EditDepartmentsDialogProps) => {
  const router = useRouter()
  const [departments, setDepartments] = useState<string[]>(user?.departments ?? [])
  const [isSaving, setIsSaving] = useState(false)

  const save = async () => {
    if (!user) return
    setIsSaving(true)
    const formData = new FormData()
    formData.append("userId", user.id)
    for (const department of departments) formData.append("departments", department)
    const result = await updateUserDepartments(formData)
    setIsSaving(false)
    if (!result.success) {
      toast.error(result.message)
      return
    }
    toast.success(result.message)
    onOpenChange(false)
    router.refresh()
  }

  return (
    <Dialog open={!!user} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Départements de {user?.name}</DialogTitle>
          <DialogDescription>
            Un éditeur local ne voit et ne modifie que les événements, avis et signalements de ses
            départements. Actualités, pages, partenaires et thématiques restent ouverts à tous.
          </DialogDescription>
        </DialogHeader>
        <DepartmentCheckboxes value={departments} onChange={setDepartments} disabled={isSaving} />
        <DialogFooter className="gap-2 sm:gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isSaving}
          >
            Annuler
          </Button>
          <Button type="button" onClick={save} disabled={isSaving}>
            {isSaving ? "Enregistrement…" : "Enregistrer"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
