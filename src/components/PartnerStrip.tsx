import { Container } from "@/components/ui/section";

/**
 * Home page, straight after the hero: the hotel's travel partner, as the hotel asked (14 December 2026). Plain text,
 * with no link until the hotel gives Atlas Tour & Travels' web address.
 */
export default function PartnerStrip() {
  return (
    <aside aria-label="Our travel partner" className="border-b border-line bg-band py-6">
      <Container>
        {/* A quiet reveal: the label fades in, then the partner's name drifts up beside it. */}
        <p
          data-reveal-group="fade"
          className="m-0 flex max-w-none flex-wrap items-baseline justify-center gap-x-3 gap-y-1 text-center text-base"
        >
          <span className="text-xs font-bold tracking-[0.12em] text-muted-foreground uppercase">
            Our travel partner:
          </span>{" "}
          {/* The delay keeps the name after the label even where it sits higher on the line (baseline alignment). */}
          <span data-reveal="up" data-reveal-delay="180">
            <span className="font-heading text-lg">Atlas Tour &amp; Travels</span>, founded in 1983
          </span>
        </p>
      </Container>
    </aside>
  );
}
