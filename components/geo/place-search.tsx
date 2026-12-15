"use client"

import { useEffect, useId, useRef, useState, type FormEvent, type Ref } from "react"
import { useTranslations } from "next-intl"
import { Loader2, MapPin, Search } from "lucide-react"
import { cn } from "@/lib/utils"
import { BUTTON_SECONDARY, FIELD } from "@/lib/ui/classes"
import { PLACE_QUERY_MIN_LENGTH, searchPlaces, type Place } from "@/lib/geo/place-search"

type PlaceSearchProps = {
  onSelect: (place: Place) => void
  /** Visible label of the field; defaults to « Ville, code postal ou adresse ». */
  label?: string
  /** Autofill purpose (RGAA 11.13): the visitor's own town or address. */
  autoComplete?: "address-level2" | "street-address"
  inputRef?: Ref<HTMLInputElement>
  className?: string
}

type SearchState =
  | { status: "idle" }
  | { status: "searching" }
  | { status: "done"; places: Place[] }
  | { status: "failed" }
  | { status: "tooShort" }

/** Search field + result list: the visitor picks one of the places found. */
const PlaceSearch = ({
  onSelect,
  label,
  autoComplete = "address-level2",
  inputRef,
  className,
}: PlaceSearchProps) => {
  const t = useTranslations("placeSearch")
  const id = useId()
  const [query, setQuery] = useState("")
  const [state, setState] = useState<SearchState>({ status: "idle" })
  const controller = useRef<AbortController | null>(null)

  useEffect(() => () => controller.current?.abort(), [])

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (query.trim().length < PLACE_QUERY_MIN_LENGTH) {
      setState({ status: "tooShort" })
      return
    }
    controller.current?.abort()
    controller.current = new AbortController()
    setState({ status: "searching" })
    const result = await searchPlaces(query, controller.current.signal)
    if (controller.current.signal.aborted) return
    setState(result.ok ? { status: "done", places: result.places } : { status: "failed" })
  }

  const message =
    state.status === "searching"
      ? t("searching")
      : state.status === "failed"
        ? t("failed")
        : state.status === "tooShort"
          ? t("tooShort", { count: PLACE_QUERY_MIN_LENGTH })
          : state.status === "done"
            ? t("found", { count: state.places.length })
            : ""

  return (
    <div className={className}>
      <form onSubmit={submit} noValidate>
        <label
          id={`${id}-label`}
          htmlFor={`${id}-input`}
          className="text-ed-bone text-ev-label font-sans font-medium"
        >
          {label ?? t("label")}
        </label>
        {/* The field keeps room for its whole example; the button wraps below if it must. */}
        <div className="mt-1 flex flex-wrap gap-2">
          <input
            ref={inputRef}
            id={`${id}-input`}
            type="text"
            inputMode="search"
            enterKeyHint="search"
            autoComplete={autoComplete}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("placeholder")}
            aria-describedby={`${id}-status`}
            className={cn(FIELD, "min-h-11 min-w-0 flex-1 basis-[13.5rem]")}
          />
          <button
            type="submit"
            className={cn(BUTTON_SECONDARY, "min-h-11 shrink-0 px-3")}
            disabled={state.status === "searching"}
          >
            {state.status === "searching" ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <Search className="size-4" aria-hidden="true" />
            )}
            {t("submit")}
          </button>
        </div>
      </form>
      <p
        id={`${id}-status`}
        role="status"
        className={cn("text-ev-meta text-ed-bone mt-2 font-sans", !message && "sr-only")}
      >
        {message}
      </p>
      {state.status === "done" && state.places.length > 0 ? (
        <ul className="mt-1 flex flex-col" aria-label={t("results")}>
          {state.places.map((place) => (
            <li key={`${place.label}-${place.latitude}-${place.longitude}`}>
              <button
                type="button"
                onClick={() => onSelect(place)}
                className="hover:bg-primary/10 focus-visible:bg-primary/10 flex min-h-11 w-full items-start gap-2 px-2 py-2 text-left font-sans"
              >
                <MapPin className="text-primary mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <span>
                  <span className="text-foreground block font-medium">{place.label}</span>
                  {place.detail ? (
                    <span className="text-ev-meta text-ed-bone block">{place.detail}</span>
                  ) : null}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}

export { PlaceSearch }
