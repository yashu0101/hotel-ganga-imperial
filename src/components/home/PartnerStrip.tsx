import Icon, { NewTabNote } from "@/components/ui/icon";
import { Container } from "@/components/ui/section";
import { TRAVEL_PARTNER_URL } from "@/lib/config";

/**
 * Home page, straight after the hero: the hotel's travel partner, as the hotel asked (14 December 2026). The name links
 * to Atlas Tour & Travels' own site in a new tab. `rel` leaves out `noreferrer` on purpose, so Atlas's visitor stats can
 * show that people came from the hotel (the referrer policy sends only the hotel's origin).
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
            <a href={TRAVEL_PARTNER_URL} target="_blank" rel="noopener" className="font-heading text-lg">
              Atlas Tour &amp;{" "}
              {/* The last word and the icon never part, so the icon can't wrap onto a line of its own. */}
              <span className="whitespace-nowrap">
                Travels
                <Icon name="external" className="ml-1 size-[0.8em]" />
              </span>
              <NewTabNote />
            </a>
            , <span className="whitespace-nowrap">founded in 1983</span>
          </span>
        </p>
      </Container>
    </aside>
  );
}
