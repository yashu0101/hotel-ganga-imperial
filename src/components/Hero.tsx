import Image from "next/image";
import Link from "next/link";
import StayBar from "@/components/StayBar";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/section";
import { HOTEL_TAGLINE, PHOTOS, RESTAURANT_NAME } from "@/lib/config";
import { nightlyRate, roomGstPercent } from "@/lib/reservation";
import type { Room } from "@/lib/types";

const COUNTS = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];

/**
 * The "from" price: the lowest approved nightly rate with its GST, "₹4,000 a night + 5% GST" ("" when there is none).
 * Sample rates are never quoted as a "from" price.
 */
function fromPrice(rooms: Room[]): string {
  const rates = rooms
    .filter(room => !room.sampleRate)
    .map(room => nightlyRate(room.rate))
    .filter((rate): rate is number => rate !== null);
  if (!rates.length) return "";
  const lowest = Math.min(...rates);
  return `₹${lowest.toLocaleString("en-IN")} a night + ${roomGstPercent(lowest)}% GST`;
}

/** "A, B and C". */
const listed = (items: string[]) =>
  items.length < 2 ? items.join("") : items.slice(0, -1).join(", ") + " and " + items[items.length - 1];

/**
 * The first screen: where the hotel is, what it offers and from what price, all from approved data, over the real
 * night photograph of the facade. The dates bar sits across the hero's lower edge.
 */
export default function Hero({
  rooms,
  hallCount,
  times,
}: {
  rooms: Room[];
  hallCount: number;
  times: { checkIn: string; checkOut: string; restaurant: string };
}) {
  const from = fromPrice(rooms);
  const count = COUNTS[rooms.length] ?? String(rooms.length);
  const offer = [
    rooms.length
      ? `${count} room type${rooms.length === 1 ? "" : "s"}${from ? ` from ${from}` : ""}`
      : "Comfortable rooms",
    "a rooftop swimming pool",
    `the ${RESTAURANT_NAME} restaurant`,
    ...(hallCount > 1 ? ["banquet halls for weddings and events"] : hallCount === 1 ? ["a banquet hall"] : []),
  ];
  const facts = (
    [
      ["Check-in", times.checkIn],
      ["Check-out", times.checkOut],
      [RESTAURANT_NAME + " restaurant", times.restaurant],
    ] as const
  ).filter(([, value]) => value.trim());
  // Opening sequence (motion.css, sections 3 and 6), all CSS so it plays on first paint and has settled by about
  // 1.2s: the brass rule draws and the place name fades in, the heading rises at 100ms (it is the largest text, so it
  // never waits longer), then the lede, the facts, the tagline, the dates bar and the rooms link follow about 100ms
  // apart. Meanwhile the night photograph brightens (m-dusk) and the veil over its inner edge recedes like river mist
  // (m-hero-mist).
  return (
    <section className="night relative isolate overflow-hidden" aria-labelledby="hero-title">
      {/* Phones and tablets: the copy, then the photo below it. Desktop: the photo fills the right of the hero. */}
      <Container className="relative z-1 pt-8 pb-6 md:flex md:min-h-[min(76svh,680px)] md:items-center md:pt-16 md:pb-12">
        <div className="relative z-1 md:w-[min(52%,560px)] lg:w-[min(46%,560px)]">
          <p className="mb-4 flex items-center gap-3 text-sm font-bold tracking-[0.04em] text-brass">
            <span aria-hidden="true" className="m-enter-draw h-px w-8 bg-current" />
            <span className="m-enter-fade [--enter-delay:80ms]">Sarnath, Varanasi</span>
          </p>
          <h1 id="hero-title" className="m-enter text-5xl leading-[1.02] tracking-[-0.02em] [--enter-i:1]">
            A warmer welcome in Sarnath.
          </h1>
          {/* hero-lede: e2e hook (pages.spec.ts), no styling attached. */}
          <p className="hero-lede m-enter mt-6 mb-8 text-lg leading-normal text-muted-foreground [--enter-i:2]">
            {listed(offer)}.
          </p>
          {facts.length > 0 && (
            <dl className="m-enter flex flex-wrap gap-x-8 gap-y-3 border-t pt-4 [--enter-i:3]">
              {facts.map(([label, value]) => (
                <div key={label}>
                  <dt className="text-xs text-muted-foreground">{label}</dt>
                  <dd className="num text-sm">{value}</dd>
                </div>
              ))}
            </dl>
          )}
          <p className="m-enter-fade mt-8 mb-0 font-heading text-base text-muted-foreground [--enter-i:4]">
            {HOTEL_TAGLINE}
          </p>
        </div>
        {/* From 1101px the photo bleeds past the page gutter to the screen edge, like the full-width header above it
            (its left edge stays where it was). */}
        <figure className="relative mt-8 aspect-5/4 max-h-[56svh] w-full overflow-hidden bg-night-2 md:absolute md:inset-y-0 md:right-0 md:mt-0 md:aspect-auto md:max-h-none md:w-1/2 lg:right-[min(0px,calc(var(--wrap)/2_+_var(--gutter)_-_50vw))] lg:w-[calc(56%_+_max(0px,50vw_-_var(--wrap)/2_-_var(--gutter)))]">
          <Image
            src={PHOTOS.exterior.src}
            alt="Hotel Ganga Imperial at night, its name lit in brass letters above the entrance"
            fill
            sizes="(max-width:900px) 100vw, 58vw"
            preload
            loading="eager"
            // m-dusk animates only filter and transform, so this LCP image is still painted at once.
            className="m-dusk object-cover"
          />
          {/* Melts the photo's edge facing the copy into the night panel, so the text never sits on a hard seam.
              On load it opens wider and recedes to its place (m-hero-mist). */}
          <span
            aria-hidden="true"
            className="m-hero-mist absolute inset-0 bg-linear-to-t from-night to-transparent to-35% md:bg-linear-to-r md:via-night/55 md:via-18% md:to-42%"
          />
        </figure>
      </Container>
      <Container className="relative z-2 flex flex-wrap items-center gap-x-8 gap-y-3 pb-12">
        {/* Desktop: the bar shares its row with the link. Below 1101px it takes the full row, so the date fields
            keep enough width, and the link wraps under it. */}
        <StayBar className="m-enter basis-full [--enter-delay:50ms] [--enter-i:4] lg:grow lg:basis-[640px]" />
        <Button asChild variant="link" className="m-enter-fade text-foreground [--enter-delay:50ms] [--enter-i:5]">
          <Link href="/rooms">See the rooms</Link>
        </Button>
      </Container>
    </section>
  );
}
