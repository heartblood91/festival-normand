"use client"

import { useState, useCallback, useRef } from "react"
import { useRouter } from "@/lib/i18n/routing"
import { toast } from "sonner"
import { useLocale } from "next-intl"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { TiptapEditor } from "@/components/admin/tiptap-editor"
import { FormActionBar } from "@/components/admin/shared/form-action-bar"
import { CoverImageField, type CoverAlt } from "@/components/admin/shared/cover-image-field"
import { DraftBanner } from "@/components/admin/shared/draft-banner"
import { NewsSpellingPanel } from "@/components/admin/news/news-spelling-panel"
import {
  LocaleTabs,
  localePanelProps,
  type FormLocale,
} from "@/components/admin/shared/locale-tabs"
import { useFormDraft } from "@/components/admin/shared/use-form-draft"
import { PublishWizard, type PublishWizardResult } from "@/components/admin/publish/publish-wizard"
import { translateMultipleFields } from "@/lib/actions/ai-publish"
import { createNews, updateNews } from "@/lib/actions/news"
import { draftKey } from "@/lib/admin/form-draft"
import { localeTabStatus, toLocalDateInput } from "@/lib/admin/form-status"
import {
  applySpellingCorrections,
  fillMissingTranslations,
  missingTranslationSource,
  needsPublishWizard,
} from "@/lib/admin/publish-flow"
import { translateMissingFields } from "@/lib/admin/translate-missing"
import type { SpellingTexts } from "@/lib/quality/spelling"
import { slugify } from "@/lib/schemas/event"
import type { News } from "@prisma/client"
import { ADMIN_FIELD } from "@/lib/ui/classes"

type NewsFormProps = {
  article?: News
}

const LOCALE_FIELDS = {
  fr: ["titleFr", "excerptFr", "contentFr"],
  en: ["titleEn", "excerptEn", "contentEn"],
}

// Stored dates are calendar days: show them as the Paris day so a value saved at
// Paris midnight (22:00 or 23:00 UTC) is not displayed one day early.
const formatDateForInput = (date: Date | null | undefined): string =>
  date ? toLocalDateInput(new Date(date)) : ""

export const NewsForm = ({ article }: NewsFormProps) => {
  const router = useRouter()
  const locale = useLocale()
  const formRef = useRef<HTMLFormElement>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errors, setErrors] = useState<Record<string, string[]>>({})
  const [formLocale, setFormLocale] = useState<FormLocale>("fr")
  const [slug, setSlug] = useState(article?.slug ?? "")
  const [autoSlug] = useState(!article)
  const [contentFr, setContentFr] = useState(article?.contentFr ?? "")
  const [contentEn, setContentEn] = useState(article?.contentEn ?? "")
  const [titleFr, setTitleFr] = useState(article?.titleFr ?? "")
  const [titleEn, setTitleEn] = useState(article?.titleEn ?? "")
  const [excerptFr, setExcerptFr] = useState(article?.excerptFr ?? "")
  const [excerptEn, setExcerptEn] = useState(article?.excerptEn ?? "")
  const [coverImage, setCoverImage] = useState(article?.coverImage ?? "")
  const [coverAlt, setCoverAlt] = useState<CoverAlt>({
    fr: article?.coverImageAltFr ?? "",
    en: article?.coverImageAltEn ?? "",
    byAi: article?.coverImageAltByAi ?? false,
  })
  const wasPublished = article?.published ?? false
  const [published, setPublished] = useState(wasPublished)
  const [showPublishWizard, setShowPublishWizard] = useState(false)

  const draftValues: Record<string, string> = {
    slug,
    titleFr,
    titleEn,
    contentFr,
    contentEn,
    excerptFr,
    excerptEn,
    coverImage,
    coverImageAltFr: coverAlt.fr,
    coverImageAltEn: coverAlt.en,
    coverImageAltByAi: String(coverAlt.byAi),
  }

  const { dirty, draft, restoreDraft, discardDraft, markSaved } = useFormDraft({
    storageKey: draftKey("news", article?.id),
    formRef,
    values: draftValues,
    onRestore: (values) => {
      setSlug(values.slug ?? slug)
      setTitleFr(values.titleFr ?? "")
      setTitleEn(values.titleEn ?? "")
      setContentFr(values.contentFr ?? "")
      setContentEn(values.contentEn ?? "")
      setExcerptFr(values.excerptFr ?? "")
      setExcerptEn(values.excerptEn ?? "")
      setCoverImage(values.coverImage ?? "")
      setCoverAlt({
        fr: values.coverImageAltFr ?? "",
        en: values.coverImageAltEn ?? "",
        byAi: values.coverImageAltByAi === "true",
      })
    },
  })

  const tabStatus = localeTabStatus({ fields: LOCALE_FIELDS, errors, values: draftValues })

  const handleTitleFrChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      setTitleFr(e.target.value)
      if (autoSlug) {
        setSlug(slugify(e.target.value))
      }
    },
    [autoSlug]
  )

  const handleSaveClick = useCallback(() => {
    formRef.current?.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }))
  }, [])

  const save = async (overrides: Record<string, string> = {}): Promise<boolean> => {
    if (!formRef.current) return false
    const fields: Record<string, string> = {
      ...draftValues,
      published: String(published),
      ...overrides,
    }
    const formData = new FormData(formRef.current)
    Object.entries(fields).forEach(([name, value]) => formData.set(name, value))

    setIsSubmitting(true)
    setErrors({})
    const result = article ? await updateNews(article.id, formData) : await createNews(formData)
    setIsSubmitting(false)

    if (result.success) {
      markSaved()
      toast.success(result.message)
      router.push("/admin/news")
      router.refresh()
      return true
    }
    if (result.errors) {
      setErrors(result.errors)
      const failed = localeTabStatus({
        fields: LOCALE_FIELDS,
        errors: result.errors,
        values: draftValues,
      })
      if (failed.en === "error" && failed.fr !== "error") setFormLocale("en")
      const errorList = Object.entries(result.errors)
        .map(([, msgs]) => msgs.join(", "))
        .join(" • ")
      toast.error(`${result.message} — ${errorList}`, { duration: 8000 })
    } else {
      toast.error(result.message)
    }
    return false
  }

  const handleWizardComplete = async ({ translations, corrections }: PublishWizardResult) => {
    const correctedTitleFr = applySpellingCorrections(titleFr, corrections)
    const correctedContentFr = applySpellingCorrections(contentFr, corrections)
    const english = fillMissingTranslations(
      { title: titleEn, content: contentEn, excerpt: excerptEn },
      translations
    )
    setTitleFr(correctedTitleFr)
    setContentFr(correctedContentFr)
    setTitleEn(english.title)
    setContentEn(english.content)
    setExcerptEn(english.excerpt)

    const saved = await save({
      titleFr: correctedTitleFr,
      contentFr: correctedContentFr,
      titleEn: english.title,
      contentEn: english.content,
      excerptEn: english.excerpt,
      published: "true",
    })
    if (saved) setShowPublishWizard(false)
    return saved
  }

  const applySpelling = (corrected: SpellingTexts) => {
    setTitleFr(corrected.titleFr)
    setContentFr(corrected.descriptionFr)
    // The English copy was translated from the uncorrected text.
    const stale = {
      ...(corrected.titleFr !== titleFr && titleEn.trim() ? { title: corrected.titleFr } : {}),
      ...(corrected.descriptionFr !== contentFr && contentEn.trim()
        ? { content: corrected.descriptionFr }
        : {}),
    }
    if (Object.keys(stale).length) void retranslate(stale)
  }

  const retranslate = async (fields: Record<string, string>) => {
    try {
      const translated = await translateMultipleFields(fields, "fr", "en")
      if (fields.title && translated.title) setTitleEn(translated.title)
      if (fields.content && translated.content) setContentEn(translated.content)
      if (!translated.title && !translated.content) throw new Error("empty")
      toast.success("Version anglaise retraduite : relisez-la avant d'enregistrer.")
    } catch {
      toast.error("La version anglaise n'a pas pu être retraduite : pensez à la mettre à jour.")
    }
  }

  const handleWizardCancel = () => {
    setShowPublishWizard(false)
    setPublished(wasPublished)
  }

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (needsPublishWizard({ wasPublished, willPublish: published })) {
      setShowPublishWizard(true)
      return
    }
    await save()
  }

  return (
    <>
      {showPublishWizard && (
        <PublishWizard
          title={titleFr}
          content={contentFr}
          locale="fr"
          contentType="news"
          translationSource={missingTranslationSource({
            title: [titleFr, titleEn],
            content: [contentFr, contentEn],
            excerpt: [excerptFr, excerptEn],
          })}
          onComplete={handleWizardComplete}
          onCancel={handleWizardCancel}
        />
      )}

      <form ref={formRef} onSubmit={handleSubmit} className="space-y-6 pb-20 md:pb-0">
        <FormActionBar
          previewUrl={article ? `/${locale}/admin/preview/news/${article.id}` : undefined}
          isPublished={published}
          everPublished={wasPublished || Boolean(article?.unpublishedAt)}
          isDirty={dirty}
          onTogglePublish={setPublished}
          ai={{
            title: titleFr,
            content: contentFr,
            translateMissing: async () => {
              const filled = await translateMissingFields({
                title: [titleFr, titleEn],
                content: [contentFr, contentEn],
                excerpt: [excerptFr, excerptEn],
              })
              if (filled.title) setTitleEn(filled.title)
              if (filled.content) setContentEn(filled.content)
              if (filled.excerpt) setExcerptEn(filled.excerpt)
              return Object.keys(filled).length
            },
          }}
          onSubmit={handleSaveClick}
          isSubmitting={isSubmitting}
          saveLabel={article ? "Mettre à jour" : "Créer l'article"}
          backUrl="/admin/news"
        />

        {draft && <DraftBanner draft={draft} onRestore={restoreDraft} onDiscard={discardDraft} />}

        {article && (
          <NewsSpellingPanel
            saved={article}
            current={{ titleFr, contentFr }}
            onApply={applySpelling}
          />
        )}

        <Card className="border-white/10 bg-white/5">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle role="heading" aria-level={2} className="text-white">
              Informations générales
            </CardTitle>
            <LocaleTabs
              value={formLocale}
              onChange={setFormLocale}
              status={tabStatus}
              panelIds={["news-panel-general", "news-panel-content"]}
            />
          </CardHeader>
          <CardContent className="space-y-4">
            <div {...localePanelProps("news-panel-general", formLocale)} className="space-y-4">
              {formLocale === "fr" ? (
                <>
                  <div>
                    <Label htmlFor="titleFr" className="text-muted-foreground">
                      Titre *
                    </Label>
                    <Input
                      id="titleFr"
                      name="titleFr"
                      value={titleFr}
                      onChange={handleTitleFrChange}
                      required
                      className="mt-1 border-white/10 bg-white/5 text-white"
                      aria-invalid={!!errors.titleFr}
                      aria-describedby={errors.titleFr ? "titleFr-error" : undefined}
                    />
                    {errors.titleFr && (
                      <p id="titleFr-error" className="mt-1 text-sm text-red-400">
                        {errors.titleFr[0]}
                      </p>
                    )}
                  </div>

                  <div>
                    <Label htmlFor="excerptFr" className="text-muted-foreground">
                      Résumé
                    </Label>
                    <textarea
                      id="excerptFr"
                      name="excerptFr"
                      value={excerptFr}
                      onChange={(e) => setExcerptFr(e.target.value)}
                      rows={4}
                      className={`${ADMIN_FIELD} mt-1`}
                      placeholder="Deux ou trois phrases, affichées dans la liste des actualités."
                    />
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <Label htmlFor="titleEn" className="text-muted-foreground">
                      Titre (anglais)
                    </Label>
                    <Input
                      id="titleEn"
                      name="titleEn"
                      value={titleEn}
                      onChange={(e) => setTitleEn(e.target.value)}
                      className="mt-1 border-white/10 bg-white/5 text-white"
                      aria-describedby={errors.titleEn ? "titleEn-error" : undefined}
                    />
                    {errors.titleEn && (
                      <p id="titleEn-error" className="mt-1 text-sm text-red-400">
                        {errors.titleEn[0]}
                      </p>
                    )}
                  </div>

                  <div>
                    <Label htmlFor="excerptEn" className="text-muted-foreground">
                      Résumé (anglais)
                    </Label>
                    <textarea
                      id="excerptEn"
                      name="excerptEn"
                      value={excerptEn}
                      onChange={(e) => setExcerptEn(e.target.value)}
                      rows={4}
                      className={`${ADMIN_FIELD} mt-1`}
                      placeholder="Two or three sentences, shown in the news list."
                    />
                  </div>
                </>
              )}
            </div>

            <div>
              <Label htmlFor="slug" className="text-muted-foreground mb-2 block">
                Adresse de la page
              </Label>
              <Input
                id="slug"
                name="slug"
                value={slug}
                readOnly
                required
                className="bg-background text-muted-foreground cursor-not-allowed border-white/10 opacity-60"
                aria-invalid={!!errors.slug}
                aria-describedby={errors.slug ? "slug-hint slug-error" : "slug-hint"}
              />
              <p id="slug-hint" className="text-muted-foreground mt-1 text-xs">
                {article
                  ? "Fixée à la création, pour que les liens déjà partagés restent valables."
                  : "Créée automatiquement à partir du titre."}
              </p>
              {errors.slug && (
                <p id="slug-error" className="mt-1 text-sm text-red-400">
                  {errors.slug[0]}
                </p>
              )}
            </div>

            <div>
              <Label htmlFor="publishedAt" className="text-muted-foreground">
                Date de publication *
              </Label>
              <Input
                id="publishedAt"
                name="publishedAt"
                type="date"
                defaultValue={
                  formatDateForInput(article?.publishedAt) || toLocalDateInput(new Date())
                }
                required
                className="mt-1 border-white/10 bg-white/5 text-white"
                aria-invalid={!!errors.publishedAt}
                aria-describedby={errors.publishedAt ? "publishedAt-error" : undefined}
              />
              {errors.publishedAt && (
                <p id="publishedAt-error" className="mt-1 text-sm text-red-400">
                  {errors.publishedAt[0]}
                </p>
              )}
            </div>

            <CoverImageField
              value={coverImage}
              onChange={setCoverImage}
              alt={coverAlt}
              onAltChange={setCoverAlt}
              context={titleFr}
              errors={errors}
            />
          </CardContent>
        </Card>

        <Card className="border-white/10 bg-white/5">
          <CardHeader>
            <CardTitle role="heading" aria-level={2} className="text-white">
              Contenu
            </CardTitle>
          </CardHeader>
          <CardContent {...localePanelProps("news-panel-content", formLocale)}>
            {formLocale === "fr" ? (
              <>
                <TiptapEditor
                  content={contentFr}
                  onChange={setContentFr}
                  label="Contenu en français"
                />
                {errors.contentFr && (
                  <p className="mt-1 text-sm text-red-400">{errors.contentFr[0]}</p>
                )}
              </>
            ) : (
              <>
                <TiptapEditor
                  content={contentEn}
                  onChange={setContentEn}
                  label="Contenu en anglais"
                />
                {errors.contentEn && (
                  <p className="mt-1 text-sm text-red-400">{errors.contentEn[0]}</p>
                )}
              </>
            )}
          </CardContent>
        </Card>
      </form>
    </>
  )
}
