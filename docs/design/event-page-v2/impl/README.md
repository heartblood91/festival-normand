# Photo first: variants compared

PO decision 7 puts the photo on the first screen, with the title and the key information
right after it or over its lower part. Two variants were captured on
`/fr/evenement/visite-nocturne-chateau-falaise` (next dev, seed data, 2026-11-26), viewport only.

| Size      | Variant A                 | Variant B                 |
| --------- | ------------------------- | ------------------------- |
| 1366×768  | `variant-a-1366x768.jpg`  | `variant-b-1366x768.jpg`  |
| 1920×1080 | `variant-a-1920x1080.jpg` | `variant-b-1920x1080.jpg` |
| 1440×900  | `variant-a-1440x900.jpg`  | `variant-b-1440x900.jpg`  |
| 768×1024  | `variant-a-768x1024.jpg`  | `variant-b-768x1024.jpg`  |
| 390×844   | `variant-a-390x844.jpg`   | `variant-b-390x844.jpg`   |
| 360×740   | `variant-a-360x740.jpg`   | `variant-b-360x740.jpg`   |

- **A: photo, then the title block.** Full-bleed hero right after the breadcrumb (16:10 on
  phones, 2:1 from `sm`, `clamp(280px, 42vh, 520px)` from `md`), then chips, h1, Quand/Où/Tarif/
  Accessibilité and the actions.
- **B: overlay.** A taller hero (`clamp(480px, 70vh, 720px)` from `md`) with the chips, h1 and
  essentials laid over its lower part on a dark gradient. Phones stack as in A.

Measured positions (top–bottom, px from the top of the viewport; the site header and the
breadcrumb take the first 292px on desktop, 208px on phones):

| Size      | A hero  | A h1    | A essentials | B hero    | B h1    | B essentials |
| --------- | ------- | ------- | ------------ | --------- | ------- | ------------ |
| 1366×768  | 292–615 | 683–741 | 765–869      | 292–830   | 635–694 | 718–822      |
| 1920×1080 | 292–746 | 814–873 | 897–1000     | 292–1012  | 818–876 | 900–1004     |
| 1440×900  | 292–670 | 738–797 | 821–925      | 292–922   | 728–786 | 810–914      |
| 768×1024  | 292–722 | 790–831 | 855–1144     | 292–1009  | 647–689 | 713–1001     |
| 390×844   | 208–452 | 516–576 | 596–909      | same as A |         |              |
| 360×740   | 208–433 | 497–556 | 576–889      | same as A |         |              |

## Choice: A

- The photo is fully visible at every size and the title follows it on the first screen. At
  1920×1080 the essentials are on the first screen too; at 1366×768 they start right below it.
- Contrast does not depend on the photo. In B the chips, the h1 and the essentials sit on a
  gradient over an arbitrary editor or Tourinsoft image. A bright sky or a white façade
  can drop below the RGAA 3.2 ratios, and the amber chip is already weak in
  `variant-b-768x1024.jpg`.
- B hides half the photo behind text at 768×1024 and below 900px of height, which works
  against the reason the photo comes first.
- Long titles and English copy grow the block downward in A. In B they climb over the
  photo, and a three-line title would cover most of it.
- One structure at every width, so there are no breakpoint-only absolute positions and no
  credit moved to the top corner.

The site header (millennium ribbon, utility bar, navigation and tapestry) takes 292px on
desktop. It is shared by every page and is left unchanged here. Making it shorter on the
event page would bring the essentials onto the first screen at 1366×768.
