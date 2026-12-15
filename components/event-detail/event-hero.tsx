import Image from "next/image"
import type { LightboxPhoto } from "@/components/media/lightbox"
import type { PhotoSource } from "@/lib/events/photo-sources"

type EventHeroProps = {
  /** First photo of the place; absent when the event only has a festival poster. */
  hero?: LightboxPhoto
  illustration: PhotoSource | null
}

/**
 * Photo first: the place is what visitors recognise. Credits stay visible on every photo.
 * From lg the photo yields to the window height, so a two-line title and the essentials
 * (when, where, price, access) still fit above the fold at 1366×768.
 */
export const EventHero = ({ hero, illustration }: EventHeroProps) => {
  if (hero) {
    return (
      <figure className="relative mt-4 aspect-[16/10] w-full overflow-hidden sm:aspect-[2/1] md:mt-4 md:aspect-auto md:h-[clamp(240px,34vh,520px)] lg:h-[clamp(200px,min(34vh,calc(100svh-548px)),520px)]">
        <Image
          src={hero.url}
          alt={hero.alt}
          lang={hero.lang}
          fill
          sizes="100vw"
          priority
          fetchPriority="high"
          className="object-cover"
        />
        {hero.credit ? (
          <figcaption className="bg-ed-bg-deep/75 text-ed-bone text-ev-label absolute right-3 bottom-3 px-2 py-0.5 backdrop-blur-sm">
            © {hero.credit}
          </figcaption>
        ) : null}
      </figure>
    )
  }
  if (!illustration) return null
  // The festival poster repeats the site's name: decorative, never cropped, and left out on
  // short screens so the title and the dates come first.
  return (
    <div
      data-testid="event-illustration"
      className="relative mt-4 h-28 w-full bg-black sm:h-36 lg:h-44 [@media(max-height:30rem)]:hidden"
    >
      <Image
        src={illustration.url}
        alt=""
        fill
        sizes="(min-width: 1024px) 320px, 240px"
        priority
        className="object-contain"
      />
    </div>
  )
}
