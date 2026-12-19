import Image from "next/image";
import { ArrowDown } from "lucide-react";
import { Container } from "@/components/ui/section";
import { PHOTOS } from "@/lib/config";
import { roomsLede } from "@/lib/rooms";
import type { Room } from "@/lib/types";

/** Each heading line is its own mask, with room for descenders and the italic's overhang (as on the home hero). */
const LINE = "-mx-[0.06em] -mb-[0.1em] block overflow-hidden px-[0.06em] pb-[0.1em]";

/**
 * The opening of /rooms (docs/superpowers/specs/2026-12-19-rooms-editorial-design.md): the Deluxe Room's photo edge
 * to edge under the clear navbar (the page passes `overlay` to InteriorShell), darkened from the left, with the
 * page's heading, a line counting the rooms and a link down to them. Like the home hero, it pulls itself up by the
 * header's box (`-mt-header-top`) and pads its words down by the same amount, so the page's flow is unchanged.
 *
 * Motion (CSS only): the photo opens dim and a little close (.m-dusk) and drifts with the scroll (.m-parallax); the
 * heading's lines rise in their masks, then the lede and the link. In print the photo is left out.
 */
export default function RoomsHero({ rooms }: { rooms: Room[] }) {
  return (
    <section
      aria-labelledby="rooms-title"
      className="rooms-hero relative isolate -mt-header-top flex min-h-[max(min(88svh,860px),560px)] flex-col max-md:min-h-[calc(100svh-var(--bar-h))]"
    >
      <div className="night relative flex flex-1 flex-col justify-end bg-transparent pt-header-top pb-12 md:pb-20 print:min-h-0 print:[--muted:#333] print:[--text:#000]">
        <div className="absolute inset-0 -z-1 overflow-clip bg-charcoal print:hidden">
          <div className="m-parallax absolute inset-0">
            <Image
              src={PHOTOS.roomDeluxe.src}
              alt=""
              fill
              sizes="100vw"
              preload
              loading="eager"
              className="m-dusk object-cover object-[60%_55%]"
            />
          </div>
          {/* Keeps the words readable: from the foot on phones, from the left (and a little at the top, under the
              navbar) from 901px. */}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-[linear-gradient(0deg,rgb(var(--scrim-rgb)/0.92)_0%,rgb(var(--scrim-rgb)/0.7)_45%,rgb(var(--scrim-rgb)/0.2)_75%,rgb(var(--scrim-rgb)/0.5)_100%)] md:bg-[linear-gradient(90deg,rgb(var(--scrim-rgb)/0.9)_0%,rgb(var(--scrim-rgb)/0.72)_34%,rgb(var(--scrim-rgb)/0.2)_64%,transparent_84%),linear-gradient(180deg,rgb(var(--scrim-rgb)/0.5),transparent_24%)]"
          />
        </div>
        <Container>
          {/* Wide enough that "Moments to remember." keeps to one line on a laptop, as in the mockup. */}
          <div className="max-w-[960px]">
            <p className="m-enter-fade eyebrow mb-5 flex items-center gap-3 text-champagne [--enter-i:0]">
              <span aria-hidden="true">✦</span>
              <span>The art of staying</span>
            </p>
            <h1 id="rooms-title" className="m-0 font-heading text-6xl font-normal tracking-[-0.02em] text-foreground">
              <span className={LINE}>
                <span className="m-enter-line block [--enter-i:1]">Spaces to unwind.</span>
              </span>{" "}
              <span className={LINE}>
                <em className="m-enter-line block text-champagne-light [--enter-delay:120ms] [--enter-i:1] print:text-champagne-deep">
                  Moments to remember.
                </em>
              </span>
            </h1>
            <p className="m-enter mt-6 mb-8 max-w-[540px] text-lg leading-normal text-foreground [--enter-i:3.5]">
              {roomsLede(rooms)}
            </p>
            {rooms.length > 0 && (
              <a
                href="#rooms"
                className="group m-enter inline-flex items-center gap-3 font-label text-xs font-semibold tracking-[0.14em] text-foreground uppercase no-underline [--enter-i:4.5] print:hidden"
              >
                See the rooms
                <ArrowDown
                  aria-hidden="true"
                  className="size-4 transition-[translate] duration-450 ease-(--m-ease) motion-safe:group-hover:translate-y-1 motion-safe:group-focus-visible:translate-y-1"
                />
              </a>
            )}
          </div>
        </Container>
      </div>
    </section>
  );
}
