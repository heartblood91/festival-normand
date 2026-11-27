"use client"

import { useState, type KeyboardEvent } from "react"
import { useSearchParams } from "next/navigation"
import { useTranslations } from "next-intl"
import { Search } from "lucide-react"
import { useRouter } from "@/lib/i18n/routing"
import { cn, removeAccents } from "@/lib/utils"
import { FIELD } from "@/lib/ui/classes"

type EventsSearchBarProps = {
  cities: string[]
}

const LISTBOX_ID = "events-city-suggestions"

const optionId = (index: number) => `events-city-option-${index}`

const EventsSearchBar = ({ cities }: EventsSearchBarProps) => {
  const router = useRouter()
  const t = useTranslations()
  const searchParams = useSearchParams()
  const [query, setQuery] = useState(searchParams.get("search") ?? "")
  const [open, setOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1)

  const filteredCities =
    query.length >= 2
      ? cities
          .filter((city) =>
            removeAccents(city.toLowerCase()).includes(removeAccents(query.toLowerCase()))
          )
          .slice(0, 5)
      : []
  const expanded = open && filteredCities.length > 0

  const close = () => {
    setOpen(false)
    setActiveIndex(-1)
  }

  const submit = (searchQuery: string) => {
    const params = new URLSearchParams(searchParams.toString())
    if (searchQuery.trim()) {
      params.set("search", searchQuery.trim())
    } else {
      params.delete("search")
    }
    params.delete("page")
    const qs = params.toString()
    router.push(`/evenements${qs ? `?${qs}` : ""}`)
    close()
  }

  const selectCity = (city: string) => {
    setQuery(city)
    submit(city)
  }

  // APG combobox: focus stays in the input, arrows move the active option.
  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    const count = filteredCities.length
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (count === 0) return
      event.preventDefault()
      setOpen(true)
      const step = event.key === "ArrowDown" ? 1 : -1
      setActiveIndex((index) =>
        index === -1 ? (step === 1 ? 0 : count - 1) : (index + step + count) % count
      )
    } else if (event.key === "Enter" && expanded && activeIndex >= 0) {
      event.preventDefault()
      selectCity(filteredCities[activeIndex])
    } else if (event.key === "Escape" && expanded) {
      event.preventDefault()
      close()
    }
  }

  return (
    <div className="relative flex-1">
      <form
        onSubmit={(event) => {
          event.preventDefault()
          submit(query)
        }}
        role="search"
        aria-label={t("search.ariaLabel")}
        className="relative"
      >
        <Search
          className="text-ed-mute pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
          aria-hidden="true"
        />
        <input
          type="search"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value)
            setOpen(event.target.value.length >= 2)
            setActiveIndex(-1)
          }}
          onFocus={() => {
            if (query.length >= 2) setOpen(true)
          }}
          onBlur={close}
          onKeyDown={handleKeyDown}
          placeholder={t("editorial.searchPlaceholder")}
          className={cn(
            FIELD,
            "placeholder:text-ed-mute min-h-12 pl-10 [&::-webkit-search-cancel-button]:appearance-none"
          )}
          aria-label={t("search.ariaLabel")}
          aria-autocomplete="list"
          aria-expanded={expanded}
          aria-controls={LISTBOX_ID}
          aria-activedescendant={expanded && activeIndex >= 0 ? optionId(activeIndex) : undefined}
          role="combobox"
          autoComplete="off"
        />
      </form>

      {expanded && (
        <ul
          id={LISTBOX_ID}
          role="listbox"
          aria-label={t("search.ariaLabel")}
          className="bg-ed-bg-soft border-primary/60 absolute top-full right-0 left-0 z-10 mt-1 border"
        >
          {filteredCities.map((city, index) => (
            <li
              key={city}
              id={optionId(index)}
              role="option"
              aria-selected={index === activeIndex}
              // Keep focus in the input so the blur handler does not close the list first.
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => selectCity(city)}
              className={cn(
                "text-ev-meta hover:text-primary min-h-11 cursor-pointer px-4 py-3 font-sans",
                index === activeIndex && "bg-primary/15 text-foreground"
              )}
            >
              {city}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export { EventsSearchBar }
