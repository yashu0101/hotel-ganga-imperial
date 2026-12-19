import Image from "next/image";
import Link from "next/link";
import StayBar from "@/components/home/StayBar";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/section";
import { HOTEL_TAGLINE, PHOTOS, RESTAURANT_FULL_NAME, RESTAURANT_NAME, type Photo } from "@/lib/config";
import { nightlyRate } from "@/lib/reservation";
import { houseRange, houseTime } from "@/lib/time-format";
import type { Room } from "@/lib/types";
import { cn } from "@/lib/utils";

const COUNTS = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];

/**
 * The "from" price: the lowest approved nightly rate, "₹4,000 per night + GST" ("" when there is none).
 * Sample rates are never quoted as a "from" price.
 */
function fromPrice(rooms: Room[]): string {
  const rates = rooms
    .filter(room => !room.sampleRate)
    .map(room => nightlyRate(room.rate))
    .filter((rate): rate is number => rate !== null);
  if (!rates.length) return "";
  const lowest = Math.min(...rates);
  return `₹${lowest.toLocaleString("en-IN")} per night + GST`;
}

/** "A, B and C". */
const listed = (items: string[]) =>
  items.length < 2 ? items.join("") : items.slice(0, -1).join(", ") + " and " + items[items.length - 1];

/** The white border and shadow of a photo print in the hero's collage (white in both themes). */
const PRINT_SHADOW = "shadow-[0_24px_50px_-22px_rgb(16_23_42/0.55)]";
const PRINT_CAPTION = "m-0 truncate text-xs font-semibold text-night/75";

/**
 * One of the small prints around the facade. `className` places, sizes and tilts it (percentages of the photo area,
 * so it scales with the screen); `hero-print-N` is its hook in motion.css, which drifts it away during the walk.
 */
function Print({ photo, className }: { photo: Photo; className: string }) {
  return (
    <div className={cn("hero-print absolute z-1", className)}>
      <figure className={cn("m-enter-fade relative m-0 h-full bg-white p-2 pb-9 [--enter-i:3]", PRINT_SHADOW)}>
        <div className="relative h-full overflow-hidden bg-night-2">
          <Image src={photo.src} alt="" fill sizes="(max-width: 900px) 36vw, 18vw" className="object-cover" />
        </div>
        <figcaption className={cn("absolute inset-x-3 bottom-2.5", PRINT_CAPTION)}>{photo.caption}</figcaption>
      </figure>
    </div>
  );
}

/**
 * The first screen, "collage, then step inside" (docs/superpowers/specs/2026-12-15-hero-collage-walk-design.md).
 *
 * It opens on the welcome (where the hotel is, what it offers and from what price, all from approved data) beside the
 * hotel's own photos laid out as prints. Where the walk runs (the `walk` variant in app.css: scroll-driven animations,
 * motion allowed, a window at least 600px tall), scrolling grows the facade print to fill the hero and moves in
 * through the doors, into the lobby and then a room, where the dates bar comes up; motion.css section 6 animates
 * it on the track's view timeline. Everywhere else the opening stays still and the dates bar follows the photos.
 *
 * Layout: side by side (`md:landscape:`, a landscape window from 901px), the welcome laid over the left of the photo
 * area; otherwise the welcome comes first and the prints are stacked around the facade below it. Print positions are
 * percentages of the photo area (`hero-canvas`); the facade's photo rectangle is `--hero-t/r/b/l` (numbers, %).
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
  const roomTypes = `${count} room type${rooms.length === 1 ? "" : "s"}`;
  // The welcome names what the hotel offers; the price waits for the room stop (and /rooms), 18 December 2026.
  const offer = [
    rooms.length ? roomTypes : "Comfortable rooms",
    `the ${RESTAURANT_FULL_NAME}`,
    ...(hallCount > 1 ? ["banquet halls for weddings and events"] : hallCount === 1 ? ["a banquet hall"] : []),
  ];
  const facts = (
    [
      ["Check-in", times.checkIn],
      ["Check-out", times.checkOut],
      ["Restaurant", times.restaurant],
    ] as const
  ).filter(([, value]) => value.trim());
  // The lobby stop's caption: the welcome at the front desk, then check-in and the restaurant's hours, each only when
  // the setting reads as a time (it is hidden from screen readers, as the opening already gives the times).
  const checkIn = houseTime(times.checkIn);
  const restaurantHours = houseRange(times.restaurant);
  const arrival = [
    checkIn ? `Check-in is from ${checkIn}` : "",
    restaurantHours
      ? `${RESTAURANT_NAME}, our multi-cuisine restaurant, is open from ${restaurantHours[0]} to ${restaurantHours[1]}`
      : "",
  ].filter(Boolean);
  const lobbyText = ["Where our front desk team welcomes you.", arrival.length ? arrival.join(", and ") + "." : ""]
    .filter(Boolean)
    .join(" ")
    // A time never breaks across lines ("10:30 pm", not "10:30" then "pm").
    .replace(/(\d) (am|pm|noon|midnight)\b/g, "$1\u00a0$2");
  // The room stop: "We offer the Deluxe Room, … and Family Room. Rates start at ₹4,000 per night + GST."
  const roomText = rooms.length
    ? `We offer the ${listed(rooms.map(room => room.name))}.${from ? ` Rates start at ${from}.` : ""}`
    : "";

  // Opening sequence (motion.css section 3), CSS only so it plays on first paint: the brass rule draws and the place
  // name fades in, the heading rises at 100ms (the largest text, so it never waits longer), then the lede, the
  // facts and the tagline, while the prints fade in and the facade photo brightens (m-dusk).
  return (
    <section
      aria-labelledby="hero-title"
      className={cn(
        "hero relative isolate bg-background",
        // The photo area's height: still, a stacked collage or about one screen beside the welcome; walking, the
        // window between the navbar and the phone bar.
        "[--hero-stage:min(125vw,640px)] md:landscape:[--hero-stage:clamp(560px,calc(100svh-var(--header-h)),900px)]",
        "walk:[--hero-stage:calc(100dvh-var(--header-h)-var(--bar-h))]",
      )}
    >
      {/* Side by side, laid over the photo area and centred in it (if it is ever taller, from the top down, so it never
          slides under the navbar); only its column takes clicks, so the photos beside it stay reachable. */}
      <div className="hero-welcome relative z-3 md:landscape:pointer-events-none md:landscape:absolute md:landscape:inset-x-0 md:landscape:top-0 md:landscape:flex md:landscape:h-(--hero-stage) md:landscape:items-center-safe">
        <Container className="pt-8 pb-6 md:landscape:py-0">
          <div className="max-w-[560px] md:landscape:pointer-events-auto md:landscape:w-[min(44%,560px)]">
            <p className="mb-4 flex items-center gap-3 text-sm font-bold tracking-[0.04em] text-muted-foreground dark:text-brass">
              <span aria-hidden="true" className="m-enter-draw h-px w-8 bg-brass" />
              <span className="m-enter-fade [--enter-delay:80ms]">Varanasi, Uttar Pradesh</span>
            </p>
            <h1
              id="hero-title"
              className="m-enter text-5xl leading-[1.02] font-light tracking-[-0.02em] text-brand [--enter-i:1] md:landscape:max-w-[10ch]"
            >
              A warm welcome in Sarnath
            </h1>
            {/* hero-lede: e2e hook (pages.spec.ts), no styling attached. */}
            <p className="hero-lede m-enter mt-6 mb-6 text-lg leading-normal text-muted-foreground [--enter-i:2]">
              {listed(offer)}, all under one roof.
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
            <p className="m-enter-fade mt-6 mb-0 font-heading text-base text-muted-foreground [--enter-i:4]">
              {HOTEL_TAGLINE}
            </p>
            {/* Walking, side by side: a nudge to scroll. In the column's flow, so it can never sit on the welcome; it
                leaves with it. */}
            <p
              aria-hidden="true"
              className="m-enter-fade mt-6 mb-0 hidden items-center gap-2.5 text-xs tracking-[0.06em] text-muted-foreground [--enter-i:5] walk:md:landscape:flex"
            >
              <span className="h-7 w-px bg-linear-to-b from-brass to-transparent" />
              Scroll to step inside
            </p>
          </div>
        </Container>
      </div>

      {/* Walking, the track is the photo area plus about 2.6 screens of scrolling, and the area stays pinned under
          the navbar while it passes (motion.css animates on the track's view timeline). */}
      <div className="hero-track relative walk:h-[calc(var(--hero-stage)+200vh)]">
        <div className="hero-stage relative z-1 h-(--hero-stage) walk:sticky walk:top-(--header-h)">
          <div
            className={cn(
              "hero-canvas absolute inset-0 overflow-hidden [container:hero/size]",
              "[--hero-t:12] [--hero-r:14] [--hero-b:26] [--hero-l:14] md:landscape:[--hero-b:18] md:landscape:[--hero-l:55]",
            )}
          >
            <Print
              photo={PHOTOS.lobby}
              className="hero-print-1 z-3 top-[3%] right-[3%] h-[20%] w-[30%] rotate-4 md:landscape:right-[4%] md:landscape:h-[28%] md:landscape:w-[15%]"
            />
            <Print
              photo={PHOTOS.roomSuiteLounge}
              className="hero-print-2 bottom-[5%] left-[3%] h-[22%] w-[34%] -rotate-5 md:landscape:left-[50%] md:landscape:h-[32%] md:landscape:w-[17%]"
            />
            <Print
              photo={PHOTOS.frontDesk}
              className="hero-print-3 right-[3%] bottom-[3%] h-[21%] w-[40%] rotate-3 md:landscape:right-[6%] md:landscape:h-[29%] md:landscape:w-[17%]"
            />
            {/* The facade print. The photo layer fills the whole area and is clipped to the print's rectangle, so the
                walk can open it to the full area (clip-path) without animating its size. Only the print takes clicks (a
                clip-path clips them too), so the prints around it stay reachable. */}
            <figure className="hero-face pointer-events-none absolute inset-0 z-2 m-0">
              <div
                aria-hidden="true"
                className={cn(
                  "hero-face-shadow absolute top-[calc(var(--hero-t)*1%_-_10px)] right-[calc(var(--hero-r)*1%_-_10px)] bottom-[calc(var(--hero-b)*1%_-_40px)] left-[calc(var(--hero-l)*1%_-_10px)]",
                  PRINT_SHADOW,
                )}
              />
              <div aria-hidden="true" className="hero-face-frame pointer-events-auto absolute inset-0 bg-white" />
              <div className="hero-face-window pointer-events-auto absolute inset-0 overflow-hidden bg-night-2">
                {/* The photo at its own 6:5 proportions, big enough to cover the whole area; motion.css scales it to
                    cover the print. */}
                <div className="hero-face-fit absolute top-1/2 left-1/2 aspect-6/5 w-[max(100cqw,120cqh)] -translate-1/2">
                  <div className="hero-face-zoom absolute inset-0">
                    <Image
                      src={PHOTOS.exterior.src}
                      alt="Hotel Ganga Imperial at night, its name lit in brass letters above the entrance"
                      fill
                      // The box covers the photo area at 6:5: the screen's width side by side, 1.2 × its height stacked.
                      sizes="(max-width: 900px) 120vh, 100vw"
                      preload
                      loading="eager"
                      // m-dusk animates only filter and transform, so this LCP image is still painted at once.
                      className="m-dusk object-cover"
                    />
                  </div>
                </div>
                <div className="hero-lobby absolute inset-0 hidden walk:block">
                  <Image src={PHOTOS.lobby.src} alt="" fill sizes="100vw" className="object-cover" />
                </div>
                <div className="hero-room absolute inset-0 hidden walk:block">
                  <Image
                    src={PHOTOS.roomPremium.src}
                    alt=""
                    fill
                    sizes="100vw"
                    className="object-cover object-[60%_50%]"
                  />
                </div>
                {/* Keeps the walk's captions and the dates bar readable over the photos. */}
                <div className="hero-shade absolute inset-0 hidden bg-linear-to-t from-night/90 via-night/50 via-45% to-night/10 walk:block md:landscape:bg-linear-to-r md:landscape:via-night/75 md:landscape:via-45% md:landscape:to-transparent md:landscape:to-80%" />
              </div>
              <figcaption
                className={cn(
                  "hero-face-caption pointer-events-auto absolute top-[calc((100_-_var(--hero-b))*1%_+_12px)] right-[calc(var(--hero-r)*1%)] left-[calc(var(--hero-l)*1%_+_2px)]",
                  PRINT_CAPTION,
                )}
              >
                Hotel Ganga Imperial at night
              </figcaption>
            </figure>
            {/* The lobby stop's caption (walk only). */}
            <div
              aria-hidden="true"
              className="hero-inside night absolute inset-x-0 bottom-[10%] z-3 hidden bg-transparent walk:block"
            >
              <Container>
                <div className="max-w-[560px]">
                  <p className="mb-3 flex items-center gap-3 text-sm font-bold tracking-[0.04em] text-brass">
                    <span className="h-px w-8 bg-current" />
                    Step inside
                  </p>
                  <p className="m-0 font-heading text-4xl leading-[1.05] tracking-[-0.02em]">Our lobby lounge</p>
                  <p className="mt-3 mb-0 text-base text-pretty">{lobbyText}</p>
                </div>
              </Container>
            </div>
          </div>
        </div>
      </div>

      {/* The end of the walk: the rooms, the dates bar and the rooms link. Still, a night band after the photos.
          Walking, it comes up as the walk ends: side by side, over the shaded room photo (the foot of the section,
          which is the foot of the pinned area once the walk is over); stacked, as a band sliding over the photo's
          lower part. Either way it is off screen until then, so the phone bar keeps its own request button. */}
      <div
        className={cn(
          "hero-end night relative z-2 py-10 md:landscape:py-12 walk:-mt-[30svh]",
          "walk:md:landscape:absolute walk:md:landscape:inset-x-0 walk:md:landscape:bottom-0 walk:md:landscape:mt-0 walk:md:landscape:bg-transparent walk:md:landscape:pt-0 walk:md:landscape:pb-[7svh]",
        )}
      >
        <Container>
          <div className="max-w-[760px]">
            <p className="mb-3 flex items-center gap-3 text-sm font-bold tracking-[0.04em] text-brass">
              <span aria-hidden="true" className="h-px w-8 bg-current" />
              Stay with us
            </p>
            <p className="m-0 font-heading text-4xl leading-[1.05] tracking-[-0.02em]">
              {rooms.length ? "Choose your room" : "Rooms in Sarnath"}
            </p>
            {roomText && <p className="mt-3 mb-6 text-base text-pretty">{roomText}</p>}
            <div className="flex flex-wrap items-center gap-x-8 gap-y-3">
              <StayBar className="basis-full" />
              <Button asChild variant="link" className="text-foreground">
                <Link href="/rooms">Compare our rooms</Link>
              </Button>
            </div>
          </div>
        </Container>
      </div>
    </section>
  );
}
