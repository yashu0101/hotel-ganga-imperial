import Image from "next/image";
import Link from "next/link";
import StayBar from "@/components/home/StayBar";
import { Button } from "@/components/ui/button";
import Icon from "@/components/ui/icon";
import { Container } from "@/components/ui/section";
import { PHOTOS, RESTAURANT_FULL_NAME } from "@/lib/config";
import type { Room } from "@/lib/types";

const COUNTS = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];

/** "A, B and C". */
const listed = (items: string[]) =>
  items.length < 2 ? items.join("") : items.slice(0, -1).join(", ") + " and " + items[items.length - 1];

/** Each heading line is its own mask, with room for descenders and the italic's overhang. */
const LINE = "hero-line -mx-[0.06em] -mb-[0.1em] block overflow-hidden px-[0.06em] pb-[0.1em]";
/** The welcome's two links: small spaced capitals in night ink, the arrow nudging along on hover and focus. */
const ACTION = "group text-xs font-bold tracking-[0.18em] text-foreground uppercase";

/**
 * The first screen (docs/superpowers/specs/2026-12-19-hero-full-photo-design.md): the hotel's night facade, edge to
 * edge under the clear navbar (the home page passes `Header overlay`), the welcome on its darkened left and the
 * dates panel at its foot.
 *
 * The section pulls itself up by the header's box (`-mt-header-top`) and pads the welcome down by the same amount,
 * so the photo starts at the very top while the page's flow is unchanged.
 *
 * Layout: from 901px the photo covers the whole section (at least one screen tall): the welcome is centred in the
 * space above the panel, and the two share the container's left edge. Below that the photo fills the screen above
 * the phone bar with the welcome at its foot, and the panel follows on the page colour. One photo layer does both:
 * `.hero-welcome` is `relative` on phones and `static` from 901px, so the layer's containing block is the welcome
 * there and the whole section here.
 *
 * Colours: the photo and the welcome are a night panel (the same in both themes); the panel follows the page's theme.
 * In print the photo is left out and the welcome prints in dark ink.
 */
export default function Hero({ rooms, hallCount }: { rooms: Room[]; hallCount: number }) {
  const count = COUNTS[rooms.length] ?? String(rooms.length);
  const roomTypes = `${count} room type${rooms.length === 1 ? "" : "s"}`;
  // The welcome names what the hotel offers; the price waits for the Rooms section (and /rooms), 18 December 2026.
  const offer = [
    rooms.length ? roomTypes : "Comfortable rooms",
    `the ${RESTAURANT_FULL_NAME}`,
    ...(hallCount > 1 ? ["banquet halls for weddings and events"] : hallCount === 1 ? ["a banquet hall"] : []),
  ];

  return (
    <section
      aria-labelledby="hero-title"
      className="hero relative isolate -mt-header-top flex flex-col md:min-h-[max(100svh,640px)]"
    >
      <div className="hero-welcome night relative flex min-h-[calc(100svh-var(--bar-h))] flex-col justify-end bg-transparent pt-header-top pb-8 md:static md:min-h-0 md:flex-1 md:justify-center md:pb-10 print:min-h-0 print:[--muted:#333] print:[--text:#000]">
        <div className="hero-photo absolute inset-0 -z-1 overflow-clip bg-night-deep print:hidden">
          <div className="hero-parallax m-parallax absolute inset-0">
            <Image
              src={PHOTOS.exterior.src}
              alt="Hotel Ganga Imperial at night, its name lit in brass letters above the entrance"
              fill
              sizes="100vw"
              preload
              loading="eager"
              className="m-dusk object-cover object-[50%_55%]"
            />
          </div>
          {/* Keeps the text over the photo readable: from the foot on phones; from the left, with a little at the
              top (the navbar) and the foot (the panel), from 901px. On phones the welcome's text always starts about
              30rem above the foot, whatever the screen's height (so at 40–75% of the photo, right over the lit sign
              on many phones): a second layer, measured in rem, keeps that much of the foot dark, and grows with a
              larger browser font. */}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-[linear-gradient(0deg,rgb(11_17_32/0.75)_0%,rgb(11_17_32/0.75)_34rem,transparent_46rem),linear-gradient(0deg,rgb(11_17_32/0.94)_0%,rgb(11_17_32/0.72)_42%,rgb(11_17_32/0.15)_68%,rgb(11_17_32/0.5)_100%)] md:bg-[linear-gradient(90deg,rgb(11_17_32/0.93)_0%,rgb(11_17_32/0.8)_36%,rgb(11_17_32/0.3)_62%,transparent_82%),linear-gradient(0deg,rgb(11_17_32/0.75),transparent_38%),linear-gradient(180deg,rgb(11_17_32/0.55),transparent_22%)]"
          />
        </div>
        <Container>
          <div className="max-w-[740px]">
            <p className="m-enter-fade mb-5 flex items-center gap-3 text-xs font-bold tracking-[0.26em] text-brass uppercase [--enter-i:0]">
              <span aria-hidden="true">✦</span>
              <span>Varanasi, Uttar Pradesh</span>
            </p>
            <h1 id="hero-title" className="m-0 font-heading text-6xl font-light tracking-[-0.02em] text-foreground">
              <span className={LINE}>
                <span className="m-enter-line block [--enter-i:1]">A warm welcome</span>
              </span>{" "}
              <span className={LINE}>
                <span className="m-enter-line block text-[color-mix(in_oklab,var(--brass)_72%,white)] italic [--enter-delay:120ms] [--enter-i:1] print:text-bronze">
                  in Sarnath
                </span>
              </span>
            </h1>
            {/* hero-lede: e2e hook (pages.spec.ts), no styling attached. */}
            <p className="hero-lede m-enter mt-6 mb-8 max-w-[540px] text-lg leading-normal text-foreground [--enter-i:3.5]">
              {listed(offer)}, all under one roof.
            </p>
            <div className="hero-actions flex flex-wrap items-center gap-x-5 gap-y-2 max-md:flex-col max-md:items-stretch">
              <Button
                asChild
                variant="outline"
                className={`${ACTION} m-enter min-h-13 border-current px-6 [--enter-i:4.5] hover:bg-foreground hover:text-night in-[.night]:hover:bg-foreground`}
              >
                <Link href="/rooms">
                  Explore our rooms
                  <Icon name="arrow-right" className="m-nudge" />
                </Link>
              </Button>
              <Button asChild variant="link" className={`${ACTION} m-enter [--enter-i:5.5]`}>
                <Link href="/banquet">
                  Plan a banquet
                  <Icon name="arrow-right" className="m-nudge" />
                </Link>
              </Button>
            </div>
          </div>
        </Container>
      </div>

      <div className="hero-panel relative bg-background py-6 md:bg-transparent md:pt-0 md:pb-10">
        <Container className="relative">
          {/* Decorative: a "Scroll" cue in the photo's lower right, its line drawing down once (motion.css 6). */}
          <p
            aria-hidden="true"
            className="hero-cue pointer-events-none absolute right-gutter bottom-[calc(100%+1.5rem)] hidden flex-col items-center gap-2.5 text-xs font-bold tracking-[0.3em] text-night-ink/75 uppercase [writing-mode:vertical-rl] md:flex print:hidden"
          >
            Scroll
            <span className="hero-cue-line h-14 w-px bg-linear-to-b from-night-ink/80 to-transparent" />
          </p>
          <StayBar className="m-enter [--enter-i:6.5] [--m-rise:30px]" />
        </Container>
      </div>
    </section>
  );
}
