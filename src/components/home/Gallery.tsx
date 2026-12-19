"use client";
import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import type { Photo } from "@/lib/config";
import Icon from "@/components/ui/icon";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Container, Section, SectionHeader } from "@/components/ui/section";
import { cn } from "@/lib/utils";

/** The viewer's round 44px controls: line-coloured outline, text-coloured icon. */
const ROUND = "size-11 rounded-full border-border text-foreground";

/** How long the viewer takes to fade out (motion.css, block 8: `.gallery-viewer[data-closing]`) before it closes. */
const CLOSE_MS = 240;

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Photos with a viewer (native <dialog>; arrow keys move, Esc closes). The home page shows it only once it holds
 * enough of the hotel's real photos (GALLERY_MINIMUM); every sample photo carries its disclosure.
 *
 * Motion: the photos are unveiled from the foot up in reading order, each warming as it settles (motion.css, block 8).
 * Hover or keyboard focus zooms a photo slowly in its frame and settles a brass line inside it. The viewer rises out
 * of a fading backdrop and fades back on close; each new photo drifts in from the side it came from. With reduced
 * motion all of it is still, and the viewer opens and closes at once.
 */
export default function Gallery({ photos }: { photos: Photo[] }) {
  const [current, setCurrent] = useState<number | null>(null);
  const [closing, setClosing] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement | null>(null);
  /** The direction of the last step (-1 previous, 1 next, 0 on opening): the side the next photo drifts in from. */
  const step = useRef(0);
  const isOpen = current !== null;
  useEffect(() => {
    if (!isOpen) return;
    const el = dialog.current;
    if (!el) return;
    el.showModal();
    const old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      el.close();
      document.body.style.overflow = old;
      trigger.current?.focus();
    };
  }, [isOpen]);
  // The viewer stays open (and keeps focus) while it fades out; closing it then returns focus to the photo.
  useEffect(() => {
    if (!closing) return;
    const timer = window.setTimeout(() => {
      setClosing(false);
      setCurrent(null);
    }, CLOSE_MS);
    return () => window.clearTimeout(timer);
  }, [closing]);
  function close() {
    if (reducedMotion()) setCurrent(null);
    else setClosing(true);
  }
  function move(delta: number) {
    step.current = delta;
    setCurrent(value => (value === null ? null : (value + delta + photos.length) % photos.length));
  }
  return (
    <Section id="gallery" aria-labelledby="gallery-heading">
      <Container>
        <SectionHeader>
          <h2 id="gallery-heading">Around the hotel</h2>
        </SectionHeader>
        <div data-reveal-group="unveil" className="gallery-grid grid grid-cols-2 gap-3 md:grid-cols-4">
          {photos.map((p, i) => (
            <button
              key={p.src}
              type="button"
              className="group relative aspect-4/3 cursor-zoom-in overflow-hidden border-0 bg-band p-0 first:col-span-2 first:row-span-2"
              onClick={e => {
                trigger.current = e.currentTarget;
                step.current = 0;
                setCurrent(i);
              }}
              aria-label={"View " + p.caption}
            >
              <Image
                src={p.src}
                alt={p.caption}
                width={480}
                height={360}
                // The first photo is shown at double size (first:col-span-2), so it needs a larger source.
                sizes={i === 0 ? "(max-width:900px) 100vw, 50vw" : "(max-width:900px) 50vw, 25vw"}
                // The button is the group and the focused element, so its own focus zooms the photo too.
                className="m-zoom size-full object-cover motion-safe:group-focus-visible:scale-105"
              />
              {/* Hover and focus: a dusk veil rises from the foot and a brass line settles inside the frame. */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-linear-to-t from-night-deep/45 via-night-deep/5 via-45% to-transparent opacity-0 transition-opacity duration-700 ease-(--m-ease) group-hover:opacity-100 group-focus-visible:opacity-100 after:absolute after:inset-2.5 after:border after:border-brass/90 after:transition-[scale] after:duration-900 after:ease-(--m-ease) motion-safe:after:scale-[1.03] motion-safe:group-hover:after:scale-100 motion-safe:group-focus-visible:after:scale-100"
              />
              {/* Real photos (the exterior, the front desk team) carry no label; representative ones say so. */}
              {p.sample && (
                <Badge variant="overlay" className="absolute bottom-3 left-3 z-1">
                  Representative photo
                </Badge>
              )}
            </button>
          ))}
        </div>
      </Container>
      {current !== null && (
        <dialog
          // The backdrop keeps a literal colour (night-deep at 85%): older Safari doesn't pass custom properties
          // into ::backdrop.
          className="gallery-viewer night max-h-[94vh] w-[min(1100px,94vw)] rounded-sm border border-border p-4 backdrop:bg-[rgb(11_17_32/0.85)]"
          ref={dialog}
          aria-label="Hotel photo viewer"
          data-closing={closing || undefined}
          onCancel={e => {
            // Esc: fade out first. A browser may refuse to hold the dialog open and close it at once: onClose.
            e.preventDefault();
            close();
          }}
          onClose={() => {
            // Only the browser closes it while it is still mounted (our own close() unmounts it first).
            setClosing(false);
            setCurrent(null);
          }}
          onClick={e => {
            if (e.target === e.currentTarget) close();
          }}
          onKeyDown={e => {
            if (e.key === "ArrowLeft") move(-1);
            if (e.key === "ArrowRight") move(1);
          }}
        >
          <Button
            variant="outline"
            size="icon"
            className={cn(ROUND, "ml-auto flex")}
            type="button"
            onClick={close}
            aria-label="Close photo viewer"
          >
            <Icon name="close" />
          </Button>
          <Image
            src={photos[current].src}
            alt={photos[current].caption}
            width={1200}
            height={850}
            sizes="90vw"
            className="h-auto max-h-[76vh] w-full object-contain"
            // Each photo, once loaded, drifts in from the side it came from (fades in on opening).
            onLoad={e => {
              const img = e.currentTarget;
              if (reducedMotion() || typeof img.animate !== "function") return;
              img.animate(
                [
                  { opacity: 0.2, transform: `translateX(${step.current * 28}px)` },
                  { opacity: 1, transform: "none" },
                ],
                { duration: 650, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
              );
            }}
          />
          <div className="mt-3 flex items-center justify-between gap-4">
            {/* The chevrons nudge the way they point on hover or keyboard focus. */}
            <Button
              variant="outline"
              size="icon"
              className={cn(ROUND, "group")}
              type="button"
              onClick={() => move(-1)}
              aria-label="Previous photo"
            >
              <Icon
                name="chevron-left"
                className="transition-[translate] duration-450 ease-(--m-ease) motion-safe:group-hover:-translate-x-1 motion-safe:group-focus-visible:-translate-x-1"
              />
            </Button>
            <p aria-live="polite" className="m-0 text-center text-sm">
              {photos[current].caption}
              {photos[current].sample && " (representative photo)"}. Photo {current + 1} of {photos.length}
            </p>
            <Button
              variant="outline"
              size="icon"
              className={cn(ROUND, "group")}
              type="button"
              onClick={() => move(1)}
              aria-label="Next photo"
            >
              <Icon
                name="chevron-right"
                className="transition-[translate] duration-450 ease-(--m-ease) motion-safe:group-hover:translate-x-1 motion-safe:group-focus-visible:translate-x-1"
              />
            </Button>
          </div>
        </dialog>
      )}
    </Section>
  );
}
