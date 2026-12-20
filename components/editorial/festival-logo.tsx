type FestivalLogoProps = {
  className?: string
}

// The festival's official mark: the three discs of pierresenlumieres.fr, redrawn as SVG.
// Decorative: the festival name always sits next to it.
const FestivalLogo = ({ className }: FestivalLogoProps) => (
  // eslint-disable-next-line @next/next/no-img-element -- a static SVG needs no optimisation
  <img
    src="/images/logo-pierres-en-lumieres.svg"
    alt=""
    aria-hidden="true"
    width={765}
    height={358}
    className={className}
  />
)

export { FestivalLogo }
