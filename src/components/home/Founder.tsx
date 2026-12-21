import Image from "next/image";
import { Container, Section } from "@/components/ui/section";
import { FOUNDER } from "@/lib/config";

/**
 * The hotel's founder (home and Contact pages, just above "Meet our team"): his framed portrait on a night panel, his
 * story, the businesses he founded in the order he founded them, and his motto. Content: `FOUNDER` in config.ts.
 *
 * The portrait carries its own gold frame and red curtain, so it gets no border; the champagne of the timeline and the
 * motto's rule picks up that frame. Portrait beside the text from 901px, above it below that.
 *
 * Motion (motion.css, block 8): the framed portrait is unveiled from its foot up and settles into place, its story
 * drifts up beside it, the timeline's line draws in the reading direction and each business arrives on it in the
 * order he founded them, and the motto comes into focus last. Hovering the portrait warms it like lamplight; hovering a
 * business lights its mark on the line.
 */
export default function Founder() {
  const f = FOUNDER;
  return (
    // In the dark theme the page is already night: rules keep the panel from running into its neighbours.
    <Section
      night
      aria-labelledby="founder-heading"
      // m-open: the panel widens to the full page as it scrolls in (motion.css block 12).
      className="m-open theme-dark:border-y theme-dark:border-night-line"
    >
      <Container className="grid items-center gap-10 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:gap-16">
        <Image
          src={f.photo.src}
          width={f.photo.width}
          height={f.photo.height}
          alt={`${f.name}, founder of Hotel Ganga Imperial`}
          sizes="(max-width:900px) min(88vw, 400px), 40vw"
          data-reveal="unveil"
          className="founder-portrait h-auto w-full max-w-100 shadow-[0_32px_64px_-24px_rgb(var(--scrim-rgb)/0.75)] md:max-w-none"
        />
        <div className="min-w-0">
          <h2 id="founder-heading" data-reveal="up">
            {f.name}
          </h2>
          <p data-reveal="up" className="mt-2 mb-0 font-heading text-lg text-champagne">
            {f.title}
          </p>
          <div data-reveal-group="up" className="mt-6 grid gap-4 text-muted-foreground">
            {f.story.map(p => (
              <p key={p.slice(0, 32)} className="m-0 max-w-[62ch]">
                {p}
              </p>
            ))}
          </div>
          {/* A timeline, oldest first: a line with a gold mark per business (down the side on phones, across above).
              The line is the list's ::before (padded like the 1px border it replaces) so it can be drawn in. */}
          <ol
            aria-label="Businesses he founded"
            data-reveal="fade"
            className="founder-timeline relative mt-10 grid list-none gap-5 pl-[25px] before:absolute before:inset-y-0 before:left-0 before:w-px before:bg-champagne/50 sm:grid-cols-3 sm:gap-6 sm:pt-[25px] sm:pl-0 sm:before:inset-x-0 sm:before:top-0 sm:before:bottom-auto sm:before:h-px sm:before:w-auto"
          >
            {f.ventures.map(v => (
              <li
                key={v.name}
                className="relative before:absolute before:top-2 before:-left-[29.5px] before:size-2.5 before:rounded-full before:bg-champagne sm:before:-top-[29.5px] sm:before:left-0"
              >
                <span className="block font-heading text-lg leading-snug">{v.name}</span>
                {v.since && <span className="num text-sm text-muted-foreground">Est. {v.since}</span>}
              </li>
            ))}
          </ol>
          <p
            data-reveal="fade"
            data-reveal-delay="450"
            className="founder-motto mt-10 mb-0 max-w-none border-l-2 border-champagne pl-5 font-heading text-2xl leading-snug"
          >
            {f.motto}
          </p>
        </div>
      </Container>
    </Section>
  );
}
