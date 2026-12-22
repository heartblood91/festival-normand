"use client"

import { useState } from "react"
import { Search, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

type AdminSearchProps = {
  /** Search currently applied to the list. */
  value: string
  label: string
  placeholder: string
  /** Empty string: the search was cleared. */
  onSearch: (search: string) => void
}

/** Search field of the admin lists: Enter searches, emptying the field goes back to the full list. */
export const AdminSearch = ({ value, label, placeholder, onSearch }: AdminSearchProps) => {
  const [query, setQuery] = useState(value)

  const change = (next: string) => {
    setQuery(next)
    if (next === "" && value) onSearch("")
  }

  return (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault()
        onSearch(query.trim())
      }}
      className="mb-4"
    >
      <div className="relative">
        <Search
          className="text-ed-mute pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
          aria-hidden="true"
        />
        <Input
          type="search"
          placeholder={placeholder}
          value={query}
          onChange={(e) => change(e.target.value)}
          className="text-foreground placeholder:text-muted-foreground h-11 border-white/15 bg-white/5 pr-12 pl-10 [&::-webkit-search-cancel-button]:hidden"
          aria-label={label}
        />
        {query && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => change("")}
            className="absolute top-1/2 right-1 -translate-y-1/2"
            aria-label="Effacer la recherche"
          >
            <X className="size-4" aria-hidden="true" />
          </Button>
        )}
      </div>
    </form>
  )
}
