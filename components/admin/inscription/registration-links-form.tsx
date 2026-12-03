"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { useTranslations } from "next-intl"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { updateRegistrationLinks } from "@/lib/actions/registration-links"
import type { AdminRegistrationLink } from "@/lib/festival/registration"

type RegistrationLinksFormProps = {
  links: AdminRegistrationLink[]
  /** The current edition, whose links are edited. */
  year: number
  /** A local editor only sees their departments. */
  local: boolean
}

export const RegistrationLinksForm = ({ links, year, local }: RegistrationLinksFormProps) => {
  const router = useRouter()
  const t = useTranslations("admin.festival")
  const tDepartments = useTranslations("departments")
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setIsSubmitting(true)

    const result = await updateRegistrationLinks(new FormData(e.currentTarget))

    setIsSubmitting(false)
    if (result.success) {
      toast.success(result.message)
      router.refresh()
    } else {
      toast.error(result.message)
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <Card className="border-white/10 bg-white/5">
        <CardHeader>
          <CardTitle className="text-foreground">{t("registrationsTitle", { year })}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-muted-foreground text-sm">{t("registrationsHint", { year })}</p>
          {local ? (
            <p className="text-muted-foreground text-sm">{t("registrationsScope")}</p>
          ) : null}
          {links.map((link) => (
            <div key={link.department}>
              <Label htmlFor={link.department} className="text-foreground">
                {tDepartments(link.department)}
              </Label>
              <Input
                id={link.department}
                name={link.department}
                type="url"
                defaultValue={link.url}
                placeholder="https://..."
                className="placeholder:text-muted-foreground mt-1 min-h-11 border-white/10 bg-white/5"
              />
            </div>
          ))}
          <div className="flex justify-end">
            <Button type="submit" disabled={isSubmitting} className="min-h-11">
              {isSubmitting && <Loader2 className="mr-2 size-4 animate-spin" aria-hidden="true" />}
              Enregistrer
            </Button>
          </div>
        </CardContent>
      </Card>
    </form>
  )
}
