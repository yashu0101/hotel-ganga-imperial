"use client";
import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import type { Photo } from "@/lib/config";
import Icon from "@/components/ui/icon";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** The viewer's round 44px controls: line-coloured outline, text-coloured icon. */
const ROUND = "size-11 rounded-full border-border text-foreground";

/** How long the viewer takes to fade out (motion.css, block 8: `.photo-viewer[data-closing]`) before it closes. */
const CLOSE_MS = 240;
/** A horizontal swipe at least this long (px) moves to the next or previous photo. */
const SWIPE_PX = 40;

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * A full-screen photo viewer (native modal <dialog>), shared by the home gallery and the room pages. It opens at
 * photo `openAt` (null: closed) and calls `onClose` once it has closed. Arrow keys, the chevrons, a swipe or a
 * thumbnail move between photos; Esc, the close button or a click on the backdrop close it, and focus goes back to
 * whatever had it when it opened (the opener should focus itself on click, as Safari doesn't focus buttons).
 *
 * Motion (motion.css, block 8): it rises out of a darkening backdrop and fades back on close; each new photo drifts
 * in from the side it came from. With reduced motion it opens, moves and closes at once.
 */
export default function PhotoViewer({
  photos,
  openAt,
  onClose,
  label,
}: {
  photos: Photo[];
  openAt: number | null;
  onClose: () => void;
  label: string;
}) {
  if (openAt === null || !photos.length) return null;
  return <ViewerDialog photos={photos} start={Math.min(openAt, photos.length - 1)} onClose={onClose} label={label} />;
}

/** Mounted while the viewer is open, so each opening starts fresh at its photo. */
function ViewerDialog({
  photos,
  start,
  onClose,
  label,
}: {
  photos: Photo[];
  start: number;
  onClose: () => void;
  label: string;
}) {
  const [current, setCurrent] = useState(start);
  const [closing, setClosing] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  /** The direction of the last step (-1 previous, 1 next, 0 on opening): the side the next photo drifts in from. */
  const step = useRef(0);
  const swipeFrom = useRef<number | null>(null);
  const strip = useRef<HTMLUListElement>(null);
  const many = photos.length > 1;
  const photo = photos[current];

  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    el.showModal();
    const old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      el.close();
      document.body.style.overflow = old;
      opener?.focus();
    };
  }, []);
  // The thumbnail of the photo showing scrolls into the strip when the strip is wider than the screen. Only the
  // strip scrolls (scrollIntoView would also move the dialog).
  useEffect(() => {
    const list = strip.current;
    const thumb = list?.children[current] as HTMLElement | undefined;
    if (!list || !thumb) return;
    const left = thumb.offsetLeft - list.offsetLeft;
    if (left < list.scrollLeft) list.scrollLeft = left;
    else if (left + thumb.offsetWidth > list.scrollLeft + list.clientWidth)
      list.scrollLeft = left + thumb.offsetWidth - list.clientWidth;
  }, [current]);
  // The viewer stays open (and keeps focus) while it fades out, then closes.
  useEffect(() => {
    if (!closing) return;
    const timer = window.setTimeout(onClose, CLOSE_MS);
    return () => window.clearTimeout(timer);
  }, [closing, onClose]);

  function close() {
    if (reducedMotion()) onClose();
    else setClosing(true);
  }
  function go(index: number, direction: number) {
    step.current = direction;
    setCurrent((index + photos.length) % photos.length);
  }
  const move = (delta: number) => go(current + delta, delta);

  return (
    <dialog
      // A charcoal night panel, so the photos sit on a neutral dark. The backdrop keeps a literal colour (the warm
      // charcoal scrim, --scrim-rgb, at 85%): older Safari doesn't pass custom properties into ::backdrop.
      className="photo-viewer night charcoal max-h-[94vh] w-[min(1100px,94vw)] rounded-sm border border-border p-4 backdrop:bg-[rgb(28_26_22/0.85)]"
      ref={dialog}
      aria-label={label}
      data-closing={closing || undefined}
      onCancel={e => {
        // Esc: fade out first. A browser may refuse to hold the dialog open and close it at once: onClose.
        e.preventDefault();
        close();
      }}
      onClose={e => {
        // Only a close the browser made counts. A close event can arrive after the dialog has been opened again (React
        // runs a new component's effects twice in development: open, close, open), and must not close it.
        if (!e.currentTarget.open) onClose();
      }}
      onClick={e => {
        if (e.target === e.currentTarget) close();
      }}
      onKeyDown={e => {
        if (!many) return;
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
      <div
        // Horizontal swipes are the viewer's; vertical ones still scroll.
        className="touch-pan-y"
        onPointerDown={e => {
          if (e.pointerType !== "mouse") swipeFrom.current = e.clientX;
        }}
        onPointerUp={e => {
          const from = swipeFrom.current;
          swipeFrom.current = null;
          if (from === null || !many) return;
          const dx = e.clientX - from;
          if (Math.abs(dx) >= SWIPE_PX) move(dx < 0 ? 1 : -1);
        }}
        onPointerCancel={() => (swipeFrom.current = null)}
      >
        <Image
          key={photo.src}
          src={photo.src}
          alt={photo.caption}
          width={1200}
          height={850}
          sizes="90vw"
          className={cn(
            "h-auto w-full object-contain select-none",
            many ? "max-h-[min(76vh,calc(94vh-13rem))]" : "max-h-[76vh]",
          )}
          draggable={false}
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
      </div>
      <div className="mt-3 flex items-center justify-between gap-4">
        {/* The chevrons nudge the way they point on hover or keyboard focus. */}
        {many ? (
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
        ) : (
          <span />
        )}
        <p aria-live="polite" className="m-0 text-center text-sm">
          {photo.caption}
          {photo.sample && " (representative photo)"}. Photo {current + 1} of {photos.length}
        </p>
        {many ? (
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
        ) : (
          <span />
        )}
      </div>
      {many && (
        <ul
          ref={strip}
          aria-label="All photos"
          // Centred while they fit; once they overflow, "safe" starts them at the left edge, so the first ones can
          // still be scrolled to (plain centring pushes them out of reach).
          className="m-0 mt-3 flex list-none justify-center-safe gap-2 overflow-x-auto p-0 pb-1"
        >
          {photos.map((p, i) => (
            <li key={p.src} className="shrink-0">
              <button
                type="button"
                aria-label={`Photo ${i + 1}: ${p.caption}`}
                aria-current={i === current ? "true" : undefined}
                onClick={() => go(i, Math.sign(i - current))}
                className="block h-12 w-16 cursor-pointer overflow-hidden rounded-xs border border-transparent bg-band p-0 opacity-55 transition-opacity duration-300 hover:opacity-100 focus-visible:opacity-100 aria-[current=true]:border-champagne aria-[current=true]:opacity-100"
              >
                <Image src={p.src} alt="" width={128} height={96} sizes="64px" className="size-full object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </dialog>
  );
}
