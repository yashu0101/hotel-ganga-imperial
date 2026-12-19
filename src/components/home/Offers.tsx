import { CalendarClock, CalendarDays, Moon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Container, Section, SectionHeader } from "@/components/ui/section";
import type { Offer } from "@/lib/types";
import { cn } from "@/lib/utils";

const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
const formatDate = (value: string) =>
  new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
const counted = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** Offers that are switched on and valid today in hotel time. */
export function currentOffers(offers: Offer[]) {
  const now = today();
  return offers.filter(o => o.active && (!o.validFrom || o.validFrom <= now) && (!o.validTo || o.validTo >= now));
}

function validity(o: Offer) {
  if (o.validFrom && o.validTo) return `Valid ${formatDate(o.validFrom)} to ${formatDate(o.validTo)}`;
  if (o.validFrom) return `From ${formatDate(o.validFrom)}`;
  if (o.validTo) return `Until ${formatDate(o.validTo)}`;
  return "";
}

/** The offer's dates and conditions in words, each with the icon of its kind: when, how far ahead, how long. */
function conditions(o: Offer) {
  return [
    { Icon: CalendarDays, text: validity(o) },
    {
      Icon: CalendarClock,
      text: o.minAdvanceDays ? `Send your request at least ${counted(o.minAdvanceDays, "day")} before check-in` : "",
    },
    { Icon: Moon, text: o.minNights ? `Stay at least ${counted(o.minNights, "night")}` : "" },
  ].filter(c => c.text);
}

/** A short figure ("20%", "₹500") is set large on the stub; a phrase ("Complimentary extras") at heading size. */
const isFigure = (discount: string) => discount.trim().length <= 6;

/**
 * Home page, second section, only while an offer is current. Each offer is a voucher: a night stub with the discount
 * and the code (the code is what the guest brings to the hotel), torn along a perforated champagne-dotted edge from the
 * details: title, description, its dates and conditions, and the request link. The hotel checks the conditions and
 * applies the offer when it confirms the rate, so nothing here promises the discount.
 *
 * One offer is one wide voucher; two or four sit two to a row from 1101px; three or more, three to a row. Below
 * 1101px they stack. Each voucher lays itself out by its own width (a container query; Tailwind only builds classes
 * written out in full, hence the repeated "@min-[34rem]:"): from 34rem the stub sits beside the details, narrower it
 * sits on top (three to a row, and phones).
 */
export default function Offers({ offers }: { offers: Offer[] }) {
  const visible = currentOffers(offers);
  if (visible.length === 0) return null;
  const n = visible.length;
  return (
    // Between two band-coloured sections (the partner strip and the rooms), on the page colour: the standard section
    // padding on both sides, so the vouchers never sit on the change of colour below them.
    <Section id="offers" aria-labelledby="offers-heading">
      <Container>
        <SectionHeader>
          <h2 id="offers-heading">Current offers</h2>
          <p>
            We check each offer&apos;s dates and conditions when we confirm your rate, and apply it if your stay
            qualifies.
          </p>
        </SectionHeader>
        {/* Vouchers drift up in reading order. Hover or keyboard focus lifts one and draws a champagne line along its
            foot (motion.css section 6). */}
        <ul
          data-reveal-group="up"
          className={cn(
            "grid list-none gap-6 md:gap-8", // the room cards' spacing below
            n === 1 ? "max-w-3xl" : n % 2 === 0 ? "lg:grid-cols-2" : "lg:grid-cols-3",
          )}
        >
          {visible.map(o => (
            <li key={o.id} className="group @container flex">
              <article
                className={cn(
                  "offer-ticket m-lift m-rule relative flex flex-1 flex-col rounded-sm border border-border bg-card",
                  "@min-[34rem]:flex-row",
                )}
              >
                <div
                  className={cn(
                    "offer-stub relative flex flex-col items-center justify-center gap-5 rounded-t-[inherit] bg-night px-6 py-9 text-center text-night-ink theme-dark:bg-night-deep",
                    // Three to a row, the stubs share one height, so a two-line discount doesn't push its title down.
                    "lg:min-h-52",
                    "@min-[34rem]:w-[36%] @min-[34rem]:shrink-0 @min-[34rem]:rounded-tr-none @min-[34rem]:rounded-bl-[inherit]",
                    // The perforation: holes the colour of the page, punched along the edge it is torn from.
                    "before:pointer-events-none before:absolute before:right-4 before:-bottom-[3px] before:left-4 before:h-1.5 before:bg-[radial-gradient(circle,var(--bg)_1.6px,transparent_2.2px)] before:bg-size-[11px_6px] before:bg-repeat-x",
                    "@min-[34rem]:before:top-4 @min-[34rem]:before:-right-[3px] @min-[34rem]:before:bottom-4 @min-[34rem]:before:left-auto @min-[34rem]:before:h-auto @min-[34rem]:before:w-1.5 @min-[34rem]:before:bg-size-[6px_11px] @min-[34rem]:before:bg-repeat-y",
                  )}
                >
                  <p
                    className={cn(
                      "m-0 font-heading leading-none text-champagne-light tabular-nums lining-nums",
                      isFigure(o.discount) ? "text-5xl" : "text-2xl",
                    )}
                  >
                    {o.discount}
                  </p>
                  {o.code && (
                    <p className="m-0 inline-flex items-baseline gap-2 rounded-sm border border-champagne/70 px-3 py-1.5 text-sm">
                      <span className="text-night-muted">Code</span>
                      <strong className="num tracking-[0.12em] text-night-ink">{o.code}</strong>
                    </p>
                  )}
                  {/* The two notches where the stub tears off: half-discs of the page colour cut into the edges. */}
                  <span aria-hidden="true" className={cn(NOTCH, NOTCH_START)} />
                  <span aria-hidden="true" className={cn(NOTCH, NOTCH_END)} />
                </div>
                <div className="flex flex-1 flex-col gap-4 p-6 max-sm:p-4">
                  <h3 className="text-xl">{o.title}</h3>
                  {o.description && <p className="m-0">{o.description}</p>}
                  {conditions(o).length > 0 && (
                    <ul className="grid list-none gap-2 text-sm text-muted-foreground">
                      {conditions(o).map(({ Icon, text }) => (
                        <li key={text} className="flex items-start gap-2.5">
                          <Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-champagne" />
                          {text}
                        </li>
                      ))}
                    </ul>
                  )}
                  <div className="mt-auto pt-2">
                    <Button asChild variant="outline">
                      <a
                        href={
                          "/book?offer=" +
                          encodeURIComponent(o.title) +
                          (o.code ? "&code=" + encodeURIComponent(o.code) : "")
                        }
                      >
                        Request this offer<span className="sr-only">: {o.title}</span>
                      </a>
                    </Button>
                  </div>
                </div>
              </article>
            </li>
          ))}
        </ul>
      </Container>
    </Section>
  );
}

/**
 * A notch: a half-disc of the page colour at each end of the stub's torn edge, laid over the card's border (hence the
 * 1px) and drawn wholly inside the card, so it never widens the page. Its outline, open on the card's edge, is the
 * notch's rim. Narrow vouchers tear across the foot of the stub (notches left and right); wide ones down its right side
 * (notches top and bottom).
 */
const NOTCH = "offer-notch pointer-events-none absolute z-1 border border-border bg-background";
const NOTCH_START = cn(
  "bottom-0 -left-px h-5 w-2.5 translate-y-1/2 rounded-r-full border-l-0",
  "@min-[34rem]:-top-px @min-[34rem]:right-0 @min-[34rem]:bottom-auto @min-[34rem]:left-auto @min-[34rem]:h-2.5 @min-[34rem]:w-5 @min-[34rem]:translate-x-1/2 @min-[34rem]:translate-y-0 @min-[34rem]:rounded-tr-none @min-[34rem]:rounded-b-full @min-[34rem]:border-t-0 @min-[34rem]:border-l",
);
const NOTCH_END = cn(
  "-right-px bottom-0 h-5 w-2.5 translate-y-1/2 rounded-l-full border-r-0",
  "@min-[34rem]:right-0 @min-[34rem]:-bottom-px @min-[34rem]:h-2.5 @min-[34rem]:w-5 @min-[34rem]:translate-x-1/2 @min-[34rem]:translate-y-0 @min-[34rem]:rounded-bl-none @min-[34rem]:rounded-t-full @min-[34rem]:border-r @min-[34rem]:border-b-0",
);
