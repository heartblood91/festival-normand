"use client"

import { useId, useState, type ReactNode } from "react"
import { useTranslations } from "next-intl"
import { Accessibility, X } from "lucide-react"
import { Link } from "@/lib/i18n/routing"
import { cn } from "@/lib/utils"
import { BUTTON_PRIMARY, BUTTON_SECONDARY, ICON_BUTTON } from "@/lib/ui/classes"
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet"
import {
  setA11yPanelOpen,
  useA11yPanelOpen,
  useA11yPreferences,
} from "@/lib/a11y/use-a11y-preferences"
import { DEFAULT_PREFERENCES, TEXT_SIZES, type A11yPreferences } from "@/lib/a11y/preferences"

type AccessibilityButtonProps = {
  className?: string
  /** Runs before the panel opens, e.g. to close the mobile menu first. */
  onBeforeOpen?: () => void
}

/** The labelled header entry that opens the display preferences. */
export const AccessibilityButton = ({ className, onBeforeOpen }: AccessibilityButtonProps) => {
  const t = useTranslations("a11yPanel")
  const open = useA11yPanelOpen()
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      aria-expanded={open}
      onClick={() => {
        onBeforeOpen?.()
        setA11yPanelOpen(true)
      }}
      className={cn(
        "hover:text-primary text-ev-label text-foreground inline-flex min-h-11 items-center gap-2 font-sans font-medium transition-colors",
        className
      )}
    >
      <Accessibility className="size-5" aria-hidden="true" />
      {t("button")}
    </button>
  )
}

/** Browser default text size against the 16px reference ("medium" ignores the page's own size). */
const browserTextPercent = () => {
  const probe = document.createElement("span")
  probe.style.fontSize = "medium"
  document.body.append(probe)
  const px = parseFloat(getComputedStyle(probe).fontSize)
  probe.remove()
  return Math.round(((px || 16) / 16) * 20) * 5
}

type OptionProps = {
  name: string
  checked: boolean
  onSelect: () => void
  label: string
  description: string
  preview?: ReactNode
}

// The whole card is the click target; screen readers get the short label as the name and the
// explanation as the description, instead of one long name.
const Option = ({ name, checked, onSelect, label, description, preview }: OptionProps) => {
  const id = useId()
  return (
    <label
      className={cn(
        "flex min-h-11 cursor-pointer items-center gap-3 border p-3 transition-colors",
        "has-[:focus-visible]:outline-primary has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2",
        checked ? "border-primary bg-primary/10" : "border-primary/25 hover:border-primary/60"
      )}
    >
      <input
        type="radio"
        name={name}
        checked={checked}
        onChange={onSelect}
        aria-labelledby={`${id}-label`}
        aria-describedby={`${id}-description`}
        className="accent-primary size-5 shrink-0 outline-none"
      />
      <span className="min-w-0 flex-1">
        <span id={`${id}-label`} className="text-foreground text-ev-data block font-semibold">
          {label}
        </span>
        <span id={`${id}-description`} className="text-ed-bone text-ev-meta mt-0.5 block">
          {description}
        </span>
      </span>
      {preview}
    </label>
  )
}

const Group = ({
  legend,
  hint,
  notes,
  children,
}: {
  legend: string
  hint?: string
  notes: (string | null)[]
  children: ReactNode
}) => {
  const id = useId()
  const shown = notes.filter((note): note is string => !!note)
  // Announced with the group name when focus enters it from the keyboard.
  const describedBy = [
    hint ? `${id}-hint` : null,
    ...shown.map((_, index) => `${id}-note-${index}`),
  ]
    .filter(Boolean)
    .join(" ")
  return (
    <fieldset className="space-y-2" aria-describedby={describedBy || undefined}>
      <legend className="text-foreground font-display mb-1 text-xl font-medium">{legend}</legend>
      {hint ? (
        <p id={`${id}-hint`} className="text-ed-bone text-ev-meta">
          {hint}
        </p>
      ) : null}
      {shown.map((note, index) => (
        <p
          key={note}
          id={`${id}-note-${index}`}
          className="border-primary text-foreground text-ev-meta border-l-2 pl-3"
        >
          {note}
        </p>
      ))}
      <div className="space-y-2 pt-1">{children}</div>
    </fieldset>
  )
}

const TEXT_SIZE_KEYS = { 100: "normal", 125: "large", 150: "larger" } as const

const PanelBody = () => {
  const t = useTranslations("a11yPanel")
  const { preferences, update } = useA11yPreferences()
  // Read once when the panel opens: a saved choice clears the detection marker.
  const [detected] = useState(() =>
    (document.documentElement.getAttribute("data-a11y-detected") ?? "").split(" ")
  )
  const [browserPercent] = useState(browserTextPercent)
  const set = <K extends keyof A11yPreferences>(key: K, value: A11yPreferences[K]) =>
    update({ [key]: value })

  return (
    <div className="space-y-8 px-5 pb-6">
      <Group
        legend={t("textSize.legend")}
        hint={t("textSize.hint")}
        notes={[
          detected.includes("text-size")
            ? t("textSize.detected", { size: preferences.textSize })
            : null,
          browserPercent > 100 ? t("textSize.browser", { percent: browserPercent }) : null,
        ]}
      >
        {TEXT_SIZES.map((size) => (
          <Option
            key={size}
            name="pel-text-size"
            checked={preferences.textSize === size}
            onSelect={() => set("textSize", size)}
            label={t("textSize.option", { size })}
            description={t(`textSize.${TEXT_SIZE_KEYS[size]}`)}
            preview={
              <span
                aria-hidden="true"
                className="text-foreground font-display w-12 shrink-0 text-center leading-none"
                style={{ fontSize: `${size / 100}rem` }}
              >
                Aa
              </span>
            }
          />
        ))}
      </Group>

      <Group
        legend={t("contrast.legend")}
        notes={[detected.includes("contrast") ? t("contrast.detected") : null]}
      >
        <Option
          name="pel-contrast"
          checked={preferences.contrast === "default"}
          onSelect={() => set("contrast", "default")}
          label={t("contrast.default")}
          description={t("contrast.defaultDescription")}
          preview={
            <span
              aria-hidden="true"
              className="flex h-8 w-12 shrink-0 items-center justify-center border border-[#f59e0b]/40 bg-[#0f172a] font-sans text-sm font-semibold text-[#f59e0b]"
            >
              Aa
            </span>
          }
        />
        <Option
          name="pel-contrast"
          checked={preferences.contrast === "high"}
          onSelect={() => set("contrast", "high")}
          label={t("contrast.high")}
          description={t("contrast.highDescription")}
          preview={
            <span
              aria-hidden="true"
              className="flex h-8 w-12 shrink-0 items-center justify-center border border-white bg-black font-sans text-sm font-semibold text-white"
            >
              Aa
            </span>
          }
        />
      </Group>

      <Group legend={t("reading.legend")} notes={[]}>
        <Option
          name="pel-reading"
          checked={preferences.reading === "default"}
          onSelect={() => set("reading", "default")}
          label={t("reading.default")}
          description={t("reading.defaultDescription")}
        />
        <Option
          name="pel-reading"
          checked={preferences.reading === "falc"}
          onSelect={() => set("reading", "falc")}
          label={t("reading.falc")}
          description={t("reading.falcDescription")}
        />
      </Group>

      <div className="border-primary/20 flex flex-col gap-3 border-t pt-6 sm:flex-row sm:flex-wrap sm:items-center">
        <SheetClose className={cn(BUTTON_PRIMARY, "w-full sm:w-auto")}>{t("close")}</SheetClose>
        <button
          type="button"
          onClick={() => update(DEFAULT_PREFERENCES)}
          className={cn(BUTTON_SECONDARY, "w-full sm:w-auto")}
        >
          {t("reset")}
        </button>
      </div>
      <p className="text-ed-bone text-ev-meta">
        <Link
          href="/accessibilite"
          onClick={() => setA11yPanelOpen(false)}
          className="text-foreground hover:text-primary underline underline-offset-4"
        >
          {t("statement")}
        </Link>
      </p>
    </div>
  )
}

/** Display preferences: text size, colours, easy-to-read texts. Mounted once, in the header. */
export const AccessibilityPanel = () => {
  const t = useTranslations("a11yPanel")
  const open = useA11yPanelOpen()
  return (
    <Sheet open={open} onOpenChange={setA11yPanelOpen}>
      <SheetContent
        side="right"
        showCloseButton={false}
        className="bg-ed-bg-deep border-primary/25 gap-0 overflow-y-auto data-[side=right]:w-full data-[side=right]:sm:max-w-md"
      >
        <div className="flex items-start justify-between gap-4 px-5 pt-4 pb-2">
          <SheetTitle className="text-foreground font-display flex items-center gap-2 pt-2 text-2xl font-medium">
            <Accessibility className="text-primary size-6 shrink-0" aria-hidden="true" />
            {t("title")}
          </SheetTitle>
          <SheetClose className={cn(ICON_BUTTON, "-mr-2 shrink-0")}>
            <X className="size-5" aria-hidden="true" />
            <span className="sr-only">{t("close")}</span>
          </SheetClose>
        </div>
        <SheetDescription className="text-ed-bone text-ev-meta px-5 pb-6">
          {t("intro")}
        </SheetDescription>
        <PanelBody />
      </SheetContent>
    </Sheet>
  )
}
