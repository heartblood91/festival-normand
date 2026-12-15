/**
 * MapLibre ships its control labels in English only; screen readers would
 * announce "Zoom in" or "Toggle attribution" in the middle of a French page.
 */
const FR: Record<string, string> = {
  "AttributionControl.ToggleAttribution": "Afficher ou masquer les crédits",
  "AttributionControl.MapFeedback": "Signaler une erreur sur la carte",
  "FullscreenControl.Enter": "Passer en plein écran",
  "FullscreenControl.Exit": "Quitter le plein écran",
  "GeolocateControl.FindMyLocation": "Me localiser",
  "GeolocateControl.LocationNotAvailable": "Position indisponible",
  "LogoControl.Title": "Site de MapLibre",
  "Map.Title": "Carte",
  "Marker.Title": "Repère sur la carte",
  "NavigationControl.ResetBearing": "Réorienter la carte vers le nord",
  "NavigationControl.ZoomIn": "Zoomer",
  "NavigationControl.ZoomOut": "Dézoomer",
  "Popup.Close": "Fermer",
  "ScaleControl.Feet": "pieds",
  "ScaleControl.Meters": "m",
  "ScaleControl.Kilometers": "km",
  "ScaleControl.Miles": "miles",
  "ScaleControl.NauticalMiles": "milles nautiques",
  "CooperativeGesturesHandler.WindowsHelpText": "Utilisez Ctrl + molette pour zoomer sur la carte",
  "CooperativeGesturesHandler.MacHelpText": "Utilisez ⌘ + molette pour zoomer sur la carte",
  "CooperativeGesturesHandler.MobileHelpText": "Utilisez deux doigts pour déplacer la carte",
}

/** `locale` option of `new maplibregl.Map`; English keeps the MapLibre defaults. */
export const mapLocale = (locale: string) => (locale === "fr" ? FR : undefined)
