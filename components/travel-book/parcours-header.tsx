export const ParcoursHeader = ({ title, lede }: { title: string; lede?: string }) => (
  <header className="mx-auto max-w-7xl px-4 pt-10 md:px-6 md:pt-14">
    {/* Focusable so the local view can move focus here after the last stop is removed. */}
    <h1
      id="parcours-title"
      tabIndex={-1}
      className="text-foreground font-display text-[clamp(2rem,1.2rem+2.4vw,3.25rem)] leading-[1.08] font-normal text-balance italic"
    >
      {title}
    </h1>
    {lede ? <p className="text-ed-bone text-ev-body mt-4 max-w-[65ch]">{lede}</p> : null}
  </header>
)
