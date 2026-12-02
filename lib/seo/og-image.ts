// Shared pages without a picture of their own still show the festival poster.
export const DEFAULT_OG_IMAGE = "/images/hero-poster.jpg"

export const ogImages = (image?: string | null) => [{ url: image || DEFAULT_OG_IMAGE }]
