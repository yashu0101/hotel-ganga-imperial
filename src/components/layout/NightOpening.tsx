import Image from "next/image";
import { ArrowDown } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Container, Eyebrow } from "@/components/ui/section";
import { cn } from "@/lib/utils";

/** Each heading line is its own mask, with room for descenders and the italic's overhang (as on /rooms). */
const LINE = "-mx-[0.06em] -mb-[0.1em] block overflow-hidden px-[0.06em] pb-[0.1em]";

/** The opening's quiet links: "See the halls ↓" and the like, in the label face, as on /rooms. */
export const OPENING_LINK =
  "group inline-flex items-center gap-3 font-label text-xs font-semibold tracking-[0.14em] text-foreground uppercase no-underline";

/** A link down the page from the opening ("See the menu"), its arrow dipping on hover and focus. */
export function OpeningLinkDown({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} className={OPENING_LINK}>
      {children}
      <ArrowDown
        aria-hidden="true"
        className="size-4 transition-[translate] duration-450 ease-(--m-ease) motion-safe:group-hover:translate-y-1 motion-safe:group-focus-visible:translate-y-1"
      />
    </a>
  );
}

/**
 * A lamp's warmth behind a night panel's aside (on the right from 901px, below the words on phones), and the words'
 * side kept dark enough to read. Laid inside an `absolute inset-0` layer behind the panel's content.
 */
export function NightGlow() {
  return (
    <div className="absolute inset-0 bg-[radial-gradient(ellipse_55%_65%_at_78%_55%,color-mix(in_srgb,var(--champagne)_20%,transparent),transparent_70%),linear-gradient(90deg,color-mix(in_srgb,var(--forest-deep)_92%,transparent)_0%,color-mix(in_srgb,var(--forest-deep)_70%,transparent)_50%,color-mix(in_srgb,var(--forest-deep)_45%,transparent)_100%)] max-md:bg-[radial-gradient(ellipse_80%_45%_at_50%_85%,color-mix(in_srgb,var(--champagne)_18%,transparent),transparent_70%),linear-gradient(0deg,color-mix(in_srgb,var(--forest-deep)_75%,transparent),color-mix(in_srgb,var(--forest-deep)_90%,transparent))]" />
  );
}

/**
 * The frame round an opening's aside: an ivory mat with a gold hairline set off behind it, like a print laid on the
 * night panel. Its size is the aside's own (380px at most), so a small photo is never stretched.
 */
export function OpeningFrame({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <div className={cn("relative w-full max-w-95", className)}>
      <div aria-hidden="true" className="absolute inset-0 translate-x-3 translate-y-3 border border-champagne/50" />
      <div className="relative bg-ivory p-2.5 text-charcoal shadow-[0_30px_60px_-30px_rgb(var(--scrim-rgb)/0.85)]">
        {children}
      </div>
    </div>
  );
}

/**
 * A photo as an opening's aside, at its own size in the frame, with its disclosure when it is representative.
 * `alt` is the photo's description for guests (empty when the heading beside it already says it all).
 */
export function OpeningPrint({
  src,
  alt,
  label,
  width = 380,
  height = 285,
}: {
  src: string;
  alt: string;
  /** "Representative photo", or "" for the hotel's own. */
  label: string;
  width?: number;
  height?: number;
}) {
  return (
    <OpeningFrame>
      <figure className="relative m-0 overflow-hidden">
        <Image
          src={src}
          alt={alt}
          width={width}
          height={height}
          sizes="(max-width: 600px) 90vw, 360px"
          preload
          loading="eager"
          className="block h-auto w-full"
        />
        {label && (
          <Badge variant="overlay" className="absolute bottom-3 left-3 z-1">
            {label}
          </Badge>
        )}
      </figure>
    </OpeningFrame>
  );
}

/**
 * The opening of /dining and the banquet pages, in the rooms pages' editorial style
 * (docs/superpowers/specs/2026-12-19-rooms-editorial-design.md): under the clear navbar (the page passes `overlay` to
 * InteriorShell), a night panel with the eyebrow, a heading in two lines (the second in italic gold), a lede and quiet
 * links, and an aside beside them from 901px (below them on phones). /rooms opens on a room photo edge to edge; these
 * pages have no photo that large yet (the restaurant has none, the banquet photo is small and representative), so
 * the panel is forest green with a lamp-warm glow, and a photo sits in its frame at its own size (`OpeningPrint`).
 * `backdrop` lays a photo behind the panel, blurred to its colours only.
 *
 * Like /rooms, it pulls itself up by the header's box (`-mt-header-top`) and pads its words down by the same amount.
 * Motion (CSS only): the heading's lines rise in their masks, then the lede and the links, while the aside is unveiled
 * from its foot. In print the glow and backdrop are left out.
 */
export default function NightOpening({
  titleId,
  eyebrow,
  title,
  lede,
  crumbs,
  links,
  aside,
  backdrop,
  children,
}: {
  titleId: string;
  eyebrow: string;
  /** The h1 in one or two lines: the second is set in italic champagne. */
  title: [string] | [string, string];
  lede?: React.ReactNode;
  /** The breadcrumb, on pages below a section. */
  crumbs?: React.ReactNode;
  links?: React.ReactNode;
  aside?: React.ReactNode;
  backdrop?: string;
  /** Between the lede and the links: a row of facts. */
  children?: React.ReactNode;
}) {
  const [first, second] = title;
  return (
    <section
      aria-labelledby={titleId}
      className="night relative isolate -mt-header-top overflow-clip bg-night-deep print:bg-transparent print:[--muted:#333] print:[--text:#000]"
    >
      <div aria-hidden="true" className="absolute inset-0 -z-1 print:hidden">
        {backdrop && (
          // Fades in (filter animations would drop the blur mid-way) and drifts with the scroll.
          <div className="m-enter-fade absolute inset-0">
            <div className="m-parallax absolute inset-0">
              {/* Blurred, so a small copy will do: the size the framed print loads, so it is one download. On screen
                  when the page opens, so it loads at once. */}
              <Image
                src={backdrop}
                alt=""
                fill
                sizes="380px"
                loading="eager"
                className="scale-125 object-cover opacity-40 blur-2xl"
              />
            </div>
          </div>
        )}
        <NightGlow />
      </div>
      <Container
        className={cn(
          "grid items-center gap-x-16 gap-y-12 pt-[calc(var(--header-top-h)+2.5rem)] pb-14 md:pt-[calc(var(--header-top-h)+4rem)] md:pb-20 print:min-h-0",
          // With an aside, the panel is tall enough to frame it; without one, the words set its height.
          aside && "md:min-h-[min(78svh,760px)] md:grid-cols-[minmax(0,1fr)_auto]",
        )}
      >
        <div className="min-w-0">
          {crumbs}
          <Eyebrow className="m-enter-fade mb-5 text-champagne [--enter-i:0] print:text-champagne-deep">
            {eyebrow}
          </Eyebrow>
          {/* A step below /rooms' size: the aside shares the row, and a line such as "Weddings and banquets" stays whole. */}
          <h1
            id={titleId}
            className="m-0 font-heading text-[clamp(2.5rem,1.25rem+4vw,4.25rem)] leading-[1.04] font-normal tracking-[-0.02em] text-foreground"
          >
            <span className={LINE}>
              <span className="m-enter-line block [--enter-i:1]">{first}</span>
            </span>
            {second && (
              <>
                {" "}
                <span className={LINE}>
                  <em className="m-enter-line block text-champagne-light [--enter-delay:120ms] [--enter-i:1] print:text-champagne-deep">
                    {second}
                  </em>
                </span>
              </>
            )}
          </h1>
          {lede && (
            <p className="m-enter mt-6 mb-0 max-w-[540px] text-lg leading-normal text-foreground [--enter-i:3.5]">
              {lede}
            </p>
          )}
          {children}
          {links && (
            <div className="m-enter mt-8 flex flex-wrap items-center gap-x-8 gap-y-4 [--enter-i:4.5] print:hidden">
              {links}
            </div>
          )}
        </div>
        {aside && (
          <div className="m-enter-unveil flex justify-center [--enter-i:2] md:justify-end max-md:pr-3">{aside}</div>
        )}
      </Container>
    </section>
  );
}
