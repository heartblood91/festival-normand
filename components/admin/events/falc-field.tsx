"use client"

import { useEffect, useState } from "react"
import { useEditor, EditorContent } from "@tiptap/react"
import StarterKit from "@tiptap/starter-kit"
import { Bold, List, Loader2, Redo, Undo } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { SparkleIcon } from "@/components/ui/sparkle-icon"
import { ToolbarButton } from "@/components/admin/tiptap-editor"
import { generateFalcDescription, type FalcInput } from "@/lib/actions/falc"
import { descriptionToPlainText } from "@/lib/events/description"

const LABEL_ID = "descriptionFalc-label"
const HELP_ID = "descriptionFalc-help"
const WARNING_ID = "descriptionFalc-warning"
const ERROR_ID = "descriptionFalc-error"

const editorAttributes = (describedBy: string) => ({
  // The paragraphs and bullets are the structure of an easy-to-read text: make them visible.
  class:
    "max-w-none p-4 min-h-[160px] text-sm leading-relaxed focus:outline-none [&_p]:my-2 [&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-6 [&_li]:my-1 [&_li_p]:my-0 [&_strong]:font-semibold",
  "aria-labelledby": LABEL_ID,
  "aria-describedby": describedBy,
  "aria-multiline": "true",
})

// Only what an easy-to-read text needs: paragraphs, bullet lists and bold.
const FalcEditor = ({
  content,
  onChange,
  describedBy,
}: {
  content: string
  onChange: (html: string) => void
  describedBy: string
}) => {
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: false,
        blockquote: false,
        codeBlock: false,
        code: false,
        horizontalRule: false,
        orderedList: false,
        italic: false,
        strike: false,
        underline: false,
        link: false,
      }),
    ],
    content,
    onUpdate: ({ editor }) => onChange(editor.getHTML()),
    editorProps: { attributes: editorAttributes(describedBy) },
  })

  // The warning and error come and go after the editor is created.
  useEffect(() => {
    editor?.setOptions({ editorProps: { attributes: editorAttributes(describedBy) } })
  }, [editor, describedBy])

  // Content set from outside (AI proposal, restored draft, undo of a proposal).
  useEffect(() => {
    if (editor && content !== editor.getHTML()) {
      editor.commands.setContent(content, { emitUpdate: false })
    }
  }, [editor, content])

  return (
    <div className="overflow-hidden rounded-lg border border-white/10 bg-white/5">
      {editor && (
        <div
          className="flex flex-wrap gap-0.5 border-b border-white/10 p-2"
          role="toolbar"
          aria-label="Barre d'outils de la version facile à lire"
        >
          <ToolbarButton
            icon={Bold}
            action={() => editor.chain().focus().toggleBold().run()}
            active={editor.isActive("bold")}
            label="Gras"
          />
          <ToolbarButton
            icon={List}
            action={() => editor.chain().focus().toggleBulletList().run()}
            active={editor.isActive("bulletList")}
            label="Liste à puces"
          />
          <div className="mx-1 h-6 w-px bg-white/10" aria-hidden="true" />
          <ToolbarButton
            icon={Undo}
            action={() => editor.chain().focus().undo().run()}
            active={false}
            label="Annuler"
          />
          <ToolbarButton
            icon={Redo}
            action={() => editor.chain().focus().redo().run()}
            active={false}
            label="Rétablir"
          />
        </div>
      )}
      <EditorContent editor={editor} data-testid="falc-editor" />
    </div>
  )
}

type FalcFieldProps = {
  value: string
  onChange: (html: string) => void
  /** The form's current values, or a message saying what is missing. */
  getFacts: () => FalcInput | string
  /** The French description changed since this version was written. */
  outdated: boolean
  /** The version was (re)written from the current French description. */
  onAligned: () => void
  error?: string
}

export const FalcField = ({
  value,
  onChange,
  getFacts,
  outdated,
  onAligned,
  error,
}: FalcFieldProps) => {
  const [generating, setGenerating] = useState(false)
  const [numbersToCheck, setNumbersToCheck] = useState<string[]>([])
  const hasText = descriptionToPlainText(value).length > 0

  const generate = async () => {
    const facts = getFacts()
    if (typeof facts === "string") {
      toast.error(facts)
      return
    }
    setGenerating(true)
    const result = await generateFalcDescription(facts)
    setGenerating(false)
    if (!result.success) {
      toast.error(result.message)
      return
    }
    const previous = value
    onChange(result.html)
    onAligned()
    setNumbersToCheck(result.numbersToCheck)
    toast.success("Version facile à lire proposée : relisez-la avant d'enregistrer.", {
      ...(previous && descriptionToPlainText(previous)
        ? { action: { label: "Annuler", onClick: () => onChange(previous) } }
        : {}),
    })
  }

  const describedBy = [HELP_ID, outdated && hasText ? WARNING_ID : null, error ? ERROR_ID : null]
    .filter(Boolean)
    .join(" ")

  return (
    <div id="event-description-falc" className="border-t border-white/10 pt-5">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <Label id={LABEL_ID} className="text-muted-foreground">
          Version FALC (facile à lire)
        </Label>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={generate}
          disabled={generating}
          className="min-h-11"
        >
          {generating ? (
            <Loader2 className="mr-2 size-4 animate-spin" aria-hidden="true" />
          ) : (
            <SparkleIcon className="mr-2 size-4" />
          )}
          {generating ? "Rédaction en cours…" : "Générer avec l'IA"}
        </Button>
      </div>
      <p id={HELP_ID} className="text-muted-foreground mb-3 text-xs">
        Texte en français « facile à lire et à comprendre », proposé aux visiteurs qui choisissent
        ce mode de lecture. Phrases courtes, mots simples, infos pratiques en liste. L&apos;IA part
        de la description et des informations pratiques : relisez chaque fait. Laissez vide pour ne
        pas en proposer.
      </p>
      {outdated && hasText && (
        <div
          id={WARNING_ID}
          role="status"
          className="mb-3 flex flex-wrap items-center gap-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-200"
        >
          <span>La description en français a changé depuis cette version facile à lire.</span>
          <Button type="button" variant="ghost" size="sm" onClick={onAligned} className="min-h-11">
            Garder cette version
          </Button>
        </div>
      )}
      <FalcEditor content={value} onChange={onChange} describedBy={describedBy} />
      {numbersToCheck.length > 0 && (
        <p role="status" className="mt-2 text-sm text-amber-200">
          Nombres absents de la fiche, à vérifier : {numbersToCheck.join(", ")}.
        </p>
      )}
      {error && (
        <p id={ERROR_ID} className="mt-1 text-sm text-red-400">
          {error}
        </p>
      )}
    </div>
  )
}
