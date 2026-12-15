"use client"

import { useMemo, type ReactNode } from "react"
import ReactMarkdown from "react-markdown"
import remarkGfm from "remark-gfm"
import rehypeRaw from "rehype-raw"
import rehypeSanitize, { defaultSchema, type Options as SanitizeSchema } from "rehype-sanitize"
import type { Components } from "react-markdown"
import { useLocale, useTranslations } from "next-intl"
import { extractYouTubeId, YouTubeEmbed } from "@/components/news/youtube-embed"
import { parseCalloutVariant, type CalloutVariant } from "@/lib/admin/editor-blocks"
import { cn } from "@/lib/utils"
import { toLocale } from "@/lib/i18n/config"
import { localizeHref } from "@/lib/i18n/href"
import { BUTTON_PRIMARY, HEADING_2, HEADING_3 } from "@/lib/ui/classes"

type HastNode = { properties?: Record<string, unknown> }

/**
 * Editor and imported HTML is rendered raw: keep only what the editor makes
 * (blocks, tables, embeds). Scripts, event handlers, styles and
 * javascript: URLs are dropped.
 */
const sanitizeSchema: SanitizeSchema = {
  ...defaultSchema,
  tagNames: [...(defaultSchema.tagNames ?? []), "u", "iframe", "colgroup", "col"],
  attributes: {
    ...defaultSchema.attributes,
    a: [...(defaultSchema.attributes?.a ?? []), "dataBlock"],
    div: [...(defaultSchema.attributes?.div ?? []), "dataBlock", "dataVariant", "dataYoutubeVideo"],
    p: ["dataBlock"],
    iframe: ["src", "allowFullScreen"],
  },
  protocols: {
    ...defaultSchema.protocols,
    href: [...(defaultSchema.protocols?.href ?? []), "tel"],
  },
}

// Blocks inserted by the page editor carry a data-block attribute.
const blockOf = (node: HastNode | undefined) => node?.properties?.dataBlock

type CalloutProps = { variant: CalloutVariant; children: ReactNode }

const Callout = ({ variant, children }: CalloutProps) => {
  const t = useTranslations("a11y")
  const label = variant === "important" ? t("calloutImportant") : t("calloutInfo")
  return (
    <div
      role="note"
      aria-label={label}
      data-block="callout"
      data-variant={variant}
      className={
        variant === "important"
          ? "border-primary bg-ed-bg-soft my-8 border-2 px-6 pt-5 pb-1"
          : "border-primary/60 bg-ed-bg-soft my-8 border-l-2 px-6 pt-5 pb-1"
      }
    >
      <p aria-hidden="true" className="text-primary text-ev-label mb-3 font-medium">
        {label}
      </p>
      {children}
    </div>
  )
}

type CtaLinkProps = { href?: string; children: ReactNode }

const CtaLink = ({ href, children }: CtaLinkProps) => {
  const t = useTranslations("a11y")
  const locale = toLocale(useLocale())
  const external = !!href?.startsWith("http")
  return (
    <a
      href={localizeHref(href, locale)}
      data-block="cta-link"
      className={cn(BUTTON_PRIMARY, "no-underline")}
      {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
    >
      {children}
      {external && <span className="sr-only"> {t("newTab")}</span>}
    </a>
  )
}

const InlineLink = ({ href, children }: CtaLinkProps) => {
  const locale = toLocale(useLocale())
  return (
    <a
      href={localizeHref(href, locale)}
      className="text-primary hover:text-ed-amber-soft underline underline-offset-4 transition-colors"
      {...(href?.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}
    >
      {children}
    </a>
  )
}

const EmbeddedFrame = ({ src, title }: { src?: string; title?: string }) => {
  const t = useTranslations("a11y")
  return (
    <div className="my-7 aspect-video w-full overflow-hidden">
      <iframe
        src={src}
        title={title || t("embeddedContent")}
        className="h-full w-full"
        loading="lazy"
        // No navigation of our page from inside the embed.
        sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-forms"
        referrerPolicy="strict-origin-when-cross-origin"
      />
    </div>
  )
}

// Images, iframes and YouTube links become blocks: a <p> around them would be invalid HTML.
const renderParagraph =
  (className: string): Components["p"] =>
  ({ children, node }) => {
    if (blockOf(node) === "cta") {
      return <div className="my-8">{children}</div>
    }
    const hasBlockChildren = node?.children?.some(
      (child: { type?: string; tagName?: string; properties?: { href?: string } }) =>
        child.type === "element" &&
        (["img", "iframe"].includes(child.tagName ?? "") ||
          (child.tagName === "a" &&
            !!child.properties?.href &&
            !!extractYouTubeId(child.properties.href)))
    )
    const Tag = hasBlockChildren ? "div" : "p"
    return <Tag className={className}>{children}</Tag>
  }

const BODY = "text-ed-bone text-ev-body font-sans md:text-lg/[1.7]"

const components: Components = {
  // Page already has an h1, so markdown headings start at h2.
  h1: ({ children }) => <h2 className={cn(HEADING_2, "mt-12 mb-4")}>{children}</h2>,
  h2: ({ children }) => <h2 className={cn(HEADING_2, "mt-12 mb-4")}>{children}</h2>,
  h3: ({ children }) => <h3 className={cn(HEADING_3, "mt-8 mb-3")}>{children}</h3>,
  div: ({ children, node, ...props }) =>
    blockOf(node) === "callout" ? (
      <Callout variant={parseCalloutVariant(String(node?.properties?.dataVariant ?? ""))}>
        {children}
      </Callout>
    ) : (
      <div {...props}>{children}</div>
    ),
  p: renderParagraph(cn(BODY, "mb-5 text-pretty")),
  ul: ({ children }) => (
    <ul className={cn(BODY, "marker:text-primary mb-5 ml-6 list-disc space-y-2")}>{children}</ul>
  ),
  ol: ({ children }) => (
    <ol className={cn(BODY, "marker:text-primary mb-5 ml-6 list-decimal space-y-2")}>{children}</ol>
  ),
  // Links in a list item sit in a sentence: inline links, exempt from target size (WCAG 2.5.8).
  li: ({ children }) => <li data-inline-links>{children}</li>,
  strong: ({ children }) => <strong className="text-foreground font-semibold">{children}</strong>,
  em: ({ children }) => <em className="italic">{children}</em>,
  a: ({ href, children, node }) => {
    if (blockOf(node) === "cta-link") return <CtaLink href={href}>{children}</CtaLink>
    if (href) {
      const youtubeId = extractYouTubeId(href)
      if (youtubeId) {
        return (
          <YouTubeEmbed
            videoId={youtubeId}
            title={typeof children === "string" ? children : undefined}
          />
        )
      }
    }
    return <InlineLink href={href}>{children}</InlineLink>
  },
  iframe: ({ src, title }) => {
    const youtubeId = typeof src === "string" ? extractYouTubeId(src) : null
    if (youtubeId) return <YouTubeEmbed videoId={youtubeId} title={title} />
    return <EmbeddedFrame src={typeof src === "string" ? src : undefined} title={title} />
  },
  // The caption comes from the Markdown title (![alt](src "Caption")), never from the alt.
  img: ({ src, alt, title }) => (
    <figure className="my-7">
      {/* CMS markdown images have unpredictable dimensions — keep native <img> to avoid layout issues */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt ?? ""} className="w-full" loading="lazy" />
      {title ? (
        <figcaption className="text-ed-mute text-ev-label mt-2.5 text-center">{title}</figcaption>
      ) : null}
    </figure>
  ),
  blockquote: ({ children }) => (
    <blockquote className={cn(BODY, "border-primary text-foreground my-7 border-l-2 pl-6")}>
      {children}
    </blockquote>
  ),
  hr: () => <hr className="border-primary/20 my-10" aria-hidden="true" />,
}

// Event page "Au programme": headings sit below the section h2.
const readingComponents: Components = {
  ...components,
  h1: ({ children }) => <h3 className={cn(HEADING_3, "mt-10 mb-4")}>{children}</h3>,
  h2: ({ children }) => <h3 className={cn(HEADING_3, "mt-10 mb-4")}>{children}</h3>,
  h3: ({ children }) => (
    <h4 className="text-foreground text-ev-data mt-8 mb-3 font-sans font-semibold">{children}</h4>
  ),
}

// Long pages: h2 and h3 get the anchor their "On this page" link points to.
const anchoredComponents = (headingIds: Readonly<Record<number, string>>): Components => {
  const idOf = (node: { position?: { start: { line: number } } } | undefined) =>
    node?.position ? headingIds[node.position.start.line] : undefined
  return {
    ...components,
    h1: ({ children, node }) => (
      <h2 id={idOf(node)} className={cn(HEADING_2, "mt-12 mb-4")}>
        {children}
      </h2>
    ),
    h2: ({ children, node }) => (
      <h2 id={idOf(node)} className={cn(HEADING_2, "mt-12 mb-4")}>
        {children}
      </h2>
    ),
    h3: ({ children, node }) => (
      <h3 id={idOf(node)} className={cn(HEADING_3, "mt-8 mb-3")}>
        {children}
      </h3>
    ),
  }
}

type MarkdownContentProps = {
  content: string
  /** "fr" when an English page shows the French text because no translation exists. */
  lang?: string
  /** "reading" is the event page body, whose headings sit under a section h2. */
  variant?: "default" | "reading"
  /** Anchor ids by source line, from `markdownHeadings` (default variant only). */
  headingIds?: Readonly<Record<number, string>>
}

const MarkdownContent = ({
  content,
  lang,
  variant = "default",
  headingIds,
}: MarkdownContentProps) => {
  const rendered = useMemo(
    () =>
      variant === "reading"
        ? readingComponents
        : headingIds
          ? anchoredComponents(headingIds)
          : components,
    [variant, headingIds]
  )
  return (
    <div lang={lang} className="max-w-none break-words">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeRaw, [rehypeSanitize, sanitizeSchema]]}
        components={rendered}
      >
        {content}
      </ReactMarkdown>
    </div>
  )
}

export { MarkdownContent }
