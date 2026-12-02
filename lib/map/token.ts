// Inlined at build time. Without it Mapbox throws in its constructor, so maps are left out.
export const mapboxToken = () => process.env.NEXT_PUBLIC_MAPBOX_TOKEN ?? ""

export const hasMapboxToken = () => mapboxToken() !== ""
