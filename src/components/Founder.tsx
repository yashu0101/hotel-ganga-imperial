import Image from "next/image";
import { Container, Section } from "@/components/ui/section";
import { FOUNDER } from "@/lib/config";

/**
 * The hotel's founder (home and Contact pages, just above "Meet our team"): his framed portrait on a night panel, his
 * story, the businesses he founded in the order he founded them, and his motto. Content: `FOUNDER` in config.ts.
 *
 * The portrait carries its own gold frame and red curtain, so it gets no border; the brass of the timeline and the
 * motto's rule picks up that frame. Portrait beside the text from 901px, above it below that.
 */
export default function Founder() {
  const f = FOUNDER;
  return (
    // In the dark theme the page is already night: rules keep the panel from running into its neighbours.
    <Section night aria-labelledby="founder-heading" className="theme-dark:border-y theme-dark:border-night-line">
      <Container className="grid items-center gap-10 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:gap-16">
        <Image
          src={f.photo.src}
          width={f.photo.width}
          height={f.photo.height}
          alt={`${f.name}, founder of Hotel Ganga Imperial`}
          sizes="(max-width:900px) min(88vw, 400px), 40vw"
          className="h-auto w-full max-w-100 shadow-[0_32px_64px_-24px_rgb(0_0_0/0.75)] md:max-w-none"
        />
        <div className="min-w-0">
          <h2 id="founder-heading">{f.name}</h2>
          <p className="mt-2 mb-0 font-heading text-lg text-brass">{f.title}</p>
          <div className="mt-6 grid gap-4 text-muted-foreground">
            {f.story.map(p => (
              <p key={p.slice(0, 32)} className="m-0 max-w-[62ch]">
                {p}
              </p>
            ))}
          </div>
          {/* A timeline, oldest first: a line with a brass mark per business (down the side on phones, across above). */}
          <ol
            aria-label="Businesses he founded"
            className="mt-10 grid list-none gap-5 border-l border-brass/50 pl-6 sm:grid-cols-3 sm:gap-6 sm:border-t sm:border-l-0 sm:pt-6 sm:pl-0"
          >
            {f.ventures.map(v => (
              <li
                key={v.name}
                className="relative before:absolute before:top-2 before:-left-[29.5px] before:size-2.5 before:rounded-full before:bg-brass sm:before:-top-[29.5px] sm:before:left-0"
              >
                <span className="block font-heading text-lg leading-snug">{v.name}</span>
                {v.since && <span className="num text-sm text-muted-foreground">Est. {v.since}</span>}
              </li>
            ))}
          </ol>
          <p className="mt-10 mb-0 max-w-none border-l-2 border-brass pl-5 font-heading text-2xl leading-snug">
            {f.motto}
          </p>
        </div>
      </Container>
    </Section>
  );
}
